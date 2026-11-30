import type { IncomingHttpHeaders } from "node:http";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { ForbiddenException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import bcrypt from "bcryptjs";
import {
  EMPLOYEE_SESSION_COOKIE_NAME,
  type EmployeeAuthLoginResponse,
  type EmployeeAuthMeResponse,
  type EmployeeAuthUser,
} from "@adam/types";
import { PrismaService } from "../prisma/prisma.service";
import type { EmployeeLoginDto } from "./dto/employee-login.dto";

export const EMPLOYEE_SESSION_COOKIE = EMPLOYEE_SESSION_COOKIE_NAME;

export type EmployeeAuthSession = {
  employeeId: number;
  tenantId: number;
  expiresAt: Date;
  remember: boolean;
};

type EmployeeSessionPayload = {
  v: 1;
  sub: number;
  tid: number;
  exp: number;
  rm: boolean;
};

type CookieOptions = {
  expires?: Date;
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge?: number;
};

type EmployeeRow = {
  id: number | bigint;
  email: string;
  name: string | null;
  lastname: string | null;
  password: string;
  adm_tenant_id: number | bigint;
};

const LOCAL_DEV_SECRET = "local-dev-employee-auth-secret-change-me";
const SESSION_VERSION = "v1";
const SESSION_ALGORITHM = "aes-256-gcm";
const SESSION_AAD = Buffer.from("adam.employee-session.v1", "utf8");
const SESSION_IV_BYTES = 12;
const SESSION_TAG_BYTES = 16;
const MIN_PRODUCTION_SECRET_LENGTH = 32;
const DUMMY_BCRYPT_HASH = "$2a$10$CwTycUXWue0Thq9StjUM0uJ8hV/vqyE2E.4oW1nO2lEID3Ajw7uEu";

@Injectable()
export class EmployeeAuthService {
  private readonly secret: string;
  private readonly sessionKey: Buffer;

  constructor(
    @Inject(ConfigService)
    private readonly config: ConfigService,
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {
    const employeeSecret = this.config.get<string>("EMPLOYEE_AUTH_SECRET")?.trim();
    const isProduction = this.config.get<string>("NODE_ENV") === "production";

    if (!employeeSecret && isProduction) {
      throw new Error("EMPLOYEE_AUTH_SECRET is required in production.");
    }

    if (employeeSecret && isProduction && employeeSecret.length < MIN_PRODUCTION_SECRET_LENGTH) {
      throw new Error(`EMPLOYEE_AUTH_SECRET must be at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production.`);
    }

    this.secret = employeeSecret && employeeSecret !== "" ? employeeSecret : LOCAL_DEV_SECRET;
    this.sessionKey = Buffer.from(
      hkdfSync(
        "sha256",
        Buffer.from(this.secret, "utf8"),
        Buffer.from("adam.employee-auth", "utf8"),
        Buffer.from("session-cookie-encryption", "utf8"),
        32,
      ),
    );
  }

  async login(dto: EmployeeLoginDto): Promise<{
    response: EmployeeAuthLoginResponse;
    cookieValue: string;
    cookieOptions: CookieOptions;
  }> {
    const tenantId = this.getTenantId();
    const email = dto.email.trim();
    const rows = await this.prisma.client.$queryRaw<EmployeeRow[]>`
      SELECT id, email, name, lastname, password, adm_tenant_id
      FROM app_users
      WHERE LOWER(email) = LOWER(${email})
        AND account_v2 = 1
        AND active = 1
        AND deleted_at IS NULL
        AND adm_tenant_id = ${tenantId}
      LIMIT 1
    `;
    const employee = rows[0];

    if (!employee) {
      await this.verifyPassword(dto.password, DUMMY_BCRYPT_HASH);
      throw new UnauthorizedException("Invalid employee credentials.");
    }

    const isValid = await this.verifyPassword(dto.password, employee.password);
    if (!isValid) {
      throw new UnauthorizedException("Invalid employee credentials.");
    }

    const remember = dto.remember === true;
    const expiresAt = this.getExpirationDate(remember);
    const user = this.toUser(employee);

    return {
      response: {
        ok: true,
        user,
      },
      cookieValue: this.createSessionCookie({
        v: 1,
        sub: user.id,
        tid: user.tenantId,
        exp: Math.floor(expiresAt.getTime() / 1000),
        rm: remember,
      }),
      cookieOptions: this.getCookieOptions(expiresAt, remember),
    };
  }

  async me(session: EmployeeAuthSession): Promise<EmployeeAuthMeResponse> {
    const rows = await this.prisma.client.$queryRaw<Array<Omit<EmployeeRow, "password">>>`
      SELECT id, email, name, lastname, adm_tenant_id
      FROM app_users
      WHERE id = ${session.employeeId}
        AND account_v2 = 1
        AND active = 1
        AND deleted_at IS NULL
        AND adm_tenant_id = ${session.tenantId}
      LIMIT 1
    `;
    const employee = rows[0];

    if (!employee) {
      throw new UnauthorizedException("Employee session is no longer valid.");
    }

    return {
      authenticated: true,
      user: this.toUser(employee),
    };
  }

  async readSessionFromHeaders(headers: IncomingHttpHeaders): Promise<EmployeeAuthSession | null> {
    const token = this.readCookie(headers, EMPLOYEE_SESSION_COOKIE);
    if (!token) {
      return null;
    }

    const payload = this.decryptSessionCookie(token);
    if (!payload || payload.tid !== this.getTenantId()) {
      return null;
    }

    return {
      employeeId: payload.sub,
      tenantId: payload.tid,
      expiresAt: new Date(payload.exp * 1000),
      remember: payload.rm,
    };
  }

  getClearCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.get<string>("NODE_ENV") === "production",
      sameSite: "lax",
      path: "/",
    };
  }

  assertTrustedOrigin(headers: IncomingHttpHeaders): void {
    const rawOrigin = this.readFirstHeader(headers.origin);
    if (!rawOrigin) {
      return;
    }

    let origin: string;
    try {
      origin = new URL(rawOrigin).origin;
    } catch {
      throw new ForbiddenException("Untrusted employee auth origin.");
    }

    if (!this.getTrustedOrigins().has(origin)) {
      throw new ForbiddenException("Untrusted employee auth origin.");
    }
  }

  private createSessionCookie(payload: EmployeeSessionPayload): string {
    const iv = randomBytes(SESSION_IV_BYTES);
    const cipher = createCipheriv(SESSION_ALGORITHM, this.sessionKey, iv);
    cipher.setAAD(SESSION_AAD);

    const encrypted = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();

    return [SESSION_VERSION, iv.toString("base64url"), encrypted.toString("base64url"), tag.toString("base64url")].join(".");
  }

  private decryptSessionCookie(value: string): EmployeeSessionPayload | null {
    const [version, ivPart, encryptedPart, tagPart, extraPart] = value.split(".");
    if (version !== SESSION_VERSION || !ivPart || !encryptedPart || !tagPart || extraPart) {
      return null;
    }

    try {
      const iv = Buffer.from(ivPart, "base64url");
      const encrypted = Buffer.from(encryptedPart, "base64url");
      const tag = Buffer.from(tagPart, "base64url");

      if (iv.length !== SESSION_IV_BYTES || encrypted.length === 0 || tag.length !== SESSION_TAG_BYTES) {
        return null;
      }

      const decipher = createDecipheriv(SESSION_ALGORITHM, this.sessionKey, iv);
      decipher.setAAD(SESSION_AAD);
      decipher.setAuthTag(tag);

      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
      return this.parseSessionPayload(JSON.parse(decrypted) as unknown);
    } catch {
      return null;
    }
  }

  private parseSessionPayload(payload: unknown): EmployeeSessionPayload | null {
    if (!payload || typeof payload !== "object") {
      return null;
    }

    const candidate = payload as Partial<EmployeeSessionPayload>;
    const employeeId = candidate.sub;
    const tenantId = candidate.tid;
    const expiresAt = candidate.exp;
    const remember = candidate.rm;

    if (
      candidate.v !== 1 ||
      !Number.isInteger(employeeId) ||
      !Number.isInteger(tenantId) ||
      !Number.isInteger(expiresAt) ||
      typeof remember !== "boolean" ||
      employeeId === undefined ||
      tenantId === undefined ||
      expiresAt === undefined ||
      employeeId <= 0 ||
      tenantId <= 0 ||
      expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return {
      v: 1,
      sub: employeeId,
      tid: tenantId,
      exp: expiresAt,
      rm: remember,
    };
  }

  private getExpirationDate(remember: boolean): Date {
    const hours = remember ? this.getPositiveNumber("EMPLOYEE_AUTH_REMEMBER_DAYS", 30) * 24 : this.getPositiveNumber("EMPLOYEE_AUTH_SESSION_HOURS", 12);
    return new Date(Date.now() + hours * 60 * 60 * 1000);
  }

  private getCookieOptions(expiresAt: Date, remember: boolean): CookieOptions {
    const options: CookieOptions = {
      httpOnly: true,
      secure: this.config.get<string>("NODE_ENV") === "production",
      sameSite: "lax",
      path: "/",
    };

    if (remember) {
      options.expires = expiresAt;
      options.maxAge = Math.max(0, expiresAt.getTime() - Date.now());
    }

    return options;
  }

  private getTenantId(): number {
    const configured = this.config.get<string>("EMPLOYEE_AUTH_TENANT_ID");
    if (configured === undefined) {
      return this.getPositiveNumber("CUSTOMER_AUTH_TENANT_ID", 1);
    }
    return this.getPositiveNumber("EMPLOYEE_AUTH_TENANT_ID", 1);
  }

  private getPositiveNumber(key: string, fallback: number): number {
    const raw = this.config.get<string>(key);
    const value = raw === undefined ? fallback : Number(raw);
    return Number.isInteger(value) && value > 0 ? value : fallback;
  }

  private async verifyPassword(password: string, hash: string): Promise<boolean> {
    try {
      return await bcrypt.compare(password, hash.startsWith("$2y$") ? `$2a$${hash.slice(4)}` : hash);
    } catch {
      return false;
    }
  }

  private getTrustedOrigins(): Set<string> {
    const configuredOrigins = this.config.get<string>("EMPLOYEE_AUTH_TRUSTED_ORIGINS");
    const corsOrigin = this.config.get<string>("CORS_ORIGIN", "http://localhost:3000");
    const values = `${configuredOrigins ?? ""},${corsOrigin}`
      .split(",")
      .map((value) => value.trim())
      .filter((value) => value !== "" && value !== "*");

    return new Set(
      values.flatMap((value) => {
        try {
          return [new URL(value).origin];
        } catch {
          return [];
        }
      }),
    );
  }

  private readFirstHeader(header: string | string[] | undefined): string | null {
    if (Array.isArray(header)) {
      return header[0] ?? null;
    }
    return header ?? null;
  }

  private readCookie(headers: IncomingHttpHeaders, name: string): string | null {
    const header = Array.isArray(headers.cookie) ? headers.cookie.join(";") : headers.cookie;
    if (!header) {
      return null;
    }

    for (const part of header.split(";")) {
      const [rawKey, ...rawValue] = part.trim().split("=");
      if (rawKey === name) {
        return rawValue.join("=") || null;
      }
    }

    return null;
  }

  private toUser(employee: Omit<EmployeeRow, "password">): EmployeeAuthUser {
    return {
      id: Number(employee.id),
      email: employee.email,
      name: employee.name,
      lastname: employee.lastname,
      tenantId: Number(employee.adm_tenant_id),
    };
  }
}
