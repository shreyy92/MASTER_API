import { safeFetchExternal } from "../security/ssrfGuard";
import type {
  DiscoverySourceAdapter,
  DiscoverySourceAdapterContext,
  RawDiscoveredApi,
} from "../types/discoveryTypes";

interface ApisGuruEntry {
  preferred?: string;
  versions?: Record<
    string,
    {
      swaggerUrl?: string;
      swaggerYamlUrl?: string;
      link?: string;
      info?: {
        title?: string;
        description?: string;
        version?: string;
        termsOfService?: string;
        contact?: { url?: string; name?: string };
        license?: { name?: string; url?: string };
        "x-providerName"?: string;
        "x-apisguru-categories"?: string[];
        "x-origin"?: Array<{ url?: string }>;
      };
    }
  >;
}

export function parseApisGuruPayload(
  rawJson: string,
  options: { limit?: number; categoryFilter?: string; sourceUrl: string }
): RawDiscoveredApi[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid JSON payload from APIs.guru directory");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Expected object map from APIs.guru v2/list.json");
  }

  const results: RawDiscoveredApi[] = [];
  const limit = options.limit ?? 50;
  const catFilter = options.categoryFilter?.trim().toLowerCase();

  for (const [serviceKey, rawEntry] of Object.entries(
    parsed as Record<string, ApisGuruEntry>
  )) {
    if (results.length >= limit) break;
    if (!rawEntry || typeof rawEntry !== "object" || !rawEntry.versions) continue;

    const preferredKey =
      rawEntry.preferred && rawEntry.versions[rawEntry.preferred]
        ? rawEntry.preferred
        : Object.keys(rawEntry.versions)[0];
    if (!preferredKey) continue;

    const ver = rawEntry.versions[preferredKey];
    if (!ver || !ver.info) continue;

    const categories = Array.isArray(ver.info["x-apisguru-categories"])
      ? ver.info["x-apisguru-categories"]
      : [];
    const primaryCat = categories[0] ?? "developer-tools";
    if (
      catFilter &&
      !categories.some((c) => c.toLowerCase().includes(catFilter)) &&
      !serviceKey.toLowerCase().includes(catFilter)
    ) {
      continue;
    }

    const providerDomainGuess = serviceKey.split(":")[0] ?? serviceKey;
    const providerName =
      ver.info["x-providerName"]?.trim() ||
      ver.info.contact?.name?.trim() ||
      providerDomainGuess;
    const apiName = ver.info.title?.trim() || serviceKey;
    const websiteUrl =
      ver.info.contact?.url?.trim() || `https://${providerDomainGuess}`;
    const openApiUrl = ver.swaggerUrl?.trim() || ver.swaggerYamlUrl?.trim() || null;
    const documentationUrl =
      ver.link?.trim() || ver.info.contact?.url?.trim() || openApiUrl;

    results.push({
      providerName,
      apiName,
      description: ver.info.description?.trim() ?? null,
      websiteUrl,
      documentationUrl,
      baseUrl: websiteUrl,
      openApiUrl,
      categoryHint: primaryCat,
      tags: categories.map((c) => c.toLowerCase()),
      capabilities: ver.info.description ? [apiName] : [],
      authHint: "UNKNOWN",
      accessHint: "UNKNOWN",
      httpsSupported: websiteUrl.startsWith("https://"),
      termsUrl: ver.info.termsOfService?.trim() ?? null,
      licenseName: ver.info.license?.name?.trim() ?? null,
      sourceItemUrl: openApiUrl ?? options.sourceUrl,
    });
  }

  return results;
}

export class ApisGuruAdapter implements DiscoverySourceAdapter {
  public readonly adapterType = "APIS_GURU";

  public async discover(
    context: DiscoverySourceAdapterContext
  ): Promise<RawDiscoveredApi[]> {
    const body =
      context.rawPayloadOverride ??
      (
        await safeFetchExternal(context.source.baseUrl, {
          ...context.safeFetchOptions,
          maxBytes: 15 * 1024 * 1024, // APIs.guru list.json is multi-MB
        })
      ).body;

    return parseApisGuruPayload(body, {
      limit: context.limit,
      categoryFilter: context.categoryFilter,
      sourceUrl: context.source.baseUrl,
    });
  }
}
