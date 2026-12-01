export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly field?: string
  readonly fields: Record<string, string>

  constructor(status: number, code: string, message: string, field?: string, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.field = field
    this.fields = fields
  }
}

export function toApiError(status: number, body: unknown): ApiError {
  const error = (body as { error?: { code?: unknown; message?: unknown; details?: unknown } } | null)?.error
  const code = typeof error?.code === 'string' ? error.code : 'unknown'
  const base = typeof error?.message === 'string' && error.message !== '' ? error.message : 'Something went wrong. Try again.'
  const fields = code === 'invalid_request' ? describeFields(error?.details) : {}
  const summary = Object.values(fields).join('; ')
  return new ApiError(status, code, summary ? `${base}. ${summary}.` : base, undefined, fields)
}

const reasons: Record<string, string> = {
  required: 'is required',
  min: 'is too low or too short',
  max: 'is too high or too long',
  gte: 'is too low',
  lte: 'is too high',
  gt: 'is too low',
  lt: 'is too high',
  oneof: 'is not an allowed choice',
  email: 'is not a valid email',
  len: 'has the wrong length',
  'invalid format': 'has the wrong format',
}

function describeFields(details: unknown): Record<string, string> {
  if (!details || typeof details !== 'object') return {}
  return Object.fromEntries(
    Object.entries(details as Record<string, unknown>).map(([field, tag]) => {
      const name = field.replace(/_/g, ' ').replace(/^./, (letter) => letter.toUpperCase())
      return [field, `${name} ${typeof tag === 'string' ? (reasons[tag] ?? 'is not valid') : 'is not valid'}`]
    }),
  )
}

export function asApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  return new ApiError(0, 'network', 'Cannot reach the server. Check the connection and try again.')
}
