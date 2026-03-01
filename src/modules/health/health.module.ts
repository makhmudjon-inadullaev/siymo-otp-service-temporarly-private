import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { RedisProvider } from '../../infra/redis';
import { HealthController } from './health.controller';
import { RedisHealthIndicator } from './redis-health.indicator';

@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
  providers: [RedisProvider, RedisHealthIndicator],
})
export class HealthModule {}
