import { Module } from '@nestjs/common';
import { AmiModule } from './modules/ami/ami.module';
import { HealthModule } from './modules/health/health.module';
import { OtpModule } from './modules/otp/otp.module';

@Module({
  imports: [AmiModule, OtpModule, HealthModule],
})
export class AppModule {}
