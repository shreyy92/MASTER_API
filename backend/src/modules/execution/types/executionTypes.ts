import type { AuthenticationType, ProviderAccessType } from "../../../models";
import type { SafeFetchOptions } from "../../discovery/types/discoveryTypes";

export type HttpMethod = "GET" | "POST";

export interface OperationParameterSpec {
  name: string;
  type: "string" | "number" | "boolean";
  required: boolean;
  description: string;
  example: string | number | boolean;
}

export interface ProviderOperationConfig {
  operation: string;
  label: string;
  description: string;
  method: HttpMethod;
  endpointPath: string;
  idempotent: boolean;
  cacheable: boolean;
  cacheTtlSeconds: number;
  timeoutMs: number;
  maxRetries: number;
  parameters: OperationParameterSpec[];
  validateParams: (params: Record<string, unknown>) => Record<string, unknown>;
}

export interface ProviderCredentialConfig {
  type: "NONE" | "API_KEY_QUERY" | "API_KEY_HEADER" | "BEARER_TOKEN";
  envVarName?: string;
  headerOrQueryName?: string;
}

export interface TrustedCatalogExecutionConfig {
  catalogSlug: string;
  providerSlug: string;
  allowedBaseUrl: string;
  credential: ProviderCredentialConfig;
  perKeyLimitPerMinute: number;
  perProviderLimitPerMinute: number;
  operations: Record<string, ProviderOperationConfig>;
}

export interface ProviderExecutionRequest {
  requestId: string;
  catalogSlug: string;
  operation: string;
  parameters: Record<string, unknown>;
  sanitizedHeaders: Record<string, string>;
  consent: {
    allowPaidProvider: boolean;
  };
  includeRaw?: boolean;
}

export interface ProviderExecutionContext {
  requestId: string;
  config: TrustedCatalogExecutionConfig;
  operationConfig: ProviderOperationConfig;
  resolvedSecret: string | null;
  safeFetchOptions?: SafeFetchOptions;
}

export interface ProviderExecutionResult {
  normalizedData: Record<string, unknown>;
  rawProviderResponse?: unknown;
  upstreamStatus: number;
  retryCount: number;
  executedUrlHost: string;
}

export interface ProviderAdapter {
  readonly providerSlug: string;
  supports(operation: string): boolean;
  execute(
    request: ProviderExecutionRequest,
    context: ProviderExecutionContext
  ): Promise<ProviderExecutionResult>;
}

export interface ExecutionResponseMeta {
  requestId: string;
  provider: string;
  catalogSlug: string;
  operation: string;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  executedAt: string;
  durationMs: number;
  retryCount: number;
  cached: boolean;
}

export interface NormalizedExecutionSuccess {
  success: true;
  data: Record<string, unknown>;
  raw?: unknown;
  meta: ExecutionResponseMeta;
  error: null;
}

export interface ExecutableCatalogSummary {
  catalogSlug: string;
  name: string;
  description: string | null;
  providerSlug: string;
  providerName: string;
  categorySlug: string;
  categoryName: string;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  verificationStatus: string;
  documentationUrl: string | null;
  requiresPaidConsent: boolean;
  credentialsConfigured: boolean;
  cachingEnabled: boolean;
  operations: Array<{
    operation: string;
    label: string;
    description: string;
    method: HttpMethod;
    endpointPath: string;
    idempotent: boolean;
    parameters: OperationParameterSpec[];
  }>;
}
