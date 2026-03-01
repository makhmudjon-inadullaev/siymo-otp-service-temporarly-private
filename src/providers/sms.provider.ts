import { Injectable, Logger } from '@nestjs/common';
import { AmiService } from '../modules/ami/ami.service';
import { config } from '../infra/config';

export interface SmsDeliveryPayload {
  phone: string;
  otp: string;
  language: string;
}

/** Per-language OTP message templates. Add more locales here as needed. */
const SMS_TEMPLATES: Record<string, (otp: string) => string> = {
  uz: (otp) => `OTP kodingiz: ${otp}. Uni hech kimga bermang.`,
  ru: (otp) => `Ваш OTP-код: ${otp}. Никому не сообщайте.`,
  en: (otp) => `Your OTP code: ${otp}. Never share this code.`,
};

function buildMessage(otp: string, language: string): string {
  const tpl = SMS_TEMPLATES[language] ?? SMS_TEMPLATES['en'];
  return tpl(otp);
}

/**
 * SMS OTP delivery provider.
 *
 * Responsibilities:
 *  1. Build the localised message text.
 *  2. Route to the configured AMI delivery backend.
 *
 * The actual AMI connection and low-level action dispatch live in AmiService.
 * Adding a new SMS integration means adding a branch here and a helper in
 * AmiService — no connection management needed.
 */
@Injectable()
export class SmsProvider {
  private readonly logger = new Logger(SmsProvider.name);
  private readonly smsAction = config.asterisk.smsAction;

  constructor(private readonly ami: AmiService) {}

  async send(payload: SmsDeliveryPayload): Promise<void> {
    // IMPORTANT: never log payload.otp
    this.logger.log(
      `Sending SMS OTP to ${payload.phone} [lang=${payload.language}, action=${this.smsAction}]`,
    );

    const message = buildMessage(payload.otp, payload.language);

    switch (this.smsAction) {
      case 'dongle':
        await this.ami.sendViaDongle(payload.phone, message);
        break;
      case 'message_send':
        await this.ami.sendViaMessageSend(payload.phone, message);
        break;
      default:
        throw new Error(`Unknown ASTERISK_SMS_ACTION: ${this.smsAction as string}`);
    }
  }
}
