import { PrismaClient } from "@prisma/client";

import { env } from "./env";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export async function pingDatabase(): Promise<{ latencyMs: number }> {
  const start = performance.now();
  await prisma.$queryRaw`SELECT 1`;
  const latencyMs = Math.round((performance.now() - start) * 100) / 100;
  return { latencyMs };
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
