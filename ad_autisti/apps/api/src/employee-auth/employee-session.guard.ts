import type { IncomingHttpHeaders } from "node:http";
import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { EmployeeAuthService, type EmployeeAuthSession } from "./employee-auth.service";

export type EmployeeSessionRequest = {
  headers: IncomingHttpHeaders;
  employeeSession?: EmployeeAuthSession;
};

@Injectable()
export class EmployeeSessionGuard implements CanActivate {
  constructor(@Inject(EmployeeAuthService) private readonly employeeAuth: EmployeeAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<EmployeeSessionRequest>();
    const session = await this.employeeAuth.readSessionFromHeaders(request.headers);

    if (!session) {
      throw new UnauthorizedException("Employee authentication required.");
    }

    request.employeeSession = session;
    return true;
  }
}
