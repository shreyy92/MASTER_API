import { safeFetchExternal } from "../security/ssrfGuard";
import type {
  DiscoverySourceAdapter,
  DiscoverySourceAdapterContext,
  RawDiscoveredApi,
} from "../types/discoveryTypes";

const MARKDOWN_LINK_RE = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/i;

export function parsePublicApisMarkdown(
  markdown: string,
  options: { limit?: number; categoryFilter?: string; sourceUrl: string }
): RawDiscoveredApi[] {
  if (!markdown || typeof markdown !== "string") {
    throw new Error("Invalid Markdown payload from Public APIs repository");
  }

  const lines = markdown.split(/\r?\n/);
  const limit = options.limit ?? 50;
  const catFilter = options.categoryFilter?.trim().toLowerCase();

  let currentCategory = "developer-tools";
  const results: RawDiscoveredApi[] = [];

  for (const line of lines) {
    if (results.length >= limit) break;

    const headingMatch = /^###\s+(.+)$/.exec(line.trim());
    if (headingMatch?.[1]) {
      currentCategory = headingMatch[1].trim();
      continue;
    }

    if (!line.trim().startsWith("|")) continue;
    const cols = line
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim());

    if (cols.length < 5) continue;
    if (cols[0] === "API" || /^-+$/.test(cols[0] ?? "")) continue;

    if (catFilter && !currentCategory.toLowerCase().includes(catFilter)) {
      continue;
    }

    const linkMatch = MARKDOWN_LINK_RE.exec(cols[0] ?? "");
    if (!linkMatch) continue;

    const apiName = linkMatch[1]!.trim();
    const docUrl = linkMatch[2]!.trim();
    const description = cols[1] || null;
    const authCol = cols[2]?.replace(/`/g, "").trim() || "UNKNOWN";
    const httpsCol = cols[3]?.toLowerCase() === "yes";

    // Treat third-party directory access labels strictly as directory hints, never verified free access
    const accessHint =
      authCol.toLowerCase() === "no" ? "UNKNOWN" : "UNKNOWN";

    results.push({
      providerName: apiName,
      apiName,
      description,
      websiteUrl: docUrl,
      documentationUrl: docUrl,
      baseUrl: docUrl,
      openApiUrl: null,
      categoryHint: currentCategory,
      tags: [currentCategory.toLowerCase().replace(/[^a-z0-9]+/g, "-")],
      capabilities: description ? [description] : [],
      authHint: authCol,
      accessHint,
      httpsSupported: httpsCol,
      sourceItemUrl: options.sourceUrl,
    });
  }

  if (results.length === 0 && !markdown.includes("|")) {
    throw new Error("No structured API Markdown tables found in source payload");
  }

  return results;
}

const PUBLIC_APIS_MIRROR_URL =
  "https://cdn.jsdelivr.net/gh/public-apis/public-apis@master/README.md";

export class PublicApisMarkdownAdapter implements DiscoverySourceAdapter {
  public readonly adapterType = "PUBLIC_APIS_MARKDOWN";

  public async discover(
    context: DiscoverySourceAdapterContext
  ): Promise<RawDiscoveredApi[]> {
    let body: string;
    if (context.rawPayloadOverride !== undefined) {
      body = context.rawPayloadOverride;
    } else {
      try {
        body = (
          await safeFetchExternal(context.source.baseUrl, {
            ...context.safeFetchOptions,
            maxBytes: 4 * 1024 * 1024,
          })
        ).body;
      } catch (primaryErr) {
        // Fallback to SSRF-checked jsDelivr CDN mirror if raw.githubusercontent.com fails/times out
        const isDefaultGitHubRaw =
          context.source.baseUrl.includes("raw.githubusercontent.com/public-apis/public-apis");
        const isCustomMockedFetch = Boolean(context.safeFetchOptions?.fetchImpl);
        if (!isDefaultGitHubRaw || isCustomMockedFetch) {
          throw primaryErr;
        }
        body = (
          await safeFetchExternal(PUBLIC_APIS_MIRROR_URL, {
            ...context.safeFetchOptions,
            maxBytes: 4 * 1024 * 1024,
          })
        ).body;
      }
    }

    return parsePublicApisMarkdown(body, {
      limit: context.limit,
      categoryFilter: context.categoryFilter,
      sourceUrl: context.source.baseUrl,
    });
  }
}
