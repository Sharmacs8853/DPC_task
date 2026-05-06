import { IsString, IsOptional } from 'class-validator';

export class CreateTaskDto {
  @IsString()
  type: string;

  @IsString()
  @IsOptional()
  idempotencyKey?: string;
}