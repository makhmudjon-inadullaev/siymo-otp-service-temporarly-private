import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../infra/config';
import { AmiService } from '../modules/ami/ami.service';

export interface VoiceDeliveryPayload {
  phone: string;
  otp: string;
  languages: string[];
  repeat: boolean;
}

/**
 * Voice OTP delivery provider.
 *
 * Responsibilities:
 *  1. POST the OTP digits to the audio generator service → receive a WAV binary.
 *  2. Write the WAV to the Asterisk sounds directory under a unique filename.
 *  3. Dispatch an AMI Originate action that calls the subscriber and plays the
 *     audio file via Asterisk's Playback application.
 *  4. Schedule deletion of the temporary WAV file after the call window closes.
 *
 * Configuration (environment variables):
 *  OTP_AUDIO_BASE_URL                 – Base URL of the audio generator service
 *  ASTERISK_VOICE_CHANNEL_PREFIX      – Channel prefix, e.g. "PJSIP/" or "SIP/"
 *  ASTERISK_VOICE_CALLER_ID           – Caller ID shown to the subscriber
 *  ASTERISK_VOICE_TIMEOUT             – Dial timeout in ms (default 30 000)
 *  ASTERISK_SOUNDS_DIR                – Asterisk sounds directory (default /var/lib/asterisk/sounds)
 *  ASTERISK_VOICE_AUDIO_CLEANUP_DELAY – ms before the temp WAV is deleted (default 120 000)
 */
@Injectable()
export class VoiceProvider {
  private readonly logger = new Logger(VoiceProvider.name);
  private readonly voiceCfg = config.asterisk.voice;

  constructor(private readonly ami: AmiService) { }

  // ── Public API ─────────────────────────────────────────────────────────────

  async send(payload: VoiceDeliveryPayload): Promise<void> {
    // IMPORTANT: never log payload.otp
    this.logger.log(
      `[VoiceProvider] Initiating voice OTP call to ${payload.phone} ` +
      `[langs=${payload.languages.join(',')}, repeat=${payload.repeat}]`,
    );

    // Step 1 — Fetch the OTP audio from the generator service
    const audioBuffer = await this.fetchOtpAudio(
      payload.otp,
      payload.languages,
      payload.repeat,
    );

    // Step 2 — Persist the WAV to the Asterisk sounds directory
    const soundName = `otp-${uuidv4()}`;
    const filePath = path.join(this.voiceCfg.soundsDir, `${soundName}.wav`);

    await fs.promises.writeFile(filePath, audioBuffer);
    this.logger.debug(`[VoiceProvider] Audio written → ${filePath}`);

    // Step 3 — Place the outbound call via AMI Originate
    const channel = `${this.voiceCfg.channelPrefix}${payload.phone}`;

    // Provide the absolute path to Asterisk so it explicitly reads from the bind-mounted folder
    const asteriskPlaybackPath = path.join(this.voiceCfg.soundsDir, soundName);

    await this.ami.originate(
      channel,
      asteriskPlaybackPath,
      this.voiceCfg.callerId,
      this.voiceCfg.originateTimeout,
    );

    // Step 4 — Schedule cleanup once the call window has passed
    this.scheduleCleanup(filePath);
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  /**
   * POST to the OTP audio generator and return the WAV payload as a Buffer.
   *
   * Request body: { digits, langs, repeat }
   * Response:     audio/wav binary stream
   */
  private async fetchOtpAudio(
    otp: string,
    langs: string[],
    repeat: boolean,
  ): Promise<Buffer> {
    const url = `${this.voiceCfg.audioBaseUrl}/generate-otp-audio`;

    this.logger.debug(
      `[VoiceProvider] Fetching OTP audio from ${url} [langs=${langs.join(',')}, repeat=${repeat}]`,
    );

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ digits: otp, langs, repeat }),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `[VoiceProvider] Audio generator request failed (${url}): ${message}`,
      );
      throw err;
    }

    if (!response.ok) {
      const err = new Error(
        `[VoiceProvider] Audio generator returned HTTP ${response.status} for ${url}`,
      );
      this.logger.error(err.message);
      throw err;
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    this.logger.debug(`[VoiceProvider] Received ${buffer.byteLength} bytes of audio`);
    return buffer;
  }

  /**
   * Delete `filePath` after `audioCleanupDelay` milliseconds.
   * Errors are logged as warnings so cleanup failures never propagate.
   */
  private scheduleCleanup(filePath: string): void {
    setTimeout(() => {
      fs.promises.unlink(filePath).catch((err: Error) =>
        this.logger.warn(
          `[VoiceProvider] Could not delete temp audio file ${filePath}: ${err.message}`,
        ),
      );
    }, this.voiceCfg.audioCleanupDelay);
  }
}
