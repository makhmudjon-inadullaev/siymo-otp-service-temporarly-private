import { Injectable, LoggerService } from '@nestjs/common';

/**
 * Safe logger — never logs OTP values.
 * Strips any field named "otp" or "otpHash" from objects before printing.
 */
@Injectable()
export class SafeLogger implements LoggerService {
  private sanitize(message: unknown): unknown {
    if (typeof message === 'object' && message !== null) {
      const sanitized = { ...(message as Record<string, unknown>) };
      delete sanitized['otp'];
      delete sanitized['otpHash'];
      return sanitized;
    }
    return message;
  }

  log(message: unknown, context?: string): void {
    console.log(`[LOG]${context ? ` [${context}]` : ''}`, this.sanitize(message));
  }

  error(message: unknown, trace?: string, context?: string): void {
    console.error(`[ERR]${context ? ` [${context}]` : ''}`, this.sanitize(message), trace ?? '');
  }

  warn(message: unknown, context?: string): void {
    console.warn(`[WRN]${context ? ` [${context}]` : ''}`, this.sanitize(message));
  }

  debug(message: unknown, context?: string): void {
    console.debug(`[DBG]${context ? ` [${context}]` : ''}`, this.sanitize(message));
  }

  verbose(message: unknown, context?: string): void {
    console.log(`[VRB]${context ? ` [${context}]` : ''}`, this.sanitize(message));
  }
}
