import crypto from "node:crypto";
import type { ApiKeyStatus, PrismaClient } from "@prisma/client";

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

  const nextId = (prefix: string) =>
    `${prefix}_${crypto.randomBytes(6).toString("hex")}`;

  const db = {
    _store: {
      users,
      projects,
      refreshTokens,
      passwordResetTokens,
      apiKeys,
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
  };

  return db as unknown as PrismaClient & { _store: typeof db._store };
}
