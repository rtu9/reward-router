import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
export interface EncryptedGiftCardSecret {
  version: 1;
  algorithm: "aes-256-gcm";
  iv: string;
  tag: string;
  ciphertext: string;
}
export function decodeGiftCardEncryptionKey(encoded: string | undefined) {
  if (!encoded) throw new Error("MISSING_GIFT_CARD_ENCRYPTION_KEY");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) throw new Error("INVALID_GIFT_CARD_ENCRYPTION_KEY");
  return key;
}
export function encryptGiftCardSecret(plaintext: string, encodedKey: string): EncryptedGiftCardSecret {
  if (!plaintext) throw new Error("EMPTY_GIFT_CARD_SECRET");
  const key = decodeGiftCardEncryptionKey(encodedKey);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    version: 1,
    algorithm: ALGORITHM,
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
}
export function decryptGiftCardSecret(payload: EncryptedGiftCardSecret, encodedKey: string) {
  if (payload.version !== 1 || payload.algorithm !== ALGORITHM) throw new Error("UNSUPPORTED_GIFT_CARD_CIPHER");
  const key = decodeGiftCardEncryptionKey(encodedKey);
  const iv = Buffer.from(payload.iv, "base64");
  const tag = Buffer.from(payload.tag, "base64");
  const ciphertext = Buffer.from(payload.ciphertext, "base64");
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES || ciphertext.length === 0)
    throw new Error("INVALID_GIFT_CARD_CIPHERTEXT");
  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
