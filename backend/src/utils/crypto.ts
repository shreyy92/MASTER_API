import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";

import { env } from "../config/env";

const BCRYPT_ROUNDS = 12;
export const API_KEY_PREFIX_TAG = "ma_live_";

export interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
  type: "access";
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function signAccessToken(user: {
  id: string;
  email: string;
  name: string;
}): string {
  const payload: AccessTokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    type: "access",
  };
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_TTL as SignOptions["expiresIn"],
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
  if (
    typeof decoded !== "object" ||
    decoded === null ||
    decoded.type !== "access" ||
    typeof decoded.sub !== "string"
  ) {
    throw new Error("Invalid access token payload");
  }
  return decoded as AccessTokenPayload;
}

export function generateOpaqueToken(byteLength = 48): string {
  return crypto.randomBytes(byteLength).toString("base64url");
}

export function hashRefreshToken(rawToken: string): string {
  return crypto
    .createHmac("sha256", env.REFRESH_TOKEN_SECRET)
    .update(rawToken)
    .digest("hex");
}

export function hashPasswordResetToken(rawToken: string): string {
  return crypto
    .createHmac("sha256", env.PASSWORD_RESET_SECRET)
    .update(rawToken)
    .digest("hex");
}

export interface GeneratedApiKeyMaterial {
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
}

/**
 * Generates a MASTER_API key with format `ma_live_<8hex>_<43-char-base64url-secret>`.
 * Only `keyPrefix` and HMAC-SHA-256 `keyHash` are persisted; `rawKey` is returned once.
 */
export function generateMasterApiKey(): GeneratedApiKeyMaterial {
  const keyId = crypto.randomBytes(4).toString("hex");
  const secret = crypto.randomBytes(32).toString("base64url");
  const keyPrefix = `${API_KEY_PREFIX_TAG}${keyId}`;
  const rawKey = `${keyPrefix}_${secret}`;
  const keyHash = hashMasterApiKey(rawKey);
  return { rawKey, keyPrefix, keyHash };
}

export function hashMasterApiKey(rawKey: string): string {
  return crypto
    .createHmac("sha256", env.API_KEY_HMAC_SECRET)
    .update(rawKey)
    .digest("hex");
}

export function extractApiKeyPrefix(rawKey: string): string | null {
  const match = /^(ma_live_[0-9a-f]{8})_[A-Za-z0-9_-]{20,}$/.exec(rawKey.trim());
  return match?.[1] ?? null;
}

export function maskApiKeyPrefix(keyPrefix: string): string {
  return `${keyPrefix}_••••••••••••`;
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}
