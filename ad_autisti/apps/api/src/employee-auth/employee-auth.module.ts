import { Module } from "@nestjs/common";
import { ThrottlerModule } from "@nestjs/throttler";
import { PrismaModule } from "../prisma/prisma.module";
import { EmployeeAuthController } from "./employee-auth.controller";
import { EmployeeAuthService } from "./employee-auth.service";
import { EmployeeSessionGuard } from "./employee-session.guard";

@Module({
  imports: [
    PrismaModule,
    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: 60_000,
          limit: 5,
        },
      ],
    }),
  ],
  controllers: [EmployeeAuthController],
  providers: [EmployeeAuthService, EmployeeSessionGuard],
  exports: [EmployeeAuthService, EmployeeSessionGuard],
})
export class EmployeeAuthModule {}
