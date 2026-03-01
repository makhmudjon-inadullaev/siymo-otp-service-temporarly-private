import { Injectable, Logger } from '@nestjs/common';

export interface SmsDeliveryPayload {
  phone: string;
  otp: string;
  language: string;
}

/**
 * SMS OTP delivery provider.
 * Replace the stub body with your actual SMS gateway provider SDK call.
 */
@Injectable()
export class SmsProvider {
  private readonly logger = new Logger(SmsProvider.name);

  async send(payload: SmsDeliveryPayload): Promise<void> {
    // TODO: Integrate with SMS gateway (e.g. Twilio, Vonage, Eskiz, etc.)
    // IMPORTANT: Never log payload.otp
    this.logger.log(
      `[SmsProvider] Sending SMS OTP to ${payload.phone} in language [${payload.language}]`,
    );
    // stub — no-op
  }
}
