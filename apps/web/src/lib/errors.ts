// Business error carried from services to route handlers (Task 5 maps it to the ApiError JSON).
export class AppError extends Error {
  code: string
  status: number
  fields?: Record<string, string>
  constructor(code: string, status: number, message: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.status = status
    this.fields = fields
  }
}
