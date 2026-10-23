import type { IncomingHttpHeaders } from "node:http";
import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { DRIVER_SESSION_COOKIE, DriverAuthService, type DriverAuthSession } from "./driver-auth.service";

export type DriverSessionRequest = {
  headers: IncomingHttpHeaders;
  driverSession?: DriverAuthSession;
};

type CookieResponse = {
  cookie: (name: string, value: string, options: object) => void;
};

@Injectable()
export class DriverSessionGuard implements CanActivate {
  constructor(@Inject(DriverAuthService) private readonly driverAuth: DriverAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<DriverSessionRequest>();
    const session = await this.driverAuth.readSessionFromHeaders(request.headers);

    if (!session) {
      throw new UnauthorizedException("Driver authentication required.");
    }

    request.driverSession = session;
    const renewed = this.driverAuth.renewSessionCookie(session);
    if (renewed) {
      context.switchToHttp().getResponse<CookieResponse>().cookie(
        DRIVER_SESSION_COOKIE,
        renewed.cookieValue,
        renewed.cookieOptions,
      );
    }
    return true;
  }
}
