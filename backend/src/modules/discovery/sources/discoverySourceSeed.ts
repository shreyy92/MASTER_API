import type {
  DiscoverySourceType,
  DiscoveryTrustLevel,
  PrismaClient,
} from "@prisma/client";

export interface SeedDiscoverySourceDefinition {
  name: string;
  slug: string;
  sourceType: DiscoverySourceType;
  adapterType: string;
  baseUrl: string;
  documentationUrl: string;
  licenseName: string;
  enabled: boolean;
  trustLevel: DiscoveryTrustLevel;
}

export const INITIAL_DISCOVERY_SOURCES: SeedDiscoverySourceDefinition[] = [
  {
    name: "APIs.guru OpenAPI Directory",
    slug: "apis-guru-directory",
    sourceType: "OPENAPI_DIRECTORY",
    adapterType: "APIS_GURU",
    baseUrl: "https://api.apis.guru/v2/list.json",
    documentationUrl: "https://apis.guru/api-doc/",
    licenseName: "CC0-1.0 Universal (directory metadata); upstream API terms apply per provider",
    enabled: true,
    trustLevel: "MEDIUM",
  },
  {
    name: "Public APIs GitHub Directory",
    slug: "public-apis-github",
    sourceType: "GITHUB_REPOSITORY",
    adapterType: "PUBLIC_APIS_MARKDOWN",
    baseUrl:
      "https://raw.githubusercontent.com/public-apis/public-apis/master/README.md",
    documentationUrl: "https://github.com/public-apis/public-apis",
    licenseName: "MIT License (directory index); upstream provider terms apply",
    enabled: true,
    trustLevel: "LOW",
  },
  {
    name: "Official OpenAPI Specifications",
    slug: "official-openapi-specs",
    sourceType: "OFFICIAL_DOCUMENTATION",
    adapterType: "OPENAPI_SPEC",
    baseUrl: "https://spec.openapis.org",
    documentationUrl: "https://swagger.io/specification/",
    licenseName: "Apache-2.0 / Provider-Specific Official Specifications",
    enabled: true,
    trustLevel: "HIGH",
  },
  {
    name: "Curated Verified Provider Submissions",
    slug: "manual-provider-submissions",
    sourceType: "MANUAL_SUBMISSION",
    adapterType: "MANUAL_DATASET",
    baseUrl: "https://master-api.local/registry/submissions",
    documentationUrl: "https://master-api.local/docs/discovery",
    licenseName: "Internal Submission Registry",
    enabled: true,
    trustLevel: "MEDIUM",
  },
];

export async function seedDiscoverySources(prisma: PrismaClient): Promise<{
  sourcesCount: number;
}> {
  for (const source of INITIAL_DISCOVERY_SOURCES) {
    await prisma.discoverySource.upsert({
      where: { slug: source.slug },
      update: {
        name: source.name,
        sourceType: source.sourceType,
        adapterType: source.adapterType,
        baseUrl: source.baseUrl,
        documentationUrl: source.documentationUrl,
        licenseName: source.licenseName,
        enabled: source.enabled,
        trustLevel: source.trustLevel,
      },
      create: source,
    });
  }

  return { sourcesCount: INITIAL_DISCOVERY_SOURCES.length };
}
