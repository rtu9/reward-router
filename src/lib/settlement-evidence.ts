import { createHash } from "node:crypto";

export interface SettlementEvidenceIdentity {
  network: string;
  settlementId: string;
  externalOrderId: string;
  externalComponentId: string;
  amountPaise: bigint;
  settledAt: Date;
}

export function settlementEvidenceHash(identity: SettlementEvidenceIdentity) {
  const settledAt = identity.settledAt.toISOString();
  return createHash("sha256")
    .update(
      JSON.stringify({
        network: identity.network,
        settlementId: identity.settlementId,
        externalOrderId: identity.externalOrderId,
        externalComponentId: identity.externalComponentId,
        amountPaise: identity.amountPaise.toString(),
        settledAt,
      }),
      "utf8",
    )
    .digest("hex");
}
