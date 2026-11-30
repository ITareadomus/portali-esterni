import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  EmployeeReportActivitiesResponse,
  EmployeeReportActivity,
  EmployeeReportCollaboration,
  EmployeeReportCollaborator,
  EmployeeReportDetail,
  EmployeeReportSaveResponse,
  EmployeeReportSupply,
} from "@adam/types";
import { PrismaService } from "../prisma/prisma.service";
import type { EmployeeAuthSession } from "../employee-auth/employee-auth.service";
import type { SaveEmployeeReportDto } from "./dto/save-employee-report.dto";

type ActivityRow = {
  id: number | bigint;
  checkout: Date | string | null;
  checkout_time: string | null;
  apt_code: string | null;
  structure_name: string | null;
  structure_frontend: string | null;
  operation_name: string | null;
  report_id: number | bigint | null;
};

type HousekeepingRow = ActivityRow & {
  operation_id: number | bigint | null;
};

type ReportRow = {
  id: number | bigint;
  start_at: string | null;
  stop_at: string | null;
  pause: string | null;
  duration: string | null;
  duration_minutes: number | bigint | null;
  note: string | null;
  supplies_json: string | null;
};

type SupplyRow = {
  id: number | bigint;
  name: string | null;
  clean: number | bigint;
  dirty: number | bigint;
  brand: number | bigint;
  quantity: number | bigint;
  number: number | bigint;
  text: number | bigint;
};

type CollaborationRow = {
  user_id: number | bigint;
  name: string | null;
  lastname: string | null;
  start_at: string | null;
  stop_at: string | null;
  pause: string | null;
};

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const ROME_TIME_ZONE = "Europe/Rome";

@Injectable()
export class EmployeeReportsService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(session: EmployeeAuthSession, date: string | undefined): Promise<EmployeeReportActivitiesResponse> {
    const checkout = this.parseDate(date);
    const rows = await this.prisma.client.$queryRaw<ActivityRow[]>`
      SELECT
        h.id,
        h.checkout,
        h.checkout_time,
        s.apt_code,
        s.name AS structure_name,
        s.name_frontend AS structure_frontend,
        ol.name AS operation_name,
        (
          SELECT r.id
          FROM app_housekeeping_report r
          WHERE r.housekeeping_id = h.id
            AND r.user_id = ${session.employeeId}
            AND r.deleted = 0
            AND r.deleted_at IS NULL
          ORDER BY r.id DESC
          LIMIT 1
        ) AS report_id
      FROM app_housekeeping h
      INNER JOIN app_structures s ON s.id = h.structure_id
      LEFT JOIN app_structure_operation_langs ol
        ON ol.structure_operation_id = h.operation_id
       AND ol.id_lang = 1
      WHERE h.checkout = ${checkout}
        AND IFNULL(h.deleted, 0) = 0
        AND h.deleted_at IS NULL
        AND h.cleaned_by_us = ${session.employeeId}
      ORDER BY h.checkout_time ASC, h.lg_sequence ASC, h.id ASC
      LIMIT 80
    `;

    return {
      date: checkout,
      activities: rows.map((row) => this.toActivity(row)),
    };
  }

  async searchCollaborators(session: EmployeeAuthSession, query: string | undefined): Promise<EmployeeReportCollaborator[]> {
    const term = query?.trim() ?? "";
    if (term.length < 2) {
      return [];
    }

    const like = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
    const rows = await this.prisma.client.$queryRaw<Array<{ id: number | bigint; name: string | null; lastname: string | null }>>`
      SELECT id, name, lastname
      FROM app_users
      WHERE active = 1
        AND deleted_at IS NULL
        AND adm_tenant_id = ${session.tenantId}
        AND id <> ${session.employeeId}
        AND (
          LOWER(email) LIKE LOWER(${like})
          OR LOWER(CONCAT(IFNULL(name, ''), ' ', IFNULL(lastname, ''))) LIKE LOWER(${like})
        )
      ORDER BY name ASC, lastname ASC
      LIMIT 12
    `;

    return rows.map((row) => ({
      id: Number(row.id),
      name: this.displayName(row.name, row.lastname, Number(row.id)),
    }));
  }

  async get(session: EmployeeAuthSession, housekeepingId: number): Promise<EmployeeReportDetail> {
    const housekeeping = await this.findHousekeeping(housekeepingId, session.employeeId);
    const report = await this.findOwnReport(housekeepingId, session.employeeId);
    const supplies = await this.loadSupplies(report?.supplies_json ?? null);
    const collaborations = report ? await this.loadCollaborations(Number(report.id)) : [];
    const times = this.normalizeStoredTimes(report);

    return {
      housekeepingId: Number(housekeeping.id),
      checkout: this.formatDate(housekeeping.checkout),
      checkoutTime: housekeeping.checkout_time,
      aptCode: housekeeping.apt_code ?? "",
      structureName: this.structureName(housekeeping),
      operationName: housekeeping.operation_name,
      reportId: report ? Number(report.id) : null,
      startAt: times.startAt,
      stopAt: times.stopAt,
      pause: times.pause,
      duration: times.duration,
      durationMinutes: times.durationMinutes,
      note: report?.note ?? "",
      supplies,
      collaborations,
    };
  }

  async save(session: EmployeeAuthSession, housekeepingId: number, dto: SaveEmployeeReportDto): Promise<EmployeeReportSaveResponse> {
    const housekeeping = await this.findHousekeeping(housekeepingId, session.employeeId);
    const startAt = this.requireTime(dto.startAt, "Inizio");
    const stopAt = this.requireTime(dto.stopAt, "Fine");
    const pause = this.optionalTime(dto.pause);
    const duration = this.computeDuration(startAt, stopAt, pause);
    const note = dto.note?.trim() ?? "";
    const supplies = await this.normalizeSupplies(dto.supplies);
    const collaborations = await this.normalizeCollaborations(session, dto.collaborations);
    const suppliesJson = JSON.stringify(this.buildSupplyJson(supplies));
    const collaborationJson = JSON.stringify(this.buildCollaborationJson(collaborations));
    const suppliesFlag = this.hasSupplyValues(supplies) ? "1" : "";
    const operationId = Number(housekeeping.operation_id ?? 0);

    const reportId = await this.prisma.client.$transaction(async (tx) => {
      const existing = await tx.$queryRaw<Array<{ id: number | bigint }>>`
        SELECT id
        FROM app_housekeeping_report
        WHERE housekeeping_id = ${housekeepingId}
          AND user_id = ${session.employeeId}
          AND deleted = 0
          AND deleted_at IS NULL
        ORDER BY id DESC
        LIMIT 1
      `;
      const currentId = existing[0] ? Number(existing[0].id) : 0;
      let savedId = currentId;

      if (currentId > 0) {
        await tx.$executeRaw`
          UPDATE app_housekeeping_report
          SET operation_id = ${operationId},
              start_at = ${startAt},
              stop_at = ${stopAt},
              pause = ${pause},
              duration = ${duration.label},
              duration_minutes = ${duration.minutes},
              note = ${note},
              supplies = ${suppliesFlag},
              supplies_json = ${suppliesJson},
              collaboration_json = ${collaborationJson},
              updated_by = ${String(session.employeeId)},
              updated_at = NOW()
          WHERE id = ${currentId}
        `;
      } else {
        await tx.$executeRaw`
          INSERT INTO app_housekeeping_report (
            housekeeping_id, user_id, operation_id, start_at, stop_at, pause, duration, duration_minutes,
            note, supplies, supplies_json, collaboration_json, noinsert, deleted, created_by, updated_by, created_at, updated_at
          ) VALUES (
            ${housekeepingId}, ${session.employeeId}, ${operationId}, ${startAt}, ${stopAt}, ${pause},
            ${duration.label}, ${duration.minutes}, ${note}, ${suppliesFlag}, ${suppliesJson}, ${collaborationJson},
            0, 0, ${String(session.employeeId)}, ${String(session.employeeId)}, NOW(), NOW()
          )
        `;
        const inserted = await tx.$queryRaw<Array<{ id: number | bigint }>>`SELECT LAST_INSERT_ID() AS id`;
        savedId = Number(inserted[0]?.id ?? 0);
      }

      if (savedId <= 0) {
        throw new BadRequestException("Report non salvato.");
      }

      await tx.$executeRaw`DELETE FROM app_housekeeping_report_collaboration WHERE housekeeping_report_id = ${savedId}`;
      for (const collaboration of collaborations) {
        const slot = this.computeDuration(collaboration.startAt, collaboration.stopAt, collaboration.pause);
        await tx.$executeRaw`
          INSERT INTO app_housekeeping_report_collaboration (
            housekeeping_report_id, user_id, start_at, stop_at, pause, duration, duration_minutes, created_by, updated_by, created_at, updated_at
          ) VALUES (
            ${savedId}, ${collaboration.userId}, ${collaboration.startAt}, ${collaboration.stopAt}, ${collaboration.pause},
            ${slot.label}, ${slot.minutes}, ${String(session.employeeId)}, ${String(session.employeeId)}, NOW(), NOW()
          )
        `;
      }

      await tx.$executeRaw`
        UPDATE app_housekeeping
        SET startreport = 1,
            startreport_at = IFNULL(startreport_at, NOW())
        WHERE id = ${housekeepingId}
      `;

      return savedId;
    });

    return {
      ok: true,
      reportId,
      duration: duration.label,
      durationMinutes: duration.minutes,
    };
  }

  private async findHousekeeping(housekeepingId: number, employeeId: number): Promise<HousekeepingRow> {
    if (!Number.isInteger(housekeepingId) || housekeepingId <= 0) {
      throw new NotFoundException("Attività non trovata.");
    }

    const rows = await this.prisma.client.$queryRaw<HousekeepingRow[]>`
      SELECT
        h.id,
        h.checkout,
        h.checkout_time,
        h.operation_id,
        s.apt_code,
        s.name AS structure_name,
        s.name_frontend AS structure_frontend,
        ol.name AS operation_name,
        NULL AS report_id
      FROM app_housekeeping h
      INNER JOIN app_structures s ON s.id = h.structure_id
      LEFT JOIN app_structure_operation_langs ol
        ON ol.structure_operation_id = h.operation_id
       AND ol.id_lang = 1
      WHERE h.id = ${housekeepingId}
        AND h.cleaned_by_us = ${employeeId}
        AND IFNULL(h.deleted, 0) = 0
        AND h.deleted_at IS NULL
      LIMIT 1
    `;
    const housekeeping = rows[0];
    if (!housekeeping) {
      throw new NotFoundException("Attività non trovata.");
    }
    return housekeeping;
  }

  private async findOwnReport(housekeepingId: number, userId: number): Promise<ReportRow | null> {
    const rows = await this.prisma.client.$queryRaw<ReportRow[]>`
      SELECT id, start_at, stop_at, pause, duration, duration_minutes, note, supplies_json
      FROM app_housekeeping_report
      WHERE housekeeping_id = ${housekeepingId}
        AND user_id = ${userId}
        AND deleted = 0
        AND deleted_at IS NULL
      ORDER BY id DESC
      LIMIT 1
    `;
    return rows[0] ?? null;
  }

  private async loadSupplies(rawJson: string | null): Promise<EmployeeReportSupply[]> {
    const stored = this.parseSupplyJson(rawJson);
    const rows = await this.prisma.client.$queryRaw<SupplyRow[]>`
      SELECT s.id, l.name, s.clean, s.dirty, s.brand, s.quantity, s.number, s.text
      FROM app_structure_supply s
      LEFT JOIN app_structure_supply_langs l
        ON l.structure_supply_id = s.id
       AND l.id_lang = 1
      WHERE s.clean = 1 OR s.dirty = 1 OR s.brand = 1 OR s.quantity = 1 OR s.number = 1 OR s.text = 1
      ORDER BY s.lft ASC, s.id ASC
    `;

    return rows.map((row) => {
      const id = Number(row.id);
      const current = stored.get(id);
      return {
        id,
        name: row.name?.trim() || `Fornitura ${id}`,
        clean: Number(row.clean) === 1 ? current?.clean ?? 0 : null,
        dirty: Number(row.dirty) === 1 ? current?.dirty ?? 0 : null,
        brand: Number(row.brand) === 1 ? current?.brand ?? "" : null,
        quantity: Number(row.quantity) === 1 ? current?.quantity ?? 0 : null,
        number: Number(row.number) === 1 ? current?.number ?? 0 : null,
        text: Number(row.text) === 1 ? current?.text ?? "" : null,
      };
    });
  }

  private async loadCollaborations(reportId: number): Promise<EmployeeReportCollaboration[]> {
    const rows = await this.prisma.client.$queryRaw<CollaborationRow[]>`
      SELECT c.user_id, u.name, u.lastname, c.start_at, c.stop_at, c.pause
      FROM app_housekeeping_report_collaboration c
      LEFT JOIN app_users u ON u.id = c.user_id
      WHERE c.housekeeping_report_id = ${reportId}
      ORDER BY c.id ASC
    `;
    return rows.map((row) => ({
      userId: Number(row.user_id),
      name: this.displayName(row.name, row.lastname, Number(row.user_id)),
      startAt: this.clock(row.start_at),
      stopAt: this.clock(row.stop_at),
      pause: this.clock(row.pause),
    }));
  }

  private async normalizeSupplies(value: unknown[]): Promise<EmployeeReportSupply[]> {
    const catalog = await this.loadSupplies(null);
    const byId = new Map(catalog.map((item) => [item.id, item]));
    const submitted = new Map<number, EmployeeReportSupply>();

    for (const entry of value) {
      if (!entry || typeof entry !== "object") {
        throw new BadRequestException("Forniture non valide.");
      }
      const candidate = entry as Partial<EmployeeReportSupply>;
      const id = Number(candidate.id);
      const supply = byId.get(id);
      if (!supply) {
        continue;
      }
      submitted.set(id, {
        ...supply,
        clean: supply.clean === null ? null : this.nonNegativeInteger(candidate.clean, supply.name),
        dirty: supply.dirty === null ? null : this.nonNegativeInteger(candidate.dirty, supply.name),
        quantity: supply.quantity === null ? null : this.nonNegativeInteger(candidate.quantity, supply.name),
        number: supply.number === null ? null : this.nonNegativeInteger(candidate.number, supply.name),
        brand: supply.brand === null ? null : this.shortText(candidate.brand),
        text: supply.text === null ? null : this.shortText(candidate.text),
      });
    }

    return catalog.map((item) => submitted.get(item.id) ?? item);
  }

  private async normalizeCollaborations(
    session: EmployeeAuthSession,
    value: unknown[],
  ): Promise<EmployeeReportCollaboration[]> {
    const collaborations: EmployeeReportCollaboration[] = [];
    const seen = new Set<number>();

    for (const entry of value) {
      if (!entry || typeof entry !== "object") {
        throw new BadRequestException("Collaboratori non validi.");
      }
      const candidate = entry as Partial<EmployeeReportCollaboration>;
      const userId = Number(candidate.userId);
      if (!Number.isInteger(userId) || userId <= 0 || userId === session.employeeId || seen.has(userId)) {
        throw new BadRequestException("Collaboratore non valido.");
      }
      const rows = await this.prisma.client.$queryRaw<Array<{ id: number | bigint; name: string | null; lastname: string | null }>>`
        SELECT id, name, lastname
        FROM app_users
        WHERE id = ${userId}
          AND active = 1
          AND deleted_at IS NULL
          AND adm_tenant_id = ${session.tenantId}
        LIMIT 1
      `;
      const user = rows[0];
      if (!user) {
        throw new BadRequestException("Collaboratore non valido.");
      }
      seen.add(userId);
      collaborations.push({
        userId,
        name: this.displayName(user.name, user.lastname, userId),
        startAt: this.requireTime(String(candidate.startAt ?? ""), "Inizio collaboratore"),
        stopAt: this.requireTime(String(candidate.stopAt ?? ""), "Fine collaboratore"),
        pause: this.optionalTime(candidate.pause),
      });
    }

    return collaborations;
  }

  private parseSupplyJson(rawJson: string | null): Map<number, { clean: number; dirty: number; brand: string; quantity: number; number: number; text: string }> {
    const stored = new Map<number, { clean: number; dirty: number; brand: string; quantity: number; number: number; text: string }>();
    if (!rawJson) {
      return stored;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      return stored;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return stored;
    }
    for (const [key, value] of Object.entries(parsed)) {
      const match = /^id(\d+)([bcdqnt])$/.exec(key);
      if (!match) continue;
      const id = Number(match[1]);
      const current = stored.get(id) ?? { clean: 0, dirty: 0, brand: "", quantity: 0, number: 0, text: "" };
      const letter = match[2];
      if (letter === "c") current.clean = Number(value) || 0;
      if (letter === "d") current.dirty = Number(value) || 0;
      if (letter === "q") current.quantity = Number(value) || 0;
      if (letter === "n") current.number = Number(value) || 0;
      if (letter === "b") current.brand = String(value ?? "");
      if (letter === "t") current.text = String(value ?? "");
      stored.set(id, current);
    }
    return stored;
  }

  private buildSupplyJson(supplies: EmployeeReportSupply[]): Record<string, string | number> {
    const payload: Record<string, string | number> = {};
    for (const supply of supplies) {
      payload[`id${supply.id}b`] = supply.brand ?? "";
      payload[`id${supply.id}c`] = supply.clean ?? 0;
      payload[`id${supply.id}d`] = supply.dirty ?? 0;
      payload[`id${supply.id}n`] = supply.number ?? 0;
      payload[`id${supply.id}q`] = supply.quantity ?? 0;
      payload[`id${supply.id}t`] = supply.text ?? "";
    }
    return payload;
  }

  private buildCollaborationJson(collaborations: EmployeeReportCollaboration[]): Record<string, Array<Record<string, string | number>>> {
    const payload: Record<string, Array<Record<string, string | number>>> = {};
    for (const collaboration of collaborations) {
      const slot = this.computeDuration(collaboration.startAt, collaboration.stopAt, collaboration.pause);
      payload[String(collaboration.userId)] = [
        {
          start_at: collaboration.startAt,
          stop_at: collaboration.stopAt,
          pause: collaboration.pause,
          duration: slot.label,
          duration_minutes: slot.minutes,
        },
      ];
    }
    return payload;
  }

  private hasSupplyValues(supplies: EmployeeReportSupply[]): boolean {
    return supplies.some(
      (supply) =>
        (supply.clean ?? 0) > 0 ||
        (supply.dirty ?? 0) > 0 ||
        (supply.quantity ?? 0) > 0 ||
        (supply.number ?? 0) > 0 ||
        (supply.brand ?? "").trim() !== "" ||
        (supply.text ?? "").trim() !== "",
    );
  }

  private toActivity(row: ActivityRow): EmployeeReportActivity {
    return {
      id: Number(row.id),
      checkout: this.formatDate(row.checkout),
      checkoutTime: row.checkout_time,
      aptCode: row.apt_code ?? "",
      structureName: this.structureName(row),
      operationName: row.operation_name,
      hasReport: row.report_id !== null && Number(row.report_id) > 0,
    };
  }

  private structureName(row: Pick<ActivityRow, "structure_frontend" | "structure_name" | "apt_code">): string {
    return row.structure_frontend?.trim() || row.structure_name?.trim() || row.apt_code || "Struttura";
  }

  private displayName(name: string | null, lastname: string | null, id: number): string {
    const label = [name, lastname].filter((part) => part && part.trim() !== "").join(" ").trim();
    return label || `Utente ${id}`;
  }

  private parseDate(value: string | undefined): string {
    if (!value) {
      return new Intl.DateTimeFormat("en-CA", { timeZone: ROME_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException("Data non valida.");
    }
    return value;
  }

  private formatDate(value: Date | string | null): string {
    if (!value) return "";
    if (value instanceof Date) {
      const year = value.getFullYear();
      const month = String(value.getMonth() + 1).padStart(2, "0");
      const day = String(value.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    }
    return String(value).slice(0, 10);
  }

  private normalizeStoredTimes(report: ReportRow | null): { startAt: string; stopAt: string; pause: string; duration: string; durationMinutes: number } {
    return {
      startAt: this.clock(report?.start_at),
      stopAt: this.clock(report?.stop_at),
      pause: this.clock(report?.pause),
      duration: report?.duration?.trim() || "",
      durationMinutes: Number(report?.duration_minutes ?? 0) || 0,
    };
  }

  private clock(value: string | null | undefined): string {
    const match = String(value ?? "").match(TIME_PATTERN);
    return match ? `${match[1]}:${match[2]}` : "";
  }

  private requireTime(value: string, label: string): string {
    const time = this.clock(value);
    if (!time) {
      throw new BadRequestException(`${label} non valido. Usa il formato oo:mm.`);
    }
    return time;
  }

  private optionalTime(value: string | null | undefined): string {
    if (!value || value.trim() === "") return "";
    return this.requireTime(value, "Pausa");
  }

  private computeDuration(startAt: string, stopAt: string, pause: string): { label: string; minutes: number } {
    const start = this.minutesOf(startAt);
    const stop = this.minutesOf(stopAt);
    const pauseMinutes = pause ? this.minutesOf(pause) : 0;
    let minutes = stop - start;
    if (minutes < 0) minutes += 24 * 60;
    minutes = Math.max(0, minutes - pauseMinutes);
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return { label: `${hours}:${String(rest).padStart(2, "0")}`, minutes };
  }

  private minutesOf(value: string): number {
    const match = TIME_PATTERN.exec(value);
    if (!match) return 0;
    return Number(match[1]) * 60 + Number(match[2]);
  }

  private nonNegativeInteger(value: unknown, label: string): number {
    const number = Number(value ?? 0);
    if (!Number.isInteger(number) || number < 0 || number > 999) {
      throw new BadRequestException(`Quantità non valida per ${label}.`);
    }
    return number;
  }

  private shortText(value: unknown): string {
    return String(value ?? "").trim().slice(0, 80);
  }
}
