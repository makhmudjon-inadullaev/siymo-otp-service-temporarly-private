import { Module } from '@nestjs/common';
import { RedisProvider } from '../../infra/redis';
import { SmsProvider } from '../../providers/sms.provider';
import { VoiceProvider } from '../../providers/voice.provider';
import { OtpController } from './otp.controller';
import { OtpCrypto } from './otp.crypto';
import { OtpRepository } from './otp.repository';
import { OtpService } from './otp.service';

@Module({
  controllers: [OtpController],
  providers: [
    RedisProvider,
    OtpRepository,
    OtpCrypto,
    OtpService,
    VoiceProvider,
    SmsProvider,
  ],
})
export class OtpModule {}
