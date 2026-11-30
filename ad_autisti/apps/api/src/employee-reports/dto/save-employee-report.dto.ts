import { IsArray, IsOptional, IsString, MaxLength } from "class-validator";

export class SaveEmployeeReportDto {
  @IsString()
  @MaxLength(5)
  startAt!: string;

  @IsString()
  @MaxLength(5)
  stopAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5)
  pause?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  note?: string;

  @IsArray()
  supplies!: unknown[];

  @IsArray()
  collaborations!: unknown[];
}
