import { safeFetchExternal } from "../security/ssrfGuard";
import type {
  DiscoverySourceAdapter,
  DiscoverySourceAdapterContext,
  RawDiscoveredApi,
} from "../types/discoveryTypes";

interface OpenApiLikeDoc {
  openapi?: string;
  swagger?: string;
  info?: {
    title?: string;
    description?: string;
    version?: string;
    termsOfService?: string;
    contact?: { name?: string; url?: string };
    license?: { name?: string; url?: string };
  };
  servers?: Array<{ url?: string }>;
  host?: string;
  basePath?: string;
  schemes?: string[];
  paths?: Record<string, unknown>;
  security?: Array<Record<string, unknown>>;
  components?: {
    securitySchemes?: Record<string, { type?: string; scheme?: string }>;
  };
  securityDefinitions?: Record<string, { type?: string; scheme?: string }>;
}

export function parseOpenApiSpecToCandidate(
  rawJson: string,
  specUrl: string
): RawDiscoveredApi {
  let doc: OpenApiLikeDoc;
  try {
    doc = JSON.parse(rawJson) as OpenApiLikeDoc;
  } catch {
    throw new Error("Invalid JSON OpenAPI specification");
  }

  if (!doc || typeof doc !== "object" || (!doc.openapi && !doc.swagger)) {
    throw new Error("Document does not declare an openapi or swagger version");
  }
  if (!doc.info?.title || !doc.paths || typeof doc.paths !== "object") {
    throw new Error("OpenAPI specification missing required info.title or paths");
  }

  const parsedSpecUrl = new URL(specUrl);
  const serverUrl =
    doc.servers?.[0]?.url ||
    (doc.host
      ? `${doc.schemes?.[0] ?? "https"}://${doc.host}${doc.basePath ?? ""}`
      : parsedSpecUrl.origin);

  const schemes =
    doc.components?.securitySchemes ?? doc.securityDefinitions ?? {};
  const schemeList = Object.values(schemes);

  let authHint = "UNKNOWN";
  let accessHint = "UNKNOWN";
  if (schemeList.length === 0 && (!doc.security || doc.security.length === 0)) {
    authHint = "NONE";
    accessHint = "PUBLIC_NO_KEY";
  } else if (schemeList.some((s) => s.type === "oauth2")) {
    authHint = "OAUTH2";
  } else if (
    schemeList.some(
      (s) => s.type === "http" && s.scheme?.toLowerCase() === "bearer"
    )
  ) {
    authHint = "BEARER_TOKEN";
  } else if (schemeList.some((s) => s.type === "apiKey")) {
    authHint = "API_KEY";
  }

  const pathKeys = Object.keys(doc.paths);

  return {
    providerName: doc.info.contact?.name?.trim() || doc.info.title.trim(),
    apiName: doc.info.title.trim(),
    description: doc.info.description?.trim() ?? null,
    websiteUrl: doc.info.contact?.url?.trim() || parsedSpecUrl.origin,
    documentationUrl: doc.info.contact?.url?.trim() || specUrl,
    baseUrl: serverUrl,
    openApiUrl: specUrl,
    categoryHint: "developer-tools",
    capabilities: pathKeys.slice(0, 6),
    tags: ["openapi", doc.openapi ? `openapi-${doc.openapi}` : "swagger-2"],
    authHint,
    accessHint,
    httpsSupported: serverUrl.startsWith("https://"),
    termsUrl: doc.info.termsOfService?.trim() ?? null,
    licenseName: doc.info.license?.name?.trim() ?? null,
    sourceItemUrl: specUrl,
  };
}

export class OfficialOpenApiAdapter implements DiscoverySourceAdapter {
  public readonly adapterType = "OPENAPI_SPEC";

  public async discover(
    context: DiscoverySourceAdapterContext
  ): Promise<RawDiscoveredApi[]> {
    const body =
      context.rawPayloadOverride ??
      (await safeFetchExternal(context.source.baseUrl, context.safeFetchOptions))
        .body;

    // Support either a single OpenAPI spec or an array of RawDiscoveredApi records in tests/curated specs
    const parsed = JSON.parse(body) as unknown;
    if (Array.isArray(parsed)) {
      return (parsed as RawDiscoveredApi[]).slice(0, context.limit ?? 50);
    }
    return [parseOpenApiSpecToCandidate(body, context.source.baseUrl)];
  }
}

export class ManualDatasetAdapter implements DiscoverySourceAdapter {
  public readonly adapterType = "MANUAL_DATASET";

  public async discover(
    context: DiscoverySourceAdapterContext
  ): Promise<RawDiscoveredApi[]> {
    if (!context.rawPayloadOverride) {
      return [];
    }
    const parsed = JSON.parse(context.rawPayloadOverride) as RawDiscoveredApi[];
    if (!Array.isArray(parsed)) {
      throw new Error("Manual dataset payload must be an array");
    }
    return parsed.slice(0, context.limit ?? 50);
  }
}
