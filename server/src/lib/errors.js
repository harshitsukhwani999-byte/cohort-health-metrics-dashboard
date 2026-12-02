// Consistent error shape (PRD section 9): { error: { code, message } }

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (code, message, details) => new ApiError(400, code, message, details);
export const unauthorized = (code = 'UNAUTHENTICATED', message = 'Please log in to continue.') => new ApiError(401, code, message);
export const forbidden = (message = 'You do not have permission to access this resource.') => new ApiError(403, 'FORBIDDEN', message);
export const notFound = (code, message) => new ApiError(404, code, message);

// Wraps async route handlers so rejected promises reach the error handler.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
