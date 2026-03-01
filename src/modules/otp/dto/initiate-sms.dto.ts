import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class InitiateSmsDto {
  @ApiProperty({ example: '+998901234567', description: 'Phone number in E.164 format' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+[1-9]\d{6,14}$/, { message: 'phone: invalid E.164 format' })
  phone: string;

  @ApiProperty({ example: 'uz', description: 'Language code for the SMS message' })
  @IsString({ message: 'language: must be a string' })
  @IsNotEmpty({ message: 'language: required' })
  language: string;

  @ApiPropertyOptional({ example: 6, description: 'OTP digit length (4-8)', default: 6 })
  @IsOptional()
  @IsInt({ message: 'length: must be an integer' })
  @Min(4, { message: 'length: must be at least 4' })
  @Max(8, { message: 'length: must be at most 8' })
  length?: number;

  @ApiPropertyOptional({ example: 60, description: 'OTP TTL in seconds (10-600)', default: 60 })
  @IsOptional()
  @IsInt({ message: 'expiration: must be an integer' })
  @Min(10, { message: 'expiration: must be between 10 and 600' })
  @Max(600, { message: 'expiration: must be between 10 and 600' })
  expiration?: number;

  @ApiPropertyOptional({ example: 3, description: 'Maximum verification attempts (1-10)', default: 3 })
  @IsOptional()
  @IsInt({ message: 'maxTries: must be an integer' })
  @Min(1, { message: 'maxTries: must be between 1 and 10' })
  @Max(10, { message: 'maxTries: must be between 1 and 10' })
  maxTries?: number;
}
