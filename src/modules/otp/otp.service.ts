import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../../infra/config';
import { SmsProvider } from '../../providers/sms.provider';
import { VoiceProvider } from '../../providers/voice.provider';
import { InitiateSmsDto } from './dto/initiate-sms.dto';
import { InitiateVoiceDto } from './dto/initiate-voice.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { OtpCrypto } from './otp.crypto';
import { OtpRepository } from './otp.repository';
import { validateLanguage, validateLanguages } from './otp.validation';

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly otpRepo: OtpRepository,
    private readonly otpCrypto: OtpCrypto,
    private readonly voiceProvider: VoiceProvider,
    private readonly smsProvider: SmsProvider,
  ) {}

  // ---------------------------------------------------------------------------
  // Voice Initiation
  // ---------------------------------------------------------------------------

  async initiateVoice(dto: InitiateVoiceDto) {
    // Validate language codes
    const invalid = validateLanguages(dto.languages);
    if (invalid.length > 0) {
      throw new BadRequestException({
        message: 'Invalid request parameters',
        errors: [`languages: unsupported values: ${invalid.join(', ')}`],
      });
    }

    const length = dto.length ?? config.defaults.otpLength;
    const expiration = dto.expiration ?? config.defaults.expiration;
    const maxTries = dto.maxTries ?? config.defaults.maxTries;
    const repeat = dto.repeat ?? false;

    const otp = this.otpCrypto.generateOtp(length);
    const sessionId = uuidv4();
    const otpHash = this.otpCrypto.hashOtp(sessionId, otp);
    
    const now = Math.floor(Date.now() / 1000);

    await this.otpRepo.create(
      sessionId,
      {
        phone: dto.phone,
        channel: 'voice',
        languages: dto.languages,
        repeat,
        length,
        otpHash,
        attempts: 0,
        maxTries,
        status: 'PENDING',
        createdAt: now,
        expiresAt: now + expiration,
      },
      expiration,
    );

    this.logger.log(`[OtpService] Voice session created for phone ${dto.phone}, session=${sessionId}`);

    // Trigger delivery (non-blocking; errors are logged but do not fail the response)
    this.voiceProvider
      .send({ phone: dto.phone, otp, languages: dto.languages, repeat })
      .catch((err) => this.logger.error('[OtpService] Voice delivery error', err?.message));

    return {
      success: true,
      sessionId,
      channel: 'voice',
      phone: dto.phone,
      languages: dto.languages,
      length,
      repeat,
      expiresIn: expiration,
      maxTries,
      status: 'PENDING',
    };
  }

  // ---------------------------------------------------------------------------
  // SMS Initiation
  // ---------------------------------------------------------------------------

  async initiateSms(dto: InitiateSmsDto, rawBody: Record<string, unknown>) {
    // Reject `repeat` field for SMS
    if ('repeat' in rawBody) {
      throw new BadRequestException({
        message: 'Invalid request parameters',
        errors: ['repeat: not supported for SMS channel'],
      });
    }

    // Validate language code
    if (!validateLanguage(dto.language)) {
      throw new BadRequestException({
        message: 'Invalid request parameters',
        errors: [`language: unsupported value: ${dto.language}`],
      });
    }

    const length = dto.length ?? config.defaults.otpLength;
    const expiration = dto.expiration ?? config.defaults.expiration;
    const maxTries = dto.maxTries ?? config.defaults.maxTries;

    const otp = this.otpCrypto.generateOtp(length);
    const sessionId = uuidv4();
    const otpHash = this.otpCrypto.hashOtp(sessionId, otp);

    const now = Math.floor(Date.now() / 1000);

    await this.otpRepo.create(
      sessionId,
      {
        phone: dto.phone,
        channel: 'sms',
        languages: [dto.language],
        repeat: false,
        length,
        otpHash,
        attempts: 0,
        maxTries,
        status: 'PENDING',
        createdAt: now,
        expiresAt: now + expiration,
      },
      expiration,
    );

    this.logger.log(`[OtpService] SMS session created for phone ${dto.phone}, session=${sessionId}`);

    // Trigger delivery
    this.smsProvider
      .send({ phone: dto.phone, otp, language: dto.language })
      .catch((err) => this.logger.error('[OtpService] SMS delivery error', err?.message));

    return {
      success: true,
      sessionId,
      channel: 'sms',
      phone: dto.phone,
      language: dto.language,
      length,
      expiresIn: expiration,
      maxTries,
      status: 'PENDING',
    };
  }

  // ---------------------------------------------------------------------------
  // Verification
  // ---------------------------------------------------------------------------

  async verify(dto: VerifyOtpDto) {
    const { sessionId, otp } = dto;

    // Load session
    const session = await this.otpRepo.findById(sessionId);

    if (!session) {
      return {
        success: false,
        verified: false,
        message: 'Invalid or expired OTP',
      };
    }

    // Defensive expiry check
    const now = Math.floor(Date.now() / 1000);
    if (now > session.expiresAt) {
      // Best-effort delete; ignore errors
      this.otpRepo.delete(sessionId).catch(() => null);
      return {
        success: false,
        verified: false,
        message: 'Invalid or expired OTP',
      };
    }

    // Lockout check
    if (session.attempts >= session.maxTries) {
      return {
        success: false,
        verified: false,
        message: 'Too many attempts',
      };
    }

    // Compute & compare hash (timing-safe)
    const computedHash = this.otpCrypto.hashOtp(sessionId, otp);
    const matched = this.otpCrypto.safeCompare(computedHash, session.otpHash);

    if (matched) {
      // Delete session to prevent replay
      await this.otpRepo.delete(sessionId);
      this.logger.log(`[OtpService] OTP verified for session=${sessionId}`);
      return {
        success: true,
        verified: true,
        sessionId,
        channel: session.channel,
        message: 'OTP verified',
      };
    }

    // Mismatch: increment attempts without resetting TTL
    const newAttempts = await this.otpRepo.incrementAttempts(sessionId);

    if (newAttempts >= session.maxTries) {
      await this.otpRepo.updateStatus(sessionId, 'LOCKED');
      return {
        success: false,
        verified: false,
        message: 'Too many attempts',
      };
    }

    const triesLeft = session.maxTries - newAttempts;

    return {
      success: false,
      verified: false,
      channel: session.channel,
      message: 'Invalid or expired OTP',
      triesLeft,
    };
  }
}
