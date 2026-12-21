export class ApiError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function validationError(message: string) {
  return new ApiError(400, "VALIDATION_ERROR", message);
}

export function notFoundError(message: string) {
  return new ApiError(404, "NOT_FOUND", message);
}

export function conflictError(message: string) {
  return new ApiError(409, "CONFLICT", message);
}
