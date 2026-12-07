import { Ajv, type AnySchema, type ValidateFunction } from 'ajv';
import CustomError from '../errors/CustomError.ts';

export const ajv = new Ajv({ allErrors: true });

export function parseJson<T>(validator: ValidateFunction<T>, value: unknown, resource: string): T {
  if (!validator(value)) {
    const details = validator.errors
      ?.map((error) => {
        const missingProperty =
          'missingProperty' in error.params && typeof error.params.missingProperty === 'string'
            ? error.params.missingProperty
            : '';
        const field = error.instancePath.replace(/^\//, '').replaceAll('/', '.') || missingProperty;
        return `${field || 'request body'} ${error.message ?? 'is invalid'}`;
      })
      .join('; ');

    throw new CustomError({
      message: details ? `Invalid ${resource} data: ${details}` : `Invalid ${resource} data`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  return value;
}

export function nullableString(maxLength: number): AnySchema {
  return {
    anyOf: [{ type: 'string', maxLength }, { type: 'null' }],
  };
}

export function bodySchema(
  properties: Record<string, AnySchema>,
  required: string[] = [],
  additionalProperties = true,
) {
  return {
    type: 'object',
    properties,
    required,
    additionalProperties,
  } satisfies AnySchema;
}
