import { Body, Controller, Get, Inject, Param, ParseIntPipe, Put, Query, Req, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { EmployeeReportActivitiesResponse, EmployeeReportCollaborator, EmployeeReportDetail, EmployeeReportSaveResponse } from "@adam/types";
import { EmployeeSessionGuard, type EmployeeSessionRequest } from "../employee-auth/employee-session.guard";
import { SaveEmployeeReportDto } from "./dto/save-employee-report.dto";
import { EmployeeReportsService } from "./employee-reports.service";

@ApiTags("employee-reports")
@Controller("employee/reports")
@UseGuards(EmployeeSessionGuard)
export class EmployeeReportsController {
  constructor(
    @Inject(EmployeeReportsService)
    private readonly reports: EmployeeReportsService,
  ) {}

  @Get()
  list(@Req() request: EmployeeSessionRequest, @Query("date") date?: string): Promise<EmployeeReportActivitiesResponse> {
    return this.reports.list(request.employeeSession!, date);
  }

  @Get("collaborators")
  collaborators(@Req() request: EmployeeSessionRequest, @Query("q") query?: string): Promise<EmployeeReportCollaborator[]> {
    return this.reports.searchCollaborators(request.employeeSession!, query);
  }

  @Get(":housekeepingId")
  get(
    @Req() request: EmployeeSessionRequest,
    @Param("housekeepingId", ParseIntPipe) housekeepingId: number,
  ): Promise<EmployeeReportDetail> {
    return this.reports.get(request.employeeSession!, housekeepingId);
  }

  @Put(":housekeepingId")
  save(
    @Req() request: EmployeeSessionRequest,
    @Param("housekeepingId", ParseIntPipe) housekeepingId: number,
    @Body() dto: SaveEmployeeReportDto,
  ): Promise<EmployeeReportSaveResponse> {
    return this.reports.save(request.employeeSession!, housekeepingId, dto);
  }
}
