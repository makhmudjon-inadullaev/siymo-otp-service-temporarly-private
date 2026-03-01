import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { InitiateSmsDto } from './dto/initiate-sms.dto';
import { InitiateVoiceDto } from './dto/initiate-voice.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { OtpService } from './otp.service';
import { OtpValidationPipe } from './otp.validation';

@ApiTags('OTP')
@Controller('otp')
export class OtpController {
  constructor(private readonly otpService: OtpService) {}

  /**
   * POST /otp/initiate/voice
   */
  @Post('initiate/voice')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Initiate a Voice OTP',
    description:
      'Generates a secure OTP, stores it in Redis and triggers voice delivery. Returns a sessionId used for subsequent verification.',
  })
  @ApiOkResponse({
    description: 'OTP session created and voice delivery triggered',
    schema: {
      example: {
        success: true,
        sessionId: '550e8400-e29b-41d4-a716-446655440000',
        channel: 'voice',
        phone: '+998901234567',
        languages: ['uz', 'ru', 'en'],
        length: 6,
        repeat: true,
        expiresIn: 120,
        maxTries: 5,
        status: 'PENDING',
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Validation error',
    schema: {
      example: {
        message: 'Invalid request parameters',
        errors: ['phone: invalid E.164 format'],
      },
    },
  })
  async initiateVoice(
    @Body(new OtpValidationPipe(InitiateVoiceDto)) dto: InitiateVoiceDto,
  ) {
    return this.otpService.initiateVoice(dto);
  }

  /**
   * POST /otp/initiate/sms
   * Raw body is also passed to detect forbidden `repeat` field.
   */
  @Post('initiate/sms')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Initiate an SMS OTP',
    description:
      'Generates a secure OTP, stores it in Redis and triggers SMS delivery. The `repeat` field is not supported and will return 400 if present.',
  })
  @ApiOkResponse({
    description: 'OTP session created and SMS delivery triggered',
    schema: {
      example: {
        success: true,
        sessionId: 'd85c1c07-2dbf-4860-a78c-7c7d3d79f2c1',
        channel: 'sms',
        phone: '+998901234567',
        language: 'uz',
        length: 6,
        expiresIn: 60,
        maxTries: 3,
        status: 'PENDING',
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Validation error or forbidden `repeat` field',
    schema: {
      example: {
        message: 'Invalid request parameters',
        errors: ['repeat: not supported for SMS channel'],
      },
    },
  })
  async initiateSms(
    @Body(new OtpValidationPipe(InitiateSmsDto)) dto: InitiateSmsDto,
    @Body() rawBody: Record<string, unknown>,
  ) {
    return this.otpService.initiateSms(dto, rawBody);
  }

  /**
   * POST /otp/verify
   */
  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify an OTP',
    description:
      'Verifies the OTP for the given sessionId. Enforces attempt limits and expiration. Deletes the session on success to prevent replay.',
  })
  @ApiOkResponse({
    description: 'OTP verified, wrong OTP, too many attempts, or expired/invalid session',
    schema: {
      examples: {
        success: {
          summary: 'Verified',
          value: { success: true, verified: true, sessionId: '550e8400-e29b-41d4-a716-446655440000', channel: 'voice', message: 'OTP verified' },
        },
        wrongOtp: {
          summary: 'Wrong OTP (session still active)',
          value: { success: false, verified: false, channel: 'voice', message: 'Invalid or expired OTP', triesLeft: 2 },
        },
        tooManyAttempts: {
          summary: 'Too many attempts',
          value: { success: false, verified: false, message: 'Too many attempts' },
        },
        expired: {
          summary: 'Expired or invalid session',
          value: { success: false, verified: false, message: 'Invalid or expired OTP' },
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Validation error (invalid sessionId or non-numeric OTP)',
    schema: {
      example: {
        message: 'Invalid request parameters',
        errors: ['sessionId: must be a valid UUID v4'],
      },
    },
  })
  async verify(
    @Body(new OtpValidationPipe(VerifyOtpDto)) dto: VerifyOtpDto,
  ) {
    return this.otpService.verify(dto);
  }
}
