import type { ZodType } from 'zod'
import type { Resolver } from 'react-hook-form'

export function zodResolver<T extends ZodType<any, any>>(schema: T): Resolver<any> {
  return async (values) => {
    const result = await schema.safeParseAsync(values)
    if (result.success) {
      return { values: result.data, errors: {} }
    }

    const issues = result.error.issues || (result.error as any).errors || []
    const errors: Record<string, any> = {}

    for (const issue of issues) {
      const path = issue.path.join('.') || 'root'
      if (!errors[path]) {
        errors[path] = {
          type: issue.code,
          message: issue.message,
        }
      }
    }

    return { values: {}, errors }
  }
}
