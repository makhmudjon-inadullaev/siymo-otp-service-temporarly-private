import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { SafeLogger } from './infra/logger';

async function bootstrap() {
  const logger = new SafeLogger();
  const app = await NestFactory.create(AppModule, { logger });

  // ── Swagger / OpenAPI ────────────────────────────────────────────────────
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Siymo OTP API')
    .setDescription(
      'Secure OTP generation and verification service supporting Voice and SMS channels.\n\n' +
      '**Security notes:**\n' +
      '- OTPs are hashed with HMAC-SHA256 and never stored or returned in plain text.\n' +
      '- Sessions are stored in Redis with a configurable TTL.\n' +
      '- Successful verification deletes the session to prevent replay attacks.',
    )
    .setVersion('1.0')
    .addTag('OTP', 'OTP initiation and verification endpoints')
    .addTag('Health', 'Service health and readiness checks')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
    customSiteTitle: 'Siymo OTP API Docs',
  });
  // ────────────────────────────────────────────────────────────────────────

  const port = process.env.PORT || 3000;
  await app.listen(port);
  logger.log(`Application listening on port ${port}`, 'Bootstrap');
  logger.log(`Swagger UI available at http://localhost:${port}/docs`, 'Bootstrap');
}

bootstrap();
