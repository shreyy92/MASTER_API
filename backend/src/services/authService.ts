import type { PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../config/database";
import { env } from "../config/env";
import type { AuthenticatedUser } from "../types/api";
import { ApiError } from "../utils/ApiError";
import {
  generateCsrfToken,
  generateOpaqueToken,
  hashPassword,
  hashPasswordResetToken,
  hashRefreshToken,
  signAccessToken,
  verifyPassword,
} from "../utils/crypto";
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from "../validators/authValidator";

export interface AuthSessionResult {
  user: AuthenticatedUser;
  defaultProject?: {
    id: string;
    name: string;
  };
  tokens: {
    accessToken: string;
    refreshToken: string;
    csrfToken: string;
  };
}

function refreshExpiryDate(): Date {
  return new Date(
    Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
  );
}

function resetExpiryDate(): Date {
  return new Date(
    Date.now() + env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000
  );
}

export function createAuthService(db: PrismaClient = defaultPrisma) {
  async function issueSessionForUser(user: AuthenticatedUser) {
    const accessToken = signAccessToken(user);
    const refreshToken = generateOpaqueToken(48);
    const csrfToken = generateCsrfToken();

    await db.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: refreshExpiryDate(),
      },
    });

    return { accessToken, refreshToken, csrfToken };
  }

  return {
    async register(input: RegisterInput): Promise<AuthSessionResult> {
      const existing = await db.user.findUnique({
        where: { email: input.email },
        select: { id: true },
      });

      if (existing) {
        throw new ApiError(
          409,
          "EMAIL_ALREADY_EXISTS",
          "An account with this email address already exists"
        );
      }

      const passwordHash = await hashPassword(input.password);

      const created = await db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: input.name,
            email: input.email,
            passwordHash,
          },
          select: {
            id: true,
            name: true,
            email: true,
          },
        });

        const defaultProject = await tx.project.create({
          data: {
            name: "Default Project",
            description: "Starter workspace created automatically on registration.",
            ownerId: user.id,
          },
          select: {
            id: true,
            name: true,
          },
        });

        return { user, defaultProject };
      });

      const tokens = await issueSessionForUser(created.user);
      return {
        user: created.user,
        defaultProject: created.defaultProject,
        tokens,
      };
    },

    async login(input: LoginInput): Promise<AuthSessionResult> {
      const userRecord = await db.user.findUnique({
        where: { email: input.email },
        select: {
          id: true,
          name: true,
          email: true,
          passwordHash: true,
        },
      });

      // Generic error message prevents user enumeration
      if (!userRecord) {
        throw new ApiError(
          401,
          "INVALID_CREDENTIALS",
          "Invalid email or password"
        );
      }

      const passwordMatches = await verifyPassword(
        input.password,
        userRecord.passwordHash
      );

      if (!passwordMatches) {
        throw new ApiError(
          401,
          "INVALID_CREDENTIALS",
          "Invalid email or password"
        );
      }

      const user: AuthenticatedUser = {
        id: userRecord.id,
        name: userRecord.name,
        email: userRecord.email,
      };

      const tokens = await issueSessionForUser(user);
      return { user, tokens };
    },

    async refresh(rawRefreshToken: string | undefined): Promise<AuthSessionResult> {
      if (!rawRefreshToken) {
        throw new ApiError(
          401,
          "REFRESH_TOKEN_MISSING",
          "Refresh token is required"
        );
      }

      const tokenHash = hashRefreshToken(rawRefreshToken);
      const existing = await db.refreshToken.findUnique({
        where: { tokenHash },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      if (!existing) {
        throw new ApiError(
          401,
          "INVALID_REFRESH_TOKEN",
          "Session refresh token is invalid"
        );
      }

      // Reuse detection: if an already-revoked token is replayed, revoke all sessions for that user
      if (existing.revokedAt !== null) {
        await db.refreshToken.updateMany({
          where: { userId: existing.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        throw new ApiError(
          401,
          "REFRESH_TOKEN_REUSED",
          "Session refresh token has been revoked"
        );
      }

      if (existing.expiresAt <= new Date()) {
        await db.refreshToken.update({
          where: { id: existing.id },
          data: { revokedAt: new Date() },
        });
        throw new ApiError(
          401,
          "REFRESH_TOKEN_EXPIRED",
          "Session refresh token has expired"
        );
      }

      // Rotate refresh token atomically with concurrent replay/reuse protection
      const newRefreshToken = generateOpaqueToken(48);
      const newAccessToken = signAccessToken(existing.user);
      const newCsrfToken = generateCsrfToken();
      const now = new Date();

      const rotated = await db.$transaction(async (tx) => {
        const claimed = await tx.refreshToken.updateMany({
          where: { id: existing.id, revokedAt: null },
          data: { revokedAt: now },
        });

        if (claimed.count === 0) {
          // Concurrent reuse detected: revoke all active sessions for this user
          await tx.refreshToken.updateMany({
            where: { userId: existing.user.id, revokedAt: null },
            data: { revokedAt: now },
          });
          return false;
        }

        await tx.refreshToken.create({
          data: {
            userId: existing.user.id,
            tokenHash: hashRefreshToken(newRefreshToken),
            expiresAt: refreshExpiryDate(),
          },
        });
        return true;
      });

      if (!rotated) {
        throw new ApiError(
          401,
          "REFRESH_TOKEN_REUSED",
          "Session refresh token has been revoked"
        );
      }

      return {
        user: existing.user,
        tokens: {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
          csrfToken: newCsrfToken,
        },
      };
    },

    async logout(rawRefreshToken: string | undefined): Promise<void> {
      if (!rawRefreshToken) return;
      const tokenHash = hashRefreshToken(rawRefreshToken);
      await db.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },

    async getCurrentUser(userId: string): Promise<AuthenticatedUser> {
      const user = await db.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
        },
      });

      if (!user) {
        throw new ApiError(401, "UNAUTHORIZED", "Authenticated user not found");
      }

      return user;
    },

    async changePassword(
      userId: string,
      input: ChangePasswordInput
    ): Promise<AuthSessionResult> {
      const userRecord = await db.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          passwordHash: true,
        },
      });

      if (!userRecord) {
        throw new ApiError(401, "UNAUTHORIZED", "Authenticated user not found");
      }

      const validCurrent = await verifyPassword(
        input.currentPassword,
        userRecord.passwordHash
      );

      if (!validCurrent) {
        throw new ApiError(
          401,
          "INVALID_CURRENT_PASSWORD",
          "Current password is incorrect"
        );
      }

      const nextHash = await hashPassword(input.newPassword);

      await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: userRecord.id },
          data: { passwordHash: nextHash },
        });
        await tx.refreshToken.updateMany({
          where: { userId: userRecord.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      });

      const user: AuthenticatedUser = {
        id: userRecord.id,
        name: userRecord.name,
        email: userRecord.email,
      };
      const tokens = await issueSessionForUser(user);

      return { user, tokens };
    },

    async forgotPassword(input: ForgotPasswordInput): Promise<{
      accepted: true;
      emailDeliveryConfigured: false;
    }> {
      const user = await db.user.findUnique({
        where: { email: input.email },
        select: { id: true },
      });

      if (user) {
        const rawResetToken = generateOpaqueToken(32);
        const tokenHash = hashPasswordResetToken(rawResetToken);

        await db.$transaction(async (tx) => {
          // Invalidate prior unused reset tokens for this user
          await tx.passwordResetToken.updateMany({
            where: { userId: user.id, usedAt: null },
            data: { usedAt: new Date() },
          });

          await tx.passwordResetToken.create({
            data: {
              userId: user.id,
              tokenHash,
              expiresAt: resetExpiryDate(),
            },
          });
        });
      }

      // Note: Email delivery provider is not configured in Stage 4.
      // Never leak account existence or log raw reset tokens.
      return {
        accepted: true,
        emailDeliveryConfigured: false,
      };
    },

    async resetPassword(input: ResetPasswordInput): Promise<void> {
      const tokenHash = hashPasswordResetToken(input.token);
      const record = await db.passwordResetToken.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          userId: true,
          expiresAt: true,
          usedAt: true,
        },
      });

      if (!record || record.usedAt !== null || record.expiresAt <= new Date()) {
        throw new ApiError(
          400,
          "INVALID_RESET_TOKEN",
          "Password reset token is invalid or has expired"
        );
      }

      const nextHash = await hashPassword(input.newPassword);

      await db.$transaction(async (tx) => {
        await tx.passwordResetToken.update({
          where: { id: record.id },
          data: { usedAt: new Date() },
        });
        await tx.user.update({
          where: { id: record.userId },
          data: { passwordHash: nextHash },
        });
        await tx.refreshToken.updateMany({
          where: { userId: record.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      });
    },
  };
}
