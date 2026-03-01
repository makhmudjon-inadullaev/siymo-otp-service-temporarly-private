import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { config } from '../../infra/config';

@Injectable()
export class OtpCrypto {
  /**
   * Generates a cryptographically secure numeric OTP string of `length` digits.
   * Preserves leading zeros (e.g. "004219").
   */
  generateOtp(length: number): string {
    const digits: string[] = [];
    const max = 10; // 0-9

    for (let i = 0; i < length; i++) {
      // Use rejection sampling to avoid modulo bias.
      // randomInt(0, max) gives a uniform integer in [0, 9].
      digits.push(String(crypto.randomInt(0, max)));
    }

    return digits.join('');
  }

  /**
   * Computes HMAC-SHA256 of (sessionId + ":" + otp) using the configured secret.
   * Binding to sessionId reduces risk if an OTP value is reused across sessions.
   */
  hashOtp(sessionId: string, otp: string): string {
    return crypto
      .createHmac('sha256', config.otpHmacSecret)
      .update(`${sessionId}:${otp}`)
      .digest('hex');
  }

  /**
   * Timing-safe comparison of two hash strings.
   * Prevents timing attacks against the stored OTP hash.
   */
  safeCompare(a: string, b: string): boolean {
    // Buffers must be the same length for timingSafeEqual.
    // Both values are hex HMAC-SHA256 digests, so they are always 64 chars.
    // This guard is a safety net in case of unexpected input.
    if (a.length !== b.length) {
      return false;
    }
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    return crypto.timingSafeEqual(bufA, bufB);
  }
}
