import crypto from "node:crypto";

import { env } from "../../config/env";
import { ApiError } from "../../utils/ApiError";

const KEY_DERIVATION_CONTEXT = "master-api:provider-credential-aes256gcm-v1";
const CONTROL_OR_NEWLINE_RE = /[\r\n\0]/;

function deriveEncryptionKey(masterSecret?: string): Buffer {
  const material =
    masterSecret ??
    env.PROVIDER_CREDENTIAL_ENCRYPTION_KEY?.trim() ??
    env.API_KEY_HMAC_SECRET;
  return crypto
    .createHmac("sha256", KEY_DERIVATION_CONTEXT)
    .update(material)
    .digest();
}

export interface EncryptedCredentialPayload {
  encryptedSecret: string;
  iv: string;
  authTag: string;
  maskedHint: string;
}

export function validateProviderSecretFormat(rawSecret: string): string {
  const trimmed = rawSecret.trim();
  if (trimmed.length < 4 || trimmed.length > 2048) {
    throw new ApiError(
      400,
      "INVALID_CREDENTIAL_FORMAT",
      "Provider credential must be between 4 and 2048 characters"
    );
  }
  if (CONTROL_OR_NEWLINE_RE.test(trimmed)) {
    throw new ApiError(
      400,
      "INVALID_CREDENTIAL_FORMAT",
      "Provider credential contains prohibited control or newline characters"
    );
  }
  return trimmed;
}

export function buildMaskedCredentialHint(secret: string): string {
  if (secret.length <= 8) {
    return "••••••••";
  }
  return `${secret.slice(0, 4)}••••${secret.slice(-4)}`;
}

export function encryptProviderSecret(
  rawSecret: string,
  masterSecret?: string
): EncryptedCredentialPayload {
  const clean = validateProviderSecretFormat(rawSecret);
  const key = deriveEncryptionKey(masterSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(clean, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    encryptedSecret: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    maskedHint: buildMaskedCredentialHint(clean),
  };
}

export function decryptProviderSecret(
  payload: { encryptedSecret: string; iv: string; authTag: string },
  masterSecret?: string
): string {
  const key = deriveEncryptionKey(masterSecret);
  const iv = Buffer.from(payload.iv, "base64");
  const authTag = Buffer.from(payload.authTag, "base64");
  const ciphertext = Buffer.from(payload.encryptedSecret, "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
