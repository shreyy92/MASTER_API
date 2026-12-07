import { ApiError } from "../../../utils/ApiError";

export function executionError(
  statusCode: number,
  code:
    | "INVALID_API_KEY"
    | "API_KEY_REVOKED"
    | "API_KEY_EXPIRED"
    | "INSUFFICIENT_SCOPE"
    | "CATALOG_ENTRY_NOT_FOUND"
    | "CATALOG_ENTRY_NOT_APPROVED"
    | "PROVIDER_NOT_VERIFIED"
    | "UNSUPPORTED_OPERATION"
    | "INVALID_PARAMETERS"
    | "PROVIDER_NOT_CONFIGURED"
    | "PAID_CONSENT_REQUIRED"
    | "PROVIDER_AUTHENTICATION_FAILED"
    | "PROVIDER_RATE_LIMITED"
    | "PROVIDER_TIMEOUT"
    | "PROVIDER_UNAVAILABLE"
    | "PROVIDER_INVALID_RESPONSE"
    | "TOO_MANY_REQUESTS"
    | "EXECUTION_LIMIT_EXCEEDED"
    | "EXECUTION_INTERNAL_ERROR",
  message: string,
  details?: unknown
): ApiError {
  return new ApiError(statusCode, code, message, details);
}
