import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../infra/redis';

export interface OtpSession {
  phone: string;
  channel: 'voice' | 'sms';
  /** Always stored as array (single element for SMS). */
  languages: string[];
  repeat: boolean;
  length: number;
  otpHash: string;
  attempts: number;
  maxTries: number;
  status: 'PENDING' | 'VERIFIED' | 'LOCKED';
  createdAt: number;
  expiresAt: number;
}

@Injectable()
export class OtpRepository {
  private readonly KEY_PREFIX = 'otp';

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  private key(sessionId: string): string {
    return `${this.KEY_PREFIX}:${sessionId}`;
  }

  /**
   * Stores a new OTP session as a Redis Hash with a TTL.
   * Uses Boolean coercion strings because Redis Hash values are strings.
   */
  async create(sessionId: string, session: OtpSession, ttlSeconds: number): Promise<void> {
    const k = this.key(sessionId);

    await this.redis
      .multi()
      .hset(k, {
        phone: session.phone,
        channel: session.channel,
        languages: JSON.stringify(session.languages),
        repeat: String(session.repeat),
        length: String(session.length),
        otpHash: session.otpHash,
        attempts: String(session.attempts),
        maxTries: String(session.maxTries),
        status: session.status,
        createdAt: String(session.createdAt),
        expiresAt: String(session.expiresAt),
      })
      .expire(k, ttlSeconds)
      .exec();
  }

  /**
   * Loads an OTP session from Redis. Returns null if the key does not exist.
   */
  async findById(sessionId: string): Promise<OtpSession | null> {
    const k = this.key(sessionId);
    const raw = await this.redis.hgetall(k);

    if (!raw || Object.keys(raw).length === 0) {
      return null;
    }

    return {
      phone: raw.phone,
      channel: raw.channel as 'voice' | 'sms',
      languages: JSON.parse(raw.languages),
      repeat: raw.repeat === 'true',
      length: Number(raw.length),
      otpHash: raw.otpHash,
      attempts: Number(raw.attempts),
      maxTries: Number(raw.maxTries),
      status: raw.status as OtpSession['status'],
      createdAt: Number(raw.createdAt),
      expiresAt: Number(raw.expiresAt),
    };
  }

  /**
   * Increments the attempt counter without resetting TTL.
   * With Redis Hash, HINCRBY does not affect the key's TTL.
   */
  async incrementAttempts(sessionId: string): Promise<number> {
    const k = this.key(sessionId);
    return this.redis.hincrby(k, 'attempts', 1);
  }

  /**
   * Updates status field (e.g. LOCKED) without resetting TTL.
   */
  async updateStatus(sessionId: string, status: OtpSession['status']): Promise<void> {
    const k = this.key(sessionId);
    await this.redis.hset(k, 'status', status);
  }

  /**
   * Deletes the session (used on successful verification to prevent replay).
   */
  async delete(sessionId: string): Promise<void> {
    await this.redis.del(this.key(sessionId));
  }
}
