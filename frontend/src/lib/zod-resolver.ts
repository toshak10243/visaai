import type { ZodType } from 'zod';
import type { FieldError, FieldValues, Resolver } from 'react-hook-form';
import { toNestErrors } from '@hookform/resolvers';

// Zod 4 errors use `issues`. Preserve parsed values and nested field errors.
export function zodResolver<T extends FieldValues>(
  schema: ZodType<T>,
): Resolver<T, unknown, T> {
  return async (values, _context, options) => {
    const result = await schema.safeParseAsync(values);
    if (result.success) return { values: result.data, errors: {} };
    const errors: Record<string, FieldError> = {};
    for (const issue of result.error.issues) {
      const parts = issue.path.map(String);
      if (
        parts.some((p) => ['__proto__', 'constructor', 'prototype'].includes(p))
      )
        continue;
      const path = parts.join('.') || 'root';
      if (!Object.hasOwn(errors, path))
        errors[path] = { type: issue.code, message: issue.message };
    }
    return { values: {}, errors: toNestErrors<T>(errors, options) };
  };
}
