import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ArrayNotEmpty,
  ArrayUnique,
} from 'class-validator';

export class InitiateVoiceDto {
  @ApiProperty({ example: '+998901234567', description: 'Phone number in E.164 format' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+[1-9]\d{6,14}$/, { message: 'phone: invalid E.164 format' })
  phone: string;

  @ApiProperty({
    example: ['uz', 'ru', 'en'],
    description: 'Non-empty list of language codes for voice playback',
    type: [String],
  })
  @IsArray({ message: 'languages: must be an array' })
  @ArrayNotEmpty({ message: 'languages: must not be empty' })
  @ArrayUnique({ message: 'languages: must not contain duplicates' })
  @IsString({ each: true, message: 'languages: each element must be a string' })
  languages: string[];

  @ApiPropertyOptional({ example: 6, description: 'OTP digit length (4-8)', default: 6 })
  @IsOptional()
  @IsInt({ message: 'length: must be an integer' })
  @Min(4, { message: 'length: must be at least 4' })
  @Max(8, { message: 'length: must be at most 8' })
  length?: number;

  @ApiPropertyOptional({ example: false, description: 'Repeat the voice OTP message', default: false })
  @IsOptional()
  @IsBoolean({ message: 'repeat: must be a boolean' })
  repeat?: boolean;

  @ApiPropertyOptional({ example: 120, description: 'OTP TTL in seconds (10-600)', default: 60 })
  @IsOptional()
  @IsInt({ message: 'expiration: must be an integer' })
  @Min(10, { message: 'expiration: must be between 10 and 600' })
  @Max(600, { message: 'expiration: must be between 10 and 600' })
  expiration?: number;

  @ApiPropertyOptional({ example: 5, description: 'Maximum verification attempts (1-10)', default: 3 })
  @IsOptional()
  @IsInt({ message: 'maxTries: must be an integer' })
  @Min(1, { message: 'maxTries: must be between 1 and 10' })
  @Max(10, { message: 'maxTries: must be between 1 and 10' })
  maxTries?: number;
}
