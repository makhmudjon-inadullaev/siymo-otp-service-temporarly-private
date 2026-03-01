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
  asterisk: {
    /** Asterisk server hostname or IP */
    host: process.env.ASTERISK_HOST || '127.0.0.1',
    /** AMI port (default 5038) */
    port: parseInt(process.env.ASTERISK_AMI_PORT || '5038', 10),
    /** AMI username (manager.conf) */
    username: process.env.ASTERISK_AMI_USER || 'admin',
    /** AMI secret */
    password: process.env.ASTERISK_AMI_PASSWORD || '',
    /**
     * SMS delivery method:
     *  - "dongle"       → chan_dongle DongleSendSMS action (GSM dongle / USB modem)
     *  - "message_send" → AMI MessageSend action (PJSIP/SIP MESSAGE)
     */
    smsAction: (process.env.ASTERISK_SMS_ACTION ||
      'dongle') as 'dongle' | 'message_send',
    /** chan_dongle device name (only used when smsAction = "dongle") */
    dongleDevice: process.env.ASTERISK_DONGLE_DEVICE || 'dongle0',

    voice: {
      /**
       * Base URL of the OTP audio generator microservice.
       * The service must expose POST /generate-otp-audio.
       */
      audioBaseUrl: process.env.OTP_AUDIO_BASE_URL || 'http://localhost:3001',

      /**
       * Channel prefix prepended to the E.164 phone number for AMI Originate.
       * Examples: "PJSIP/"  →  "PJSIP/+998901234567"
       *           "SIP/"    →  "SIP/+998901234567"
       *           "Local/"  →  "Local/+998901234567@outbound"
       */
      channelPrefix:
        process.env.ASTERISK_VOICE_CHANNEL_PREFIX || 'PJSIP/',

      /** Caller ID shown to the callee during the OTP call. */
      callerId:
        process.env.ASTERISK_VOICE_CALLER_ID || 'OTP Service <0000>',

      /**
       * AMI Originate dial timeout in milliseconds.
       * The call is abandoned if the callee does not answer within this window.
       */
      originateTimeout: parseInt(
        process.env.ASTERISK_VOICE_TIMEOUT || '30000',
        10,
      ),

      /**
       * Absolute path of the directory where temporary OTP WAV files are
       * written before being played by Asterisk.
       * Must be readable by the Asterisk process.
       */
      soundsDir:
        process.env.ASTERISK_SOUNDS_DIR || '/var/lib/asterisk/sounds',

      /**
       * Milliseconds to wait before deleting the temporary WAV file after
       * the AMI Originate action has been dispatched.
       * Must be long enough for the call to connect and complete playback.
       */
      audioCleanupDelay: parseInt(
        process.env.ASTERISK_VOICE_AUDIO_CLEANUP_DELAY || '120000',
        10,
      ),
    },
  },
};
