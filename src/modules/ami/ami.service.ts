import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import AsteriskManager = require('asterisk-manager');
import type { AmiAction, AmiResponse } from 'asterisk-manager';
import { config } from '../../infra/config';

/**
 * Shared Asterisk Manager Interface (AMI) service.
 *
 * Manages a **single** persistent AMI connection for the whole application.
 * Both SmsProvider and VoiceProvider (and any future provider) inject this
 * service to dispatch AMI actions without maintaining their own connections.
 *
 * Reconnects automatically via keepConnected() on socket drops.
 */
@Injectable()
export class AmiService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AmiService.name);
  private ami!: AsteriskManager;

  private readonly amiCfg = config.asterisk;

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  onModuleInit(): void {
    this.ami = new AsteriskManager(
      this.amiCfg.port,
      this.amiCfg.host,
      this.amiCfg.username,
      this.amiCfg.password,
      false, // disable unsolicited event stream — we only need request/response
    );

    this.ami.keepConnected();

    this.ami.on('connect', () =>
      this.logger.log(`Connected → ${this.amiCfg.host}:${this.amiCfg.port}`),
    );
    this.ami.on('close', () =>
      this.logger.warn('Connection closed — reconnecting automatically'),
    );
    this.ami.on('error', (err: Error) =>
      this.logger.error(`Connection error: ${err.message}`),
    );
  }

  onModuleDestroy(): void {
    try {
      this.ami.disconnect();
      this.logger.log('Disconnected cleanly');
    } catch {
      // ignore errors during shutdown
    }
  }

  // ── Low-level action dispatch ─────────────────────────────────────────────

  /**
   * Send any raw AMI action and return its response.
   * Use the higher-level helpers below when possible.
   */
  action(action: AmiAction): Promise<AmiResponse> {
    return new Promise((resolve, reject) => {
      this.ami.action(action, (err, res) => {
        if (err) return reject(err);
        resolve(res);
      });
    });
  }

  // ── SMS helpers ───────────────────────────────────────────────────────────

  /**
   * chan_dongle: DongleSendSMS
   * Requires chan_dongle loaded in Asterisk and a USB GSM modem configured.
   * Ref: https://github.com/wdoekes/asterisk-chan-dongle
   */
  async sendViaDongle(phone: string, message: string): Promise<void> {
    const res = await this.action({
      Action: 'DongleSendSMS',
      Device: this.amiCfg.dongleDevice,
      Number: phone,
      Message: message,
    }).catch((err: Error) => {
      this.logger.error(`DongleSendSMS error for ${phone}: ${err.message}`);
      throw err;
    });

    if (res.response?.toLowerCase() !== 'success') {
      const detail = res.message ?? JSON.stringify(res);
      const err = new Error(`DongleSendSMS non-success: ${detail}`);
      this.logger.error(err.message);
      throw err;
    }

    this.logger.log(`DongleSendSMS accepted for ${phone}`);
  }

  /**
   * AMI MessageSend (PJSIP / SIP MESSAGE out-of-dialog).
   * Ref: https://wiki.asterisk.org/wiki/display/AST/Asterisk+12+ManagerAction_MessageSend
   */
  async sendViaMessageSend(phone: string, message: string): Promise<void> {
    const res = await this.action({
      Action: 'MessageSend',
      To: `sms:${phone}`,
      Body: message,
    }).catch((err: Error) => {
      this.logger.error(`MessageSend error for ${phone}: ${err.message}`);
      throw err;
    });

    if (res.response?.toLowerCase() !== 'success') {
      const detail = res.message ?? JSON.stringify(res);
      const err = new Error(`MessageSend non-success: ${detail}`);
      this.logger.error(err.message);
      throw err;
    }

    this.logger.log(`MessageSend accepted for ${phone}`);
  }

  // ── Voice helpers ──────────────────────────────────────────────────────────

  /**
   * AMI Originate — place an outbound call and play back a sound file.
   *
   * Asterisk resolves `soundFile` relative to its configured sounds directory
   * (e.g. `/var/lib/asterisk/sounds`).  Pass the base name **without** the
   * `.wav` extension, e.g. `"otp-550e8400-e29b-41d4"`.
   *
   * @param channel   Full AMI channel string, e.g. `"PJSIP/+998901234567"`
   * @param soundFile Asterisk sound name without extension
   * @param callerId  Caller-ID string shown to the callee
   * @param timeout   Dial timeout in milliseconds
   */
  async originate(
    channel: string,
    soundFile: string,
    callerId: string,
    timeout: number,
  ): Promise<void> {
    const res = await this.action({
      Action: 'Originate',
      Channel: channel,
      Application: 'Playback',
      Data: soundFile,
      CallerID: callerId,
      Timeout: String(timeout),
      Async: 'true',
    }).catch((err: Error) => {
      this.logger.error(`Originate error for ${channel}: ${err.message}`);
      throw err;
    });

    // AMI returns Response: Success when the async originate is queued
    if (res.response?.toLowerCase() !== 'success') {
      const detail = res.message ?? JSON.stringify(res);
      const err = new Error(`Originate non-success: ${detail}`);
      this.logger.error(err.message);
      throw err;
    }

    this.logger.log(`Originate queued — channel=${channel}, sound=${soundFile}`);
  }
}
