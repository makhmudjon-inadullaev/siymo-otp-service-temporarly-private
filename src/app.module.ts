import { Module } from '@nestjs/common';
import { HealthModule } from './modules/health/health.module';
import { OtpModule } from './modules/otp/otp.module';

@Module({
  imports: [OtpModule, HealthModule],
})
export class AppModule {}
