import { Global, Module } from '@nestjs/common';
import { AmiService } from './ami.service';

/**
 * Global module — import once in AppModule.
 * AmiService is then available for injection in every other module
 * (OtpModule's SmsProvider, VoiceProvider, etc.) without extra imports.
 */
@Global()
@Module({
  providers: [AmiService],
  exports: [AmiService],
})
export class AmiModule {}
