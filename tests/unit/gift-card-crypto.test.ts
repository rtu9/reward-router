import { describe, expect, it } from "vitest";
import { decodeGiftCardEncryptionKey, decryptGiftCardSecret, encryptGiftCardSecret } from "@/lib/gift-card-crypto";

const key = Buffer.alloc(32, 7).toString("base64");
describe("gift-card encryption", () => {
  it("round-trips issuer secrets without storing plaintext", () => {
    const encrypted = encryptGiftCardSecret("CLAIM-CODE-1234", key);
    expect(encrypted.ciphertext).not.toContain("CLAIM-CODE-1234");
    expect(decryptGiftCardSecret(encrypted, key)).toBe("CLAIM-CODE-1234");
  });
  it("uses a fresh nonce for every encryption", () => {
    const first = encryptGiftCardSecret("SAME-CODE", key);
    const second = encryptGiftCardSecret("SAME-CODE", key);
    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });
  it("fails closed for malformed keys and tampered authentication tags", () => {
    expect(() => decodeGiftCardEncryptionKey(Buffer.alloc(16).toString("base64"))).toThrow(
      "INVALID_GIFT_CARD_ENCRYPTION_KEY",
    );
    const encrypted = encryptGiftCardSecret("SECRET", key);
    expect(() => decryptGiftCardSecret({ ...encrypted, tag: Buffer.alloc(16).toString("base64") }, key)).toThrow();
  });
});
