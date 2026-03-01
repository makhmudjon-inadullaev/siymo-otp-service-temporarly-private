# siymo-otp

A production-ready **NestJS** backend for secure OTP generation and verification, supporting **Voice** and **SMS** delivery channels. OTPs are hashed with HMAC-SHA256, sessions are stored in **Redis**, and the API is fully documented with **OpenAPI/Swagger**.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Running the App](#running-the-app)
- [API Reference](#api-reference)
  - [POST /otp/initiate/voice](#post-otpinitiiatevoice)
  - [POST /otp/initiate/sms](#post-otpinitiatesms)
  - [POST /otp/verify](#post-otpverify)
  - [GET /health](#get-health)
- [Swagger UI](#swagger-ui)
- [Security Design](#security-design)
- [Redis Schema](#redis-schema)
- [Validation Rules](#validation-rules)
- [Asterisk AMI](#asterisk-ami)
- [Integrating Delivery Providers](#integrating-delivery-providers)
- [Debug Mode](#debug-mode)
- [Scripts](#scripts)

---

## Features

- Cryptographically secure numeric OTP generation (`crypto.randomInt` — no modulo bias)
- OTP stored only as **HMAC-SHA256 hash** — plain OTP never persisted or logged
- **Timing-safe comparison** (`crypto.timingSafeEqual`) to prevent hash-timing attacks
- Hash bound to `sessionId` — reusing the same OTP across sessions is rejected
- Redis **Hash** storage — attempt increments via `HINCRBY` never reset the session TTL
- Session **deleted on success** — prevents replay attacks
- Configurable **expiration** (10–600 s), **OTP length** (4–8 digits), **maxTries** (1–10)
- `repeat` field rejected with 400 for SMS channel
- Safe logger — strips `otp` / `otpHash` from all log output
- OpenAPI/Swagger docs out of the box
- Health check endpoint (Redis ping + heap memory)

---

## Tech Stack

| Layer | Library |
|---|---|
| Framework | [NestJS 10](https://nestjs.com) |
| Language | TypeScript 5 |
| Cache / Session Store | [ioredis 5](https://github.com/redis/ioredis) |
| Validation | [class-validator](https://github.com/typestack/class-validator) + [class-transformer](https://github.com/typestack/class-transformer) |
| API Docs | [@nestjs/swagger](https://docs.nestjs.com/openapi/introduction) |
| Health Checks | [@nestjs/terminus](https://docs.nestjs.com/recipes/terminus) |
| UUID | [uuid v9](https://github.com/uuidjs/uuid) |
| Asterisk AMI | [asterisk-manager](https://github.com/mscdex/asterisk-manager) |

---

## Project Structure

```
src/
├── main.ts                          # Bootstrap, Swagger setup, port binding
├── app.module.ts                    # Root module
│
├── infra/
│   ├── config.ts                    # Env config (OTP_HMAC_SECRET, REDIS_URL, AMI, etc.)
│   ├── redis.ts                     # ioredis provider (REDIS_CLIENT injection token)
│   └── logger.ts                    # SafeLogger — redacts otp/otpHash fields
│
├── modules/
│   ├── ami/
│   │   ├── ami.module.ts            # @Global() module — imported once in AppModule
│   │   ├── ami.service.ts           # Single AMI connection; sendViaDongle, sendViaMessageSend, etc.
│   │   └── asterisk-manager.d.ts   # TypeScript declarations for asterisk-manager
│   │
│   ├── otp/
│   │   ├── dto/
│   │   │   ├── initiate-voice.dto.ts   # Request shape + validation for voice
│   │   │   ├── initiate-sms.dto.ts     # Request shape + validation for SMS
│   │   │   └── verify-otp.dto.ts       # Request shape + validation for verify
│   │   ├── otp.controller.ts           # HTTP route handlers (3 endpoints)
│   │   ├── otp.service.ts              # Core business logic
│   │   ├── otp.repository.ts           # Redis Hash CRUD operations
│   │   ├── otp.crypto.ts               # OTP generation, HMAC hashing, safe compare
│   │   ├── otp.validation.ts           # OtpValidationPipe + language validators
│   │   └── otp.module.ts
│   │
│   └── health/
│       ├── health.controller.ts        # GET /health
│       ├── redis-health.indicator.ts   # Custom Redis PING health indicator
│       └── health.module.ts
│
└── providers/
    ├── voice.provider.ts            # Voice delivery — stub (wire AMI Originate here)
    └── sms.provider.ts              # SMS delivery — builds message, delegates to AmiService
```

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9
- A running **Redis** instance (local or remote)

Start Redis locally with Docker:

```bash
docker run -d -p 6379:6379 redis:7-alpine
```

### Installation

```bash
git clone <repo-url>
cd siymo-otp
npm install
```

### Environment Variables

Copy the example file and fill in the required values:

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
|---|---|---|---|
| `OTP_HMAC_SECRET` | **Yes** | — | Secret key for HMAC-SHA256 OTP hashing. Generate with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `REDIS_URL` | **Yes** | `redis://localhost:6379` | Redis connection string |
| `OTP_LANGUAGES` | No | `uz,ru,en` | Comma-separated list of accepted language codes |
| `PORT` | No | `3000` | HTTP server port |
| `NODE_ENV` | No | — | Set to `production` to suppress debug OTP logs |
| **Asterisk AMI (SMS provider)** | | | |
| `ASTERISK_HOST` | **Yes** | `127.0.0.1` | Hostname or IP of the Asterisk server |
| `ASTERISK_AMI_PORT` | No | `5038` | Asterisk Manager Interface (AMI) port |
| `ASTERISK_AMI_USER` | **Yes** | `admin` | AMI username (defined in `manager.conf`) |
| `ASTERISK_AMI_PASSWORD` | **Yes** | — | AMI secret |
| `ASTERISK_SMS_ACTION` | No | `dongle` | SMS delivery backend: `dongle` (chan_dongle) or `message_send` (PJSIP/SIP) |
| `ASTERISK_DONGLE_DEVICE` | No | `dongle0` | chan_dongle device name (only used when `ASTERISK_SMS_ACTION=dongle`) |
| **Voice provider** | | | |
| `OTP_AUDIO_BASE_URL` | **Yes** | `http://localhost:3001` | Base URL of the OTP audio generator service (POST `/generate-otp-audio`) |
| `ASTERISK_VOICE_CHANNEL_PREFIX` | No | `PJSIP/` | Channel prefix prepended to the E.164 number for AMI Originate (e.g. `SIP/`, `Local/`) |
| `ASTERISK_VOICE_CALLER_ID` | No | `OTP Service <0000>` | Caller ID shown to the subscriber during the OTP call |
| `ASTERISK_VOICE_TIMEOUT` | No | `30000` | Dial timeout in milliseconds before the call is abandoned |
| `ASTERISK_SOUNDS_DIR` | No | `/var/lib/asterisk/sounds` | Absolute path to Asterisk's sounds directory — must be readable by the Asterisk process |
| `ASTERISK_VOICE_AUDIO_CLEANUP_DELAY` | No | `120000` | Milliseconds after dispatch before the temporary WAV file is deleted |

### Running the App

```bash
# Development (watch mode)
npm run start:dev

# Production build + start
npm run build
npm run start:prod
```

---

## API Reference

All endpoints accept and return `application/json`.

---

### POST /otp/initiate/voice

Generates a secure OTP and triggers voice delivery.

**Request body:**

| Field | Type | Required | Default | Constraints |
|---|---|---|---|---|
| `phone` | string | Yes | — | E.164 format (e.g. `+998901234567`) |
| `languages` | string[] | Yes | — | Non-empty, no duplicates, values from `OTP_LANGUAGES` |
| `length` | number | No | `6` | Integer, 4–8 |
| `repeat` | boolean | No | `false` | Whether to repeat the voice message |
| `expiration` | number | No | `60` | Seconds, 10–600 |
| `maxTries` | number | No | `3` | Integer, 1–10 |

```json
POST /otp/initiate/voice
{
  "phone": "+998901234567",
  "languages": ["uz", "ru", "en"],
  "length": 6,
  "repeat": true,
  "expiration": 120,
  "maxTries": 5
}
```

**200 Response:**

```json
{
  "success": true,
  "sessionId": "550e8400-e29b-41d4-a716-446655440000",
  "channel": "voice",
  "phone": "+998901234567",
  "languages": ["uz", "ru", "en"],
  "length": 6,
  "repeat": true,
  "expiresIn": 120,
  "maxTries": 5,
  "status": "PENDING"
}
```

---

### POST /otp/initiate/sms

Generates a secure OTP and triggers SMS delivery. The `repeat` field is **not supported** — passing it returns `400`.

**Request body:**

| Field | Type | Required | Default | Constraints |
|---|---|---|---|---|
| `phone` | string | Yes | — | E.164 format |
| `language` | string | Yes | — | Single code from `OTP_LANGUAGES` |
| `length` | number | No | `6` | Integer, 4–8 |
| `expiration` | number | No | `60` | Seconds, 10–600 |
| `maxTries` | number | No | `3` | Integer, 1–10 |

```json
POST /otp/initiate/sms
{
  "phone": "+998901234567",
  "language": "uz",
  "length": 6,
  "expiration": 60,
  "maxTries": 3
}
```

**200 Response:**

```json
{
  "success": true,
  "sessionId": "d85c1c07-2dbf-4860-a78c-7c7d3d79f2c1",
  "channel": "sms",
  "phone": "+998901234567",
  "language": "uz",
  "length": 6,
  "expiresIn": 60,
  "maxTries": 3,
  "status": "PENDING"
}
```

---

### POST /otp/verify

Verifies the OTP for a given session. Enforces attempt limits and TTL. Deletes the session on success to prevent replay.

**Request body:**

| Field | Type | Required | Constraints |
|---|---|---|---|
| `sessionId` | string | Yes | UUID v4 |
| `otp` | string | Yes | Numeric string |

```json
POST /otp/verify
{
  "sessionId": "550e8400-e29b-41d4-a716-446655440000",
  "otp": "482031"
}
```

**Possible responses:**

| Scenario | `success` | `verified` | Extra fields |
|---|---|---|---|
| OTP matches | `true` | `true` | `sessionId`, `channel`, `message: "OTP verified"` |
| Wrong OTP (tries remain) | `false` | `false` | `channel`, `triesLeft` |
| Attempts exhausted | `false` | `false` | `message: "Too many attempts"` |
| Session expired / not found | `false` | `false` | `message: "Invalid or expired OTP"` |

```json
// Success
{ "success": true, "verified": true, "sessionId": "...", "channel": "voice", "message": "OTP verified" }

// Wrong OTP
{ "success": false, "verified": false, "channel": "sms", "message": "Invalid or expired OTP", "triesLeft": 2 }

// Too many attempts
{ "success": false, "verified": false, "message": "Too many attempts" }

// Expired / not found
{ "success": false, "verified": false, "message": "Invalid or expired OTP" }
```

---

### GET /health

Returns the health status of the service and its dependencies.

**200 (all healthy):**

```json
{
  "status": "ok",
  "info": {
    "redis": { "status": "up" },
    "memory_heap": { "status": "up" }
  },
  "error": {},
  "details": {
    "redis": { "status": "up" },
    "memory_heap": { "status": "up" }
  }
}
```

**503 (degraded):**

```json
{
  "status": "error",
  "info": {},
  "error": {
    "redis": { "status": "down", "message": "connect ECONNREFUSED 127.0.0.1:6379" }
  },
  "details": {
    "redis": { "status": "down", "message": "connect ECONNREFUSED 127.0.0.1:6379" }
  }
}
```

Checks performed:

| Check | Threshold | Description |
|---|---|---|
| `redis` | — | Sends `PING` to Redis, expects `PONG` |
| `memory_heap` | 300 MB | Fails if V8 heap usage exceeds 300 MB |

---

### Validation Error Shape (400)

All validation errors across all endpoints share the same structure:

```json
{
  "message": "Invalid request parameters",
  "errors": [
    "phone: invalid E.164 format",
    "expiration: must be between 10 and 600"
  ]
}
```

---

## Swagger UI

Interactive API docs are available at:

```
http://localhost:3000/docs
```

Raw OpenAPI JSON spec:

```
http://localhost:3000/docs-json
```

---

## Security Design

### OTP Generation

OTPs are generated using `crypto.randomInt(0, 10)` per digit — cryptographically secure with no modulo bias. Leading zeros are preserved (e.g. `"004219"` is valid for `length=6`).

### Hashing

The OTP is **never stored in plain text**. Only its HMAC-SHA256 hash is persisted in Redis:

```
otpHash = HMAC_SHA256(OTP_HMAC_SECRET, sessionId + ":" + otp)
```

Binding the hash to `sessionId` ensures a valid OTP from one session cannot be replayed against another.

### Comparison

Hash comparison uses `crypto.timingSafeEqual` to prevent timing-based attacks that could reveal the correct OTP through response-time differences.

### Replay Prevention

On successful verification the Redis key is immediately deleted. Any subsequent attempt with the same `sessionId` returns "Invalid or expired OTP".

### Attempt Tracking Without TTL Reset

Attempts are incremented with Redis `HINCRBY` on a Hash key. Unlike re-setting the whole key, `HINCRBY` does not touch the key's TTL — the session still expires at exactly the originally assigned time.

### Safe Logging

`SafeLogger` strips `otp` and `otpHash` fields from any object passed to a log call. No OTP value should ever appear in log output.

---

## Redis Schema

**Key:** `otp:{sessionId}`  
**Type:** Redis Hash  
**TTL:** Set once at creation; never reset on updates.

| Hash field | Type | Example |
|---|---|---|
| `phone` | string | `+998901234567` |
| `channel` | string | `voice` / `sms` |
| `languages` | JSON string | `["uz","ru","en"]` |
| `repeat` | string boolean | `"true"` / `"false"` |
| `length` | string number | `"6"` |
| `otpHash` | hex string | `"a3f9..."` |
| `attempts` | string number | `"0"` |
| `maxTries` | string number | `"3"` |
| `status` | string | `PENDING` / `LOCKED` |
| `createdAt` | Unix seconds | `"1700000000"` |
| `expiresAt` | Unix seconds | `"1700000060"` |

> SMS sessions store `language` as a single-element array: `["uz"]`.

---

## Validation Rules

| Field | Rule |
|---|---|
| `phone` | Required. E.164 format: `+{countrycode}{number}`, 7–15 digits |
| `languages` (voice) | Required. Non-empty array, no duplicates, values must be in `OTP_LANGUAGES` |
| `language` (sms) | Required. Single string, must be in `OTP_LANGUAGES` |
| `length` | Optional. Integer, 4–8. Default: `6` |
| `expiration` | Optional. Integer, 10–600. Default: `60` |
| `maxTries` | Optional. Integer, 1–10. Default: `3` |
| `repeat` | Optional (voice only). Boolean. Default: `false`. **Rejected** with 400 on SMS |

---

## Asterisk AMI

### Architecture

`AmiModule` (`src/modules/ami/`) is declared `@Global()` and imported **once** in `AppModule`. This means:

- A **single persistent TCP connection** is maintained for the whole process lifetime.
- Both `SmsProvider` and `VoiceProvider` (and any future provider) inject `AmiService` — no provider manages its own connection.
- `keepConnected()` handles automatic reconnection on socket drops.

### SMS Delivery Backends

Controlled by the `ASTERISK_SMS_ACTION` environment variable:

| Value | AMI Action | When to use |
|---|---|---|
| `dongle` *(default)* | `DongleSendSMS` | USB GSM modem via [chan_dongle](https://github.com/wdoekes/asterisk-chan-dongle) |
| `message_send` | `MessageSend` | PJSIP / SIP trunk that supports out-of-dialog `MESSAGE` |

### Message Templates

Per-language templates live in `src/providers/sms.provider.ts`. Default locales:

| Language | Template |
|---|---|
| `uz` | `OTP kodingiz: {otp}. Uni hech kimga bermang.` |
| `ru` | `Ваш OTP-код: {otp}. Никому не сообщайте.` |
| `en` | `Your OTP code: {otp}. Never share this code.` |

Add a new locale by extending the `SMS_TEMPLATES` map — no other changes required.

### Adding More AMI Integrations

Add helper methods to `AmiService` (e.g. `originateCall()` for voice, a new SMS gateway action, etc.) and call them from the relevant provider. The connection layer is never touched.

### Asterisk `manager.conf` Minimum Config

```ini
[general]
enabled = yes
port = 5038
bindaddr = 0.0.0.0

[admin]                  ; matches ASTERISK_AMI_USER
secret = your-secret     ; matches ASTERISK_AMI_PASSWORD
read = system,call,originate,message
write = system,call,originate,message
```

---

## Integrating Delivery Providers

The delivery layer is intentionally decoupled from the core OTP logic.

**SMS — `src/providers/sms.provider.ts`** (implemented via Asterisk AMI)

To add a new SMS backend:
1. Add a helper method to `AmiService` (e.g. `sendViaHttpGateway()`).
2. Add a new case to the `switch` in `SmsProvider.send()`.
3. Expose the selection via a new `ASTERISK_SMS_ACTION` enum value in `config.ts`.

**Voice — `src/providers/voice.provider.ts`** (stub — ready for implementation)

```ts
async send(payload: VoiceDeliveryPayload): Promise<void> {
  // payload.phone     — destination number (E.164)
  // payload.otp       — plain OTP (use here, do NOT log it)
  // payload.languages — ordered language preference list
  // payload.repeat    — whether to repeat the spoken message

  // Example using AmiService (already injectable):
  // await this.ami.originateCall(payload.phone, payload.otp, payload.languages);
}
```

Both providers are wired into `OtpModule` and injected into `OtpService`. Delivery is **fire-and-forget** — errors are logged but do not affect the HTTP response.

---

## Debug Mode

When `NODE_ENV` is not `production`, the service prints the generated OTP to the terminal for local testing:

```
[WRN] [OtpService] [DEBUG] Voice OTP for session=550e8400-... phone=+998901234567 otp=482031
[WRN] [OtpService] [DEBUG] SMS OTP for session=d85c1c07-... phone=+998901234567 otp=193047
```

> **Remove the debug log blocks** in `src/modules/otp/otp.service.ts` before deploying, or simply set `NODE_ENV=production` to suppress them automatically.

---

## Scripts

```bash
npm run start:dev      # Start in watch mode (development)
npm run start:debug    # Start with Node.js debugger attached
npm run build          # Compile TypeScript to dist/
npm run start:prod     # Run the compiled build
npm run test           # Run unit tests (Jest)
npm run test:cov       # Run tests with coverage report
npm run lint           # Run ESLint with auto-fix
```
