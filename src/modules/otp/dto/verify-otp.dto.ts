import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, Matches } from 'class-validator';

export class VerifyOtpDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: 'Session ID returned from the initiate endpoint (UUID v4)' })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4', { message: 'sessionId: must be a valid UUID v4' })
  sessionId: string;

  @ApiProperty({ example: '528193', description: 'Numeric OTP code entered by the user' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d+$/, { message: 'otp: must be a numeric string' })
  otp: string;
}
