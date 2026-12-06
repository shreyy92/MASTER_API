import crypto from "node:crypto";
import type {
  ApiKeyStatus,
  AuthenticationType,
  CatalogVerificationStatus,
  CategoryStatus,
  Prisma,
  PrismaClient,
  ProviderAccessType,
  ProviderStatus,
} from "@prisma/client";

interface UserRow {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

interface ProjectRow {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface RefreshTokenRow {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

interface PasswordResetTokenRow {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

interface ApiKeyRow {
  id: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  userId: string;
  projectId: string;
  status: ApiKeyStatus;
  scopes: string[];
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  revokedAt: Date | null;
}

interface ApiCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string;
  displayOrder: number;
  status: CategoryStatus;
  createdAt: Date;
  updatedAt: Date;
}

interface ApiProviderRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  websiteUrl: string | null;
  baseUrl: string;
  documentationUrl: string | null;
  logoUrl: string | null;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  status: ProviderStatus;
  supportedRegions: string[];
  termsUrl: string | null;
  privacyUrl: string | null;
  verificationStatus: CatalogVerificationStatus;
  sourceUrl: string | null;
  lastVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface ProviderCategoryRow {
  providerId: string;
  categoryId: string;
  assignedAt: Date;
}

interface ApiCatalogEntryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  providerId: string;
  categoryId: string;
  baseUrl: string;
  documentationUrl: string | null;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  requestMethod: string | null;
  endpointPath: string | null;
  status: ProviderStatus;
  rateLimit: string | null;
  freeTierLimit: string | null;
  pricingDescription: string | null;
  supportedRegions: string[];
  tags: string[];
  capabilities: string[];
  inputParameters: Prisma.JsonValue | null;
  outputFormats: string[];
  supportedOperations: string[];
  usageRestrictions: string | null;
  termsUrl: string | null;
  privacyUrl: string | null;
  deprecationNotes: string | null;
  verificationStatus: CatalogVerificationStatus;
  sourceUrl: string | null;
  lastVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function pickSelect<T extends Record<string, unknown>>(
  row: T,
  select?: Record<string, boolean>
): Record<string, unknown> {
  if (!select) return { ...row };
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(select)) {
    if (v) out[k] = row[k];
  }
  return out;
}

export function createInMemoryPrisma() {
  const users: UserRow[] = [];
  const projects: ProjectRow[] = [];
  const refreshTokens: RefreshTokenRow[] = [];
  const passwordResetTokens: PasswordResetTokenRow[] = [];
  const apiKeys: ApiKeyRow[] = [];
  const apiCategories: ApiCategoryRow[] = [];
  const apiProviders: ApiProviderRow[] = [];
  const providerCategories: ProviderCategoryRow[] = [];
  const apiCatalogEntries: ApiCatalogEntryRow[] = [];

  const nextId = (prefix: string) =>
    `${prefix}_${crypto.randomBytes(6).toString("hex")}`;

  function matchesContains(
    value: string | null | undefined,
    filter?: { contains?: string; mode?: string }
  ): boolean {
    if (!filter?.contains) return true;
    if (!value) return false;
    return value.toLowerCase().includes(filter.contains.toLowerCase());
  }

  function compareField(
    a: unknown,
    b: unknown,
    dir: "asc" | "desc"
  ): number {
    const mult = dir === "desc" ? -1 : 1;
    if (a instanceof Date && b instanceof Date) {
      return (a.getTime() - b.getTime()) * mult;
    }
    if (typeof a === "number" && typeof b === "number") {
      return (a - b) * mult;
    }
    const as = String(a ?? "").toLowerCase();
    const bs = String(b ?? "").toLowerCase();
    return as.localeCompare(bs) * mult;
  }

  function sortRows<T extends Record<string, unknown>>(
    rows: T[],
    orderBy?: Array<Record<string, "asc" | "desc">>
  ): T[] {
    if (!orderBy || orderBy.length === 0) return [...rows];
    return [...rows].sort((a, b) => {
      for (const spec of orderBy) {
        const [field, dir] = Object.entries(spec)[0] ?? [];
        if (!field || !dir) continue;
        const cmp = compareField(a[field], b[field], dir);
        if (cmp !== 0) return cmp;
      }
      return 0;
    });
  }

  const db = {
    _store: {
      users,
      projects,
      refreshTokens,
      passwordResetTokens,
      apiKeys,
      apiCategories,
      apiProviders,
      providerCategories,
      apiCatalogEntries,
    },

    async $transaction<R>(fn: (tx: PrismaClient) => Promise<R>): Promise<R> {
      return fn(db as unknown as PrismaClient);
    },

    user: {
      async findUnique(args: {
        where: { id?: string; email?: string };
        select?: Record<string, boolean>;
      }) {
        const found = users.find((u) =>
          args.where.id ? u.id === args.where.id : u.email === args.where.email
        );
        return found ? pickSelect(found as unknown as Record<string, unknown>, args.select) : null;
      },
      async create(args: {
        data: { name: string; email: string; passwordHash: string };
        select?: Record<string, boolean>;
      }) {
        const now = new Date();
        const row: UserRow = {
          id: nextId("usr"),
          name: args.data.name,
          email: args.data.email,
          passwordHash: args.data.passwordHash,
          createdAt: now,
          updatedAt: now,
        };
        users.push(row);
        return pickSelect(row as unknown as Record<string, unknown>, args.select);
      },
      async update(args: {
        where: { id: string };
        data: Partial<UserRow>;
      }) {
        const row = users.find((u) => u.id === args.where.id);
        if (!row) throw new Error("User not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        return { ...row };
      },
    },

    project: {
      async findUnique(args: {
        where: { id: string };
        select?: Record<string, boolean>;
        include?: { _count?: { select?: { apiKeys?: boolean } } };
      }) {
        const row = projects.find((p) => p.id === args.where.id);
        if (!row) return null;
        const base = pickSelect(row as unknown as Record<string, unknown>, args.select);
        if (args.include?._count?.select?.apiKeys) {
          base._count = {
            apiKeys: apiKeys.filter((k) => k.projectId === row.id).length,
          };
        }
        return base;
      },
      async findMany(args: {
        where: { ownerId: string };
        include?: { _count?: { select?: { apiKeys?: boolean } } };
      }) {
        return projects
          .filter((p) => p.ownerId === args.where.ownerId)
          .map((row) => ({
            ...row,
            ...(args.include?._count?.select?.apiKeys
              ? {
                  _count: {
                    apiKeys: apiKeys.filter((k) => k.projectId === row.id).length,
                  },
                }
              : {}),
          }));
      },
      async create(args: {
        data: { name: string; description: string | null; ownerId: string };
        select?: Record<string, boolean>;
        include?: { _count?: { select?: { apiKeys?: boolean } } };
      }) {
        const now = new Date();
        const row: ProjectRow = {
          id: nextId("prj"),
          name: args.data.name,
          description: args.data.description ?? null,
          ownerId: args.data.ownerId,
          createdAt: now,
          updatedAt: now,
        };
        projects.push(row);
        const base = pickSelect(row as unknown as Record<string, unknown>, args.select);
        if (args.include?._count?.select?.apiKeys) {
          base._count = { apiKeys: 0 };
        }
        return base;
      },
      async update(args: {
        where: { id: string };
        data: { name?: string; description?: string | null };
        include?: { _count?: { select?: { apiKeys?: boolean } } };
      }) {
        const row = projects.find((p) => p.id === args.where.id);
        if (!row) throw new Error("Project not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        return {
          ...row,
          ...(args.include?._count?.select?.apiKeys
            ? {
                _count: {
                  apiKeys: apiKeys.filter((k) => k.projectId === row.id).length,
                },
              }
            : {}),
        };
      },
      async delete(args: { where: { id: string } }) {
        const idx = projects.findIndex((p) => p.id === args.where.id);
        if (idx === -1) throw new Error("Project not found");
        const [removed] = projects.splice(idx, 1);
        for (let i = apiKeys.length - 1; i >= 0; i--) {
          if (apiKeys[i]!.projectId === args.where.id) apiKeys.splice(i, 1);
        }
        return removed;
      },
    },

    refreshToken: {
      async create(args: {
        data: { userId: string; tokenHash: string; expiresAt: Date };
      }) {
        const row: RefreshTokenRow = {
          id: nextId("rt"),
          userId: args.data.userId,
          tokenHash: args.data.tokenHash,
          expiresAt: args.data.expiresAt,
          revokedAt: null,
          createdAt: new Date(),
        };
        refreshTokens.push(row);
        return { ...row };
      },
      async findUnique(args: {
        where: { tokenHash: string };
        include?: { user?: { select?: Record<string, boolean> } };
      }) {
        const row = refreshTokens.find(
          (t) => t.tokenHash === args.where.tokenHash
        );
        if (!row) return null;
        const user = users.find((u) => u.id === row.userId);
        return {
          ...row,
          ...(args.include?.user && user
            ? {
                user: pickSelect(
                  user as unknown as Record<string, unknown>,
                  args.include.user.select
                ),
              }
            : {}),
        };
      },
      async update(args: {
        where: { id: string };
        data: { revokedAt: Date };
      }) {
        const row = refreshTokens.find((t) => t.id === args.where.id);
        if (!row) throw new Error("RefreshToken not found");
        row.revokedAt = args.data.revokedAt;
        return { ...row };
      },
      async updateMany(args: {
        where: { userId?: string; tokenHash?: string; revokedAt?: null };
        data: { revokedAt: Date };
      }) {
        let count = 0;
        for (const row of refreshTokens) {
          if (args.where.userId && row.userId !== args.where.userId) continue;
          if (args.where.tokenHash && row.tokenHash !== args.where.tokenHash)
            continue;
          if (args.where.revokedAt === null && row.revokedAt !== null) continue;
          row.revokedAt = args.data.revokedAt;
          count++;
        }
        return { count };
      },
    },

    passwordResetToken: {
      async create(args: {
        data: { userId: string; tokenHash: string; expiresAt: Date };
      }) {
        const row: PasswordResetTokenRow = {
          id: nextId("prt"),
          userId: args.data.userId,
          tokenHash: args.data.tokenHash,
          expiresAt: args.data.expiresAt,
          usedAt: null,
          createdAt: new Date(),
        };
        passwordResetTokens.push(row);
        return { ...row };
      },
      async findUnique(args: {
        where: { tokenHash: string };
        select?: Record<string, boolean>;
      }) {
        const row = passwordResetTokens.find(
          (t) => t.tokenHash === args.where.tokenHash
        );
        return row
          ? pickSelect(row as unknown as Record<string, unknown>, args.select)
          : null;
      },
      async update(args: { where: { id: string }; data: { usedAt: Date } }) {
        const row = passwordResetTokens.find((t) => t.id === args.where.id);
        if (!row) throw new Error("PasswordResetToken not found");
        row.usedAt = args.data.usedAt;
        return { ...row };
      },
      async updateMany(args: {
        where: { userId: string; usedAt: null };
        data: { usedAt: Date };
      }) {
        let count = 0;
        for (const row of passwordResetTokens) {
          if (row.userId === args.where.userId && row.usedAt === null) {
            row.usedAt = args.data.usedAt;
            count++;
          }
        }
        return { count };
      },
    },

    apiKey: {
      async findMany(args: {
        where: { userId: string; projectId?: string };
        include?: { project?: { select?: { name?: boolean } } };
      }) {
        return apiKeys
          .filter(
            (k) =>
              k.userId === args.where.userId &&
              (!args.where.projectId || k.projectId === args.where.projectId)
          )
          .map((row) => {
            const proj = projects.find((p) => p.id === row.projectId);
            return {
              ...row,
              ...(args.include?.project
                ? { project: { name: proj?.name ?? "Unknown" } }
                : {}),
            };
          });
      },
      async findUnique(args: {
        where: { id?: string; keyHash?: string };
        select?: Record<string, boolean>;
        include?: { project?: { select?: { name?: boolean } } };
      }) {
        const row = apiKeys.find((k) =>
          args.where.id ? k.id === args.where.id : k.keyHash === args.where.keyHash
        );
        if (!row) return null;
        if (args.select) {
          return pickSelect(row as unknown as Record<string, unknown>, args.select);
        }
        const proj = projects.find((p) => p.id === row.projectId);
        return {
          ...row,
          ...(args.include?.project
            ? { project: { name: proj?.name ?? "Unknown" } }
            : {}),
        };
      },
      async create(args: {
        data: {
          name: string;
          keyPrefix: string;
          keyHash: string;
          userId: string;
          projectId: string;
          status: ApiKeyStatus;
          scopes: string[];
          expiresAt: Date | null;
        };
        include?: { project?: { select?: { name?: boolean } } };
      }) {
        const now = new Date();
        const row: ApiKeyRow = {
          id: nextId("key"),
          name: args.data.name,
          keyPrefix: args.data.keyPrefix,
          keyHash: args.data.keyHash,
          userId: args.data.userId,
          projectId: args.data.projectId,
          status: args.data.status,
          scopes: [...args.data.scopes],
          lastUsedAt: null,
          expiresAt: args.data.expiresAt,
          createdAt: now,
          updatedAt: now,
          revokedAt: null,
        };
        apiKeys.push(row);
        const proj = projects.find((p) => p.id === row.projectId);
        return {
          ...row,
          ...(args.include?.project
            ? { project: { name: proj?.name ?? "Unknown" } }
            : {}),
        };
      },
      async update(args: {
        where: { id: string };
        data: Partial<ApiKeyRow>;
        include?: { project?: { select?: { name?: boolean } } };
      }) {
        const row = apiKeys.find((k) => k.id === args.where.id);
        if (!row) throw new Error("ApiKey not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        const proj = projects.find((p) => p.id === row.projectId);
        return {
          ...row,
          ...(args.include?.project
            ? { project: { name: proj?.name ?? "Unknown" } }
            : {}),
        };
      },
    },

    apiCategory: {
      async upsert(args: {
        where: { slug: string };
        update: Partial<ApiCategoryRow>;
        create: Partial<ApiCategoryRow> & { name: string; slug: string };
      }) {
        const now = new Date();
        const existing = apiCategories.find((c) => c.slug === args.where.slug);
        if (existing) {
          Object.assign(existing, args.update, { updatedAt: now });
          return { ...existing };
        }
        const row: ApiCategoryRow = {
          id: nextId("cat"),
          name: args.create.name,
          slug: args.create.slug,
          description: args.create.description ?? null,
          icon: args.create.icon ?? "layers",
          displayOrder: args.create.displayOrder ?? 0,
          status: args.create.status ?? "ACTIVE",
          createdAt: now,
          updatedAt: now,
        };
        apiCategories.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: {
          status?: CategoryStatus;
          OR?: Array<{
            name?: { contains?: string; mode?: string };
            description?: { contains?: string; mode?: string };
            slug?: { contains?: string; mode?: string };
          }>;
        };
        skip?: number;
        take?: number;
        orderBy?: Array<Record<string, "asc" | "desc">>;
        include?: { _count?: { select?: { providers?: boolean; catalogEntries?: boolean } } };
      }) {
        const filtered = apiCategories.filter((row) => {
          const where = args?.where;
          if (!where) return true;
          if (where.status && row.status !== where.status) return false;
          if (where.OR && where.OR.length > 0) {
            const ok = where.OR.some(
              (cond) =>
                (cond.name && matchesContains(row.name, cond.name)) ||
                (cond.description && matchesContains(row.description, cond.description)) ||
                (cond.slug && matchesContains(row.slug, cond.slug))
            );
            if (!ok) return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as ApiCategoryRow[];
        const sliced = sorted.slice(
          args?.skip ?? 0,
          args?.take !== undefined ? (args.skip ?? 0) + args.take : undefined
        );
        return sliced.map((row) => ({
          ...row,
          ...(args?.include?._count
            ? {
                _count: {
                  providers: providerCategories.filter((pc) => pc.categoryId === row.id).length,
                  catalogEntries: apiCatalogEntries.filter((e) => e.categoryId === row.id).length,
                },
              }
            : {}),
        }));
      },
      async count(args?: {
        where?: {
          status?: CategoryStatus;
          OR?: Array<{
            name?: { contains?: string; mode?: string };
            description?: { contains?: string; mode?: string };
            slug?: { contains?: string; mode?: string };
          }>;
        };
      }) {
        const list = await this.findMany({ where: args?.where });
        return list.length;
      },
      async findUnique(args: {
        where: { slug?: string; id?: string };
        include?: { _count?: { select?: { providers?: boolean; catalogEntries?: boolean } } };
      }) {
        const row = apiCategories.find((c) =>
          args.where.slug ? c.slug === args.where.slug : c.id === args.where.id
        );
        if (!row) return null;
        return {
          ...row,
          ...(args.include?._count
            ? {
                _count: {
                  providers: providerCategories.filter((pc) => pc.categoryId === row.id).length,
                  catalogEntries: apiCatalogEntries.filter((e) => e.categoryId === row.id).length,
                },
              }
            : {}),
        };
      },
    },

    apiProvider: {
      async upsert(args: {
        where: { slug: string };
        update: Partial<ApiProviderRow>;
        create: Partial<ApiProviderRow> & { name: string; slug: string; baseUrl: string };
      }) {
        const now = new Date();
        const existing = apiProviders.find((p) => p.slug === args.where.slug);
        if (existing) {
          Object.assign(existing, args.update, { updatedAt: now });
          return { ...existing };
        }
        const row: ApiProviderRow = {
          id: nextId("prov"),
          name: args.create.name,
          slug: args.create.slug,
          description: args.create.description ?? null,
          websiteUrl: args.create.websiteUrl ?? null,
          baseUrl: args.create.baseUrl,
          documentationUrl: args.create.documentationUrl ?? null,
          logoUrl: args.create.logoUrl ?? null,
          accessType: args.create.accessType ?? "PUBLIC_NO_KEY",
          authenticationType: args.create.authenticationType ?? "NONE",
          status: args.create.status ?? "ACTIVE",
          supportedRegions: [...(args.create.supportedRegions ?? [])],
          termsUrl: args.create.termsUrl ?? null,
          privacyUrl: args.create.privacyUrl ?? null,
          verificationStatus: args.create.verificationStatus ?? "UNVERIFIED",
          sourceUrl: args.create.sourceUrl ?? null,
          lastVerifiedAt: args.create.lastVerifiedAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        apiProviders.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: {
          accessType?: ProviderAccessType;
          authenticationType?: AuthenticationType;
          status?: ProviderStatus;
          categories?: { some?: { category?: { slug?: string } } };
          OR?: Array<{
            name?: { contains?: string; mode?: string };
            description?: { contains?: string; mode?: string };
            slug?: { contains?: string; mode?: string };
          }>;
        };
        skip?: number;
        take?: number;
        orderBy?: Array<Record<string, "asc" | "desc">>;
        include?: {
          categories?: unknown;
          _count?: { select?: { catalogEntries?: boolean } };
        };
      }) {
        const filtered = apiProviders.filter((row) => {
          const where = args?.where;
          if (!where) return true;
          if (where.accessType && row.accessType !== where.accessType) return false;
          if (
            where.authenticationType &&
            row.authenticationType !== where.authenticationType
          ) {
            return false;
          }
          if (where.status && row.status !== where.status) return false;
          const catSlug = where.categories?.some?.category?.slug;
          if (catSlug) {
            const cat = apiCategories.find((c) => c.slug === catSlug);
            if (!cat) return false;
            const linked = providerCategories.some(
              (pc) => pc.providerId === row.id && pc.categoryId === cat.id
            );
            if (!linked) return false;
          }
          if (where.OR && where.OR.length > 0) {
            const ok = where.OR.some(
              (cond) =>
                (cond.name && matchesContains(row.name, cond.name)) ||
                (cond.description && matchesContains(row.description, cond.description)) ||
                (cond.slug && matchesContains(row.slug, cond.slug))
            );
            if (!ok) return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as ApiProviderRow[];
        const sliced = sorted.slice(
          args?.skip ?? 0,
          args?.take !== undefined ? (args.skip ?? 0) + args.take : undefined
        );
        return sliced.map((row) => ({
          ...row,
          ...(args?.include?.categories
            ? {
                categories: providerCategories
                  .filter((pc) => pc.providerId === row.id)
                  .map((pc) => {
                    const cat = apiCategories.find((c) => c.id === pc.categoryId);
                    return {
                      category: {
                        id: cat?.id ?? "",
                        name: cat?.name ?? "",
                        slug: cat?.slug ?? "",
                      },
                    };
                  }),
              }
            : {}),
          ...(args?.include?._count
            ? {
                _count: {
                  catalogEntries: apiCatalogEntries.filter((e) => e.providerId === row.id)
                    .length,
                },
              }
            : {}),
        }));
      },
      async count(args?: {
        where?: Parameters<typeof db.apiProvider.findMany>[0] extends infer T
          ? T extends { where?: infer W }
            ? W
            : never
          : never;
      }) {
        const list = await this.findMany({ where: args?.where });
        return list.length;
      },
      async findUnique(args: {
        where: { slug?: string; id?: string };
        select?: Record<string, boolean>;
        include?: {
          categories?: unknown;
          _count?: { select?: { catalogEntries?: boolean } };
        };
      }) {
        const row = apiProviders.find((p) =>
          args.where.slug ? p.slug === args.where.slug : p.id === args.where.id
        );
        if (!row) return null;
        if (args.select) {
          return pickSelect(row as unknown as Record<string, unknown>, args.select);
        }
        return {
          ...row,
          ...(args.include?.categories
            ? {
                categories: providerCategories
                  .filter((pc) => pc.providerId === row.id)
                  .map((pc) => {
                    const cat = apiCategories.find((c) => c.id === pc.categoryId);
                    return {
                      category: {
                        id: cat?.id ?? "",
                        name: cat?.name ?? "",
                        slug: cat?.slug ?? "",
                      },
                    };
                  }),
              }
            : {}),
          ...(args.include?._count
            ? {
                _count: {
                  catalogEntries: apiCatalogEntries.filter((e) => e.providerId === row.id)
                    .length,
                },
              }
            : {}),
        };
      },
    },

    providerCategory: {
      async upsert(args: {
        where: { providerId_categoryId: { providerId: string; categoryId: string } };
        update: Partial<ProviderCategoryRow>;
        create: { providerId: string; categoryId: string };
      }) {
        const key = args.where.providerId_categoryId;
        const existing = providerCategories.find(
          (pc) => pc.providerId === key.providerId && pc.categoryId === key.categoryId
        );
        if (existing) {
          Object.assign(existing, args.update);
          return { ...existing };
        }
        const row: ProviderCategoryRow = {
          providerId: args.create.providerId,
          categoryId: args.create.categoryId,
          assignedAt: new Date(),
        };
        providerCategories.push(row);
        return { ...row };
      },
    },

    apiCatalogEntry: {
      async upsert(args: {
        where: { slug: string };
        update: Partial<ApiCatalogEntryRow>;
        create: Partial<ApiCatalogEntryRow> & {
          name: string;
          slug: string;
          providerId: string;
          categoryId: string;
          baseUrl: string;
        };
      }) {
        const now = new Date();
        const existing = apiCatalogEntries.find((e) => e.slug === args.where.slug);
        if (existing) {
          Object.assign(existing, args.update, { updatedAt: now });
          return { ...existing };
        }
        const row: ApiCatalogEntryRow = {
          id: nextId("cat_entry"),
          name: args.create.name,
          slug: args.create.slug,
          description: args.create.description ?? null,
          providerId: args.create.providerId,
          categoryId: args.create.categoryId,
          baseUrl: args.create.baseUrl,
          documentationUrl: args.create.documentationUrl ?? null,
          accessType: args.create.accessType ?? "PUBLIC_NO_KEY",
          authenticationType: args.create.authenticationType ?? "NONE",
          requestMethod: args.create.requestMethod ?? null,
          endpointPath: args.create.endpointPath ?? null,
          status: args.create.status ?? "ACTIVE",
          rateLimit: args.create.rateLimit ?? null,
          freeTierLimit: args.create.freeTierLimit ?? null,
          pricingDescription: args.create.pricingDescription ?? null,
          supportedRegions: [...(args.create.supportedRegions ?? [])],
          tags: [...(args.create.tags ?? [])],
          capabilities: [...(args.create.capabilities ?? [])],
          inputParameters: args.create.inputParameters ?? null,
          outputFormats: [...(args.create.outputFormats ?? [])],
          supportedOperations: [...(args.create.supportedOperations ?? [])],
          usageRestrictions: args.create.usageRestrictions ?? null,
          termsUrl: args.create.termsUrl ?? null,
          privacyUrl: args.create.privacyUrl ?? null,
          deprecationNotes: args.create.deprecationNotes ?? null,
          verificationStatus: args.create.verificationStatus ?? "UNVERIFIED",
          sourceUrl: args.create.sourceUrl ?? null,
          lastVerifiedAt: args.create.lastVerifiedAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        apiCatalogEntries.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: {
          category?: { slug?: string };
          provider?: { slug?: string };
          accessType?: ProviderAccessType;
          authenticationType?: AuthenticationType;
          status?: ProviderStatus;
          OR?: Array<{
            name?: { contains?: string; mode?: string };
            description?: { contains?: string; mode?: string };
            slug?: { contains?: string; mode?: string };
            tags?: { has?: string };
            provider?: { name?: { contains?: string; mode?: string } };
            category?: { name?: { contains?: string; mode?: string } };
          }>;
        };
        skip?: number;
        take?: number;
        orderBy?: Array<Record<string, "asc" | "desc">>;
        include?: { provider?: unknown; category?: unknown };
      }) {
        const filtered = apiCatalogEntries.filter((row) => {
          const where = args?.where;
          if (!where) return true;
          const prov = apiProviders.find((p) => p.id === row.providerId);
          const cat = apiCategories.find((c) => c.id === row.categoryId);
          if (where.category?.slug && cat?.slug !== where.category.slug) return false;
          if (where.provider?.slug && prov?.slug !== where.provider.slug) return false;
          if (where.accessType && row.accessType !== where.accessType) return false;
          if (
            where.authenticationType &&
            row.authenticationType !== where.authenticationType
          ) {
            return false;
          }
          if (where.status && row.status !== where.status) return false;
          if (where.OR && where.OR.length > 0) {
            const ok = where.OR.some(
              (cond) =>
                (cond.name && matchesContains(row.name, cond.name)) ||
                (cond.description && matchesContains(row.description, cond.description)) ||
                (cond.slug && matchesContains(row.slug, cond.slug)) ||
                (cond.tags?.has && row.tags.includes(cond.tags.has)) ||
                (cond.provider?.name && matchesContains(prov?.name, cond.provider.name)) ||
                (cond.category?.name && matchesContains(cat?.name, cond.category.name))
            );
            if (!ok) return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as ApiCatalogEntryRow[];
        const sliced = sorted.slice(
          args?.skip ?? 0,
          args?.take !== undefined ? (args.skip ?? 0) + args.take : undefined
        );
        return sliced.map((row) => {
          const prov = apiProviders.find((p) => p.id === row.providerId);
          const cat = apiCategories.find((c) => c.id === row.categoryId);
          return {
            ...row,
            ...(args?.include?.provider
              ? {
                  provider: {
                    id: prov?.id ?? "",
                    name: prov?.name ?? "",
                    slug: prov?.slug ?? "",
                    websiteUrl: prov?.websiteUrl ?? null,
                  },
                }
              : {}),
            ...(args?.include?.category
              ? {
                  category: {
                    id: cat?.id ?? "",
                    name: cat?.name ?? "",
                    slug: cat?.slug ?? "",
                    icon: cat?.icon ?? "layers",
                  },
                }
              : {}),
          };
        });
      },
      async count(args?: {
        where?: Parameters<typeof db.apiCatalogEntry.findMany>[0] extends infer T
          ? T extends { where?: infer W }
            ? W
            : never
          : never;
      }) {
        const list = await this.findMany({ where: args?.where });
        return list.length;
      },
      async findUnique(args: {
        where: { slug?: string; id?: string };
        include?: { provider?: unknown; category?: unknown };
      }) {
        const row = apiCatalogEntries.find((e) =>
          args.where.slug ? e.slug === args.where.slug : e.id === args.where.id
        );
        if (!row) return null;
        const prov = apiProviders.find((p) => p.id === row.providerId);
        const cat = apiCategories.find((c) => c.id === row.categoryId);
        return {
          ...row,
          ...(args.include?.provider
            ? {
                provider: {
                  id: prov?.id ?? "",
                  name: prov?.name ?? "",
                  slug: prov?.slug ?? "",
                  websiteUrl: prov?.websiteUrl ?? null,
                },
              }
            : {}),
          ...(args.include?.category
            ? {
                category: {
                  id: cat?.id ?? "",
                  name: cat?.name ?? "",
                  slug: cat?.slug ?? "",
                  icon: cat?.icon ?? "layers",
                },
              }
            : {}),
        };
      },
    },
  };

  return db as unknown as PrismaClient & { _store: typeof db._store };
}
