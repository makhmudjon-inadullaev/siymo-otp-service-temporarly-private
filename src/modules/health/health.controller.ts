import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import {
  HealthCheck,
  HealthCheckService,
  MemoryHealthIndicator,
} from '@nestjs/terminus';
import { RedisHealthIndicator } from './redis-health.indicator';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly redisHealth: RedisHealthIndicator,
    private readonly memory: MemoryHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  @ApiOperation({
    summary: 'Health check',
    description:
      'Returns the health status of the service and its dependencies (Redis, memory).',
  })
  @ApiOkResponse({
    description: 'All checks passed',
    schema: {
      example: {
        status: 'ok',
        info: {
          redis: { status: 'up' },
          'memory_heap': { status: 'up' },
        },
        error: {},
        details: {
          redis: { status: 'up' },
          'memory_heap': { status: 'up' },
        },
      },
    },
  })
  @ApiServiceUnavailableResponse({
    description: 'One or more health checks failed',
    schema: {
      example: {
        status: 'error',
        info: {},
        error: {
          redis: { status: 'down', message: 'connect ECONNREFUSED 127.0.0.1:6379' },
        },
        details: {
          redis: { status: 'down', message: 'connect ECONNREFUSED 127.0.0.1:6379' },
        },
      },
    },
  })
  check() {
    return this.health.check([
      () => this.redisHealth.isHealthy('redis'),
      () => this.memory.checkHeap('memory_heap', 300 * 1024 * 1024), // 300 MB
    ]);
  }
}
