import type { IncomingHttpHeaders } from "node:http";
import { Body, Controller, Get, Inject, Post, Req, Res, UseGuards } from "@nestjs/common";
import { ApiForbiddenResponse, ApiOkResponse, ApiTags, ApiTooManyRequestsResponse, ApiUnauthorizedResponse } from "@nestjs/swagger";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { EmployeeAuthLogoutResponse, EmployeeAuthMeResponse } from "@adam/types";
import { EmployeeLoginDto } from "./dto/employee-login.dto";
import { EmployeeAuthService, EMPLOYEE_SESSION_COOKIE } from "./employee-auth.service";
import { EmployeeSessionGuard, type EmployeeSessionRequest } from "./employee-session.guard";

type CookieResponse = {
  cookie: (name: string, value: string, options: object) => void;
  clearCookie: (name: string, options: object) => void;
};

type EmployeeAuthRequest = {
  headers: IncomingHttpHeaders;
};

@ApiTags("employee-auth")
@Controller("employee-auth")
export class EmployeeAuthController {
  constructor(
    @Inject(EmployeeAuthService)
    private readonly employeeAuth: EmployeeAuthService,
  ) {}

  @Post("login")
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOkResponse({
    schema: {
      example: {
        ok: true,
        user: {
          id: 1,
          email: "dipendente@example.com",
          name: "Nome",
          lastname: "Cognome",
          tenantId: 1,
        },
      },
    },
  })
  @ApiTooManyRequestsResponse({ description: "Too many employee login attempts." })
  @ApiUnauthorizedResponse({ description: "Invalid employee credentials." })
  @ApiForbiddenResponse({ description: "Untrusted employee auth origin." })
  async login(
    @Body() dto: EmployeeLoginDto,
    @Req() request: EmployeeAuthRequest,
    @Res({ passthrough: true }) response: CookieResponse,
  ) {
    this.employeeAuth.assertTrustedOrigin(request.headers);
    const result = await this.employeeAuth.login(dto);
    response.cookie(EMPLOYEE_SESSION_COOKIE, result.cookieValue, result.cookieOptions);
    return result.response;
  }

  @Get("me")
  @UseGuards(EmployeeSessionGuard)
  @ApiOkResponse({
    schema: {
      example: {
        authenticated: true,
        user: {
          id: 1,
          email: "dipendente@example.com",
          name: "Nome",
          lastname: "Cognome",
          tenantId: 1,
        },
      },
    },
  })
  @ApiUnauthorizedResponse({ description: "Missing or invalid employee session." })
  me(@Req() request: EmployeeSessionRequest): Promise<EmployeeAuthMeResponse> {
    return this.employeeAuth.me(request.employeeSession!);
  }

  @Post("logout")
  @ApiOkResponse({ schema: { example: { ok: true } } })
  @ApiForbiddenResponse({ description: "Untrusted employee auth origin." })
  async logout(
    @Req() request: EmployeeAuthRequest,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<EmployeeAuthLogoutResponse> {
    this.employeeAuth.assertTrustedOrigin(request.headers);
    response.clearCookie(EMPLOYEE_SESSION_COOKIE, this.employeeAuth.getClearCookieOptions());
    return { ok: true };
  }
}
