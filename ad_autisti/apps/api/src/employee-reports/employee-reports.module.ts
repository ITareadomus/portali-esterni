import { Module } from "@nestjs/common";
import { EmployeeAuthModule } from "../employee-auth/employee-auth.module";
import { EmployeeSessionGuard } from "../employee-auth/employee-session.guard";
import { PrismaModule } from "../prisma/prisma.module";
import { EmployeeReportsController } from "./employee-reports.controller";
import { EmployeeReportsService } from "./employee-reports.service";

@Module({
  imports: [PrismaModule, EmployeeAuthModule],
  controllers: [EmployeeReportsController],
  providers: [EmployeeReportsService, EmployeeSessionGuard],
})
export class EmployeeReportsModule {}
