import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { config } from '../../infra/config';

/**
 * Custom validation pipe that returns the project-defined 400 error shape:
 * { message: "Invalid request parameters", errors: [...] }
 */
@Injectable()
export class OtpValidationPipe implements PipeTransform {
  constructor(private readonly DtoClass: new () => object) {}

  async transform(value: unknown) {
    const object = plainToInstance(this.DtoClass, value);
    const errors = await validate(object as object, {
      whitelist: true,
      forbidNonWhitelisted: false,
      skipMissingProperties: false,
    });

    if (errors.length > 0) {
      const messages = this.flattenErrors(errors);
      throw new BadRequestException({
        message: 'Invalid request parameters',
        errors: messages,
      });
    }

    return object;
  }

  private flattenErrors(errors: ValidationError[], parentPath = ''): string[] {
    const messages: string[] = [];
    for (const error of errors) {
      const prop = parentPath ? `${parentPath}.${error.property}` : error.property;
      if (error.constraints) {
        messages.push(...Object.values(error.constraints));
      }
      if (error.children && error.children.length > 0) {
        messages.push(...this.flattenErrors(error.children, prop));
      }
    }
    return messages;
  }
}

/**
 * Validates language codes against the allowed list from config.
 */
export function validateLanguages(languages: string[]): string[] {
  const allowed = config.allowedLanguages;
  return languages.filter((l) => !allowed.includes(l));
}

export function validateLanguage(language: string): boolean {
  return config.allowedLanguages.includes(language);
}
