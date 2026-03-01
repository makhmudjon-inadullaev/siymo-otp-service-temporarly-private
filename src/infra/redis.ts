import { Provider } from '@nestjs/common';
import Redis from 'ioredis';
import { config } from './config';

export const REDIS_CLIENT = 'REDIS_CLIENT';

export const RedisProvider: Provider = {
  provide: REDIS_CLIENT,
  useFactory: () => {
    const client = new Redis(config.redisUrl, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: false,
    });

    client.on('connect', () => {
      // safe log: no OTP data
      console.log('[Redis] Connected');
    });

    client.on('error', (err) => {
      console.error('[Redis] Error:', err.message);
    });

    return client;
  },
};
