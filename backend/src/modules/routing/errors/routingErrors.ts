import { ApiError } from "../../../utils/ApiError";

export function routingError(
  statusCode: number,
  code:
    | "UNSUPPORTED_CAPABILITY"
    | "NO_ELIGIBLE_PROVIDER"
    | "PAID_CONSENT_REQUIRED"
    | "OVERAGE_CONSENT_REQUIRED"
    | "INVALID_PARAMETERS"
    | "PROVIDER_NOT_CONFIGURED"
    | "PROVIDER_TIMEOUT"
    | "PROVIDER_UNAVAILABLE"
    | "PROVIDER_RATE_LIMITED"
    | "ALL_PROVIDERS_FAILED"
    | "INSUFFICIENT_SCOPE",
  message: string,
  details?: unknown
): ApiError {
  return new ApiError(statusCode, code, message, details);
}
