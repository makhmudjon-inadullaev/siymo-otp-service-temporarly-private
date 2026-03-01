import { Inject, Injectable } from '@nestjs/common';
import { HealthCheckError, HealthIndicator, HealthIndicatorResult } from '@nestjs/terminus';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../infra/redis';

// Re-export decorator alias so health.controller import stays clean
export { Inject as InjectRedis };

@Injectable()
export class RedisHealthIndicator extends HealthIndicator {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {
    super();
  }

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    try {
      const pong = await this.redis.ping();
      const isHealthy = pong === 'PONG';
      const result = this.getStatus(key, isHealthy);

      if (!isHealthy) {
        throw new HealthCheckError('Redis ping failed', result);
      }

      return result;
    } catch (err) {
      const result = this.getStatus(key, false, {
        message: err instanceof Error ? err.message : String(err),
      });
      throw new HealthCheckError('Redis health check failed', result);
    }
  }
}
