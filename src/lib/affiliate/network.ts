const NETWORK_PATTERN = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;

export function normalizeAffiliateNetwork(value: string) {
  const normalized = value.trim().toLowerCase();
  if (normalized.length < 2 || normalized.length > 80 || !NETWORK_PATTERN.test(normalized)) {
    throw new Error("INVALID_NETWORK");
  }
  return normalized;
}

export function affiliateWebhookSecretName(network: string) {
  const normalized = normalizeAffiliateNetwork(network);
  return `AFFILIATE_WEBHOOK_SECRET_${normalized.replace(/[.-]/g, "_").toUpperCase()}`;
}
