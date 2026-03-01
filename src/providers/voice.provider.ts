import { Injectable, Logger } from '@nestjs/common';

export interface VoiceDeliveryPayload {
  phone: string;
  otp: string;
  languages: string[];
  repeat: boolean;
}

/**
 * Voice OTP delivery provider.
 * Replace the stub body with your actual telephony/IVR provider SDK call.
 */
@Injectable()
export class VoiceProvider {
  private readonly logger = new Logger(VoiceProvider.name);

  async send(payload: VoiceDeliveryPayload): Promise<void> {
    // TODO: Integrate with telephony provider (e.g. Twilio, Nexmo, etc.)
    // IMPORTANT: Never log payload.otp
    this.logger.log(
      `[VoiceProvider] Sending voice OTP to ${payload.phone} in languages [${payload.languages.join(', ')}], repeat=${payload.repeat}`,
    );
    // stub — no-op
  }
}
