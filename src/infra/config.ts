import * as dotenv from 'dotenv';
dotenv.config();

export const config = {
  otpHmacSecret: process.env.OTP_HMAC_SECRET || 'change-me-in-production',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  allowedLanguages: (process.env.OTP_LANGUAGES || 'uz,ru,en')
    .split(',')
    .map((l) => l.trim())
    .filter(Boolean),
  defaults: {
    otpLength: 6,
    expiration: 60,
    maxTries: 3,
  },
};
