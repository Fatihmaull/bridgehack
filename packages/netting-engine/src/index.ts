/**
 * NetCircle — deterministic multilateral netting engine (MVP core).
 *
 * Design decisions locked for the hackathon build:
 * - Amounts are `bigint` minor units (USDC minor units, 7 decimals: 1 USDC = 10,000,000). No floats,
 *   so positions always sum to exactly zero.
 * - Only dual-approved, undisputed invoices in the same currency + due-date
 *   bucket enter a cycle. Everything else is reported as excluded, with a
 *   reason, so the UI/audit trail can show *why* an invoice was left out.
 * - Output ordering is fully deterministic (sorted by participant id), so the
 *   canonical payload below hashes identically on every machine. Hash that
 *   payload (SHA-256) and commit the hash on-chain via
 *   `commit_netting_result`.
 */

export type InvoiceStatus = "proposed" | "active" | "disputed" | "settled" | "cancelled";

export interface Invoice {
  id: string;
  payer: string; // participant id / Stellar address
  payee: string;
  /** Minor units, must be > 0. */
  amount: bigint;
  currency: string; // MVP: "USDC"
  dueBucket: string; // e.g. "2026-12-W4"
  payerApproved: boolean;
  payeeApproved: boolean;
  status: InvoiceStatus;
}

export interface CycleRequest {
  currency: string;
  dueBucket: string;
}

export type ExclusionReason =
  | "not_dual_approved"
  | "disputed"
  | "wrong_currency"
  | "wrong_due_bucket"
  | "already_settled"
  | "cancelled";

export interface ExcludedInvoice {
  id: string;
  reason: ExclusionReason;
}

export interface ParticipantPosition {
  participant: string;
  totalPayable: bigint;
  totalReceivable: bigint;
  /** receivable - payable. Negative => deposits residual. Positive => receives. */
  net: bigint;
}

export interface NettingResult {
  currency: string;
  dueBucket: string;
  includedInvoiceIds: string[];
  excluded: ExcludedInvoice[];
  positions: ParticipantPosition[];
  /** Sum of included invoice amounts. */
  grossObligations: bigint;
  /** Sum of residual deposits (= sum of residual payouts). */
  residualToMove: bigint;
  /**
   * Gross payment-flow reduction in basis points: 8500 = 85% less flow.
   * NOT a cash/liquidity saving claim — sequential bilateral payment can
   * reuse the same cash. Pitch it as fewer transfers, fees and FX spread.
   */
  grossFlowReductionBps: number;
  /** Canonical string to SHA-256 and commit on-chain. */
  canonicalPayload: string;
}

function exclusionReason(inv: Invoice, req: CycleRequest): ExclusionReason | null {
  if (inv.status === "settled") return "already_settled";
  if (inv.status === "cancelled") return "cancelled";
  if (inv.status === "disputed") return "disputed";
  if (!inv.payerApproved || !inv.payeeApproved) return "not_dual_approved";
  if (inv.currency !== req.currency) return "wrong_currency";
  if (inv.dueBucket !== req.dueBucket) return "wrong_due_bucket";
  return null;
}

export function runNetting(invoices: Invoice[], req: CycleRequest): NettingResult {
  const seen = new Set<string>();
  for (const inv of invoices) {
    if (seen.has(inv.id)) throw new Error(`duplicate invoice id: ${inv.id}`);
    seen.add(inv.id);
    if (inv.payer === inv.payee) throw new Error(`invoice ${inv.id}: payer === payee`);
    if (inv.amount <= 0n) throw new Error(`invoice ${inv.id}: amount must be > 0`);
  }

  const included: Invoice[] = [];
  const excluded: ExcludedInvoice[] = [];
  for (const inv of invoices) {
    const reason = exclusionReason(inv, req);
    if (reason) excluded.push({ id: inv.id, reason });
    else included.push(inv);
  }
  excluded.sort((a, b) => a.id.localeCompare(b.id));
  included.sort((a, b) => a.id.localeCompare(b.id));

  const byParticipant = new Map<string, ParticipantPosition>();
  const touch = (participant: string): ParticipantPosition => {
    let p = byParticipant.get(participant);
    if (!p) {
      p = { participant, totalPayable: 0n, totalReceivable: 0n, net: 0n };
      byParticipant.set(participant, p);
    }
    return p;
  };

  let grossObligations = 0n;
  for (const inv of included) {
    grossObligations += inv.amount;
    touch(inv.payer).totalPayable += inv.amount;
    touch(inv.payee).totalReceivable += inv.amount;
  }

  const positions = [...byParticipant.values()].sort((a, b) =>
    a.participant.localeCompare(b.participant),
  );
  let residualToMove = 0n;
  let netSum = 0n;
  for (const p of positions) {
    p.net = p.totalReceivable - p.totalPayable;
    netSum += p.net;
    if (p.net < 0n) residualToMove += -p.net;
  }
  // Invariant: multilateral netting is zero-sum by construction.
  if (netSum !== 0n) throw new Error(`net positions do not sum to zero: ${netSum}`);

  const grossFlowReductionBps =
    grossObligations === 0n
      ? 0
      : Number(((grossObligations - residualToMove) * 10_000n) / grossObligations);

  const canonicalPayload = [
    `netcircle/v1`,
    `currency=${req.currency}`,
    `bucket=${req.dueBucket}`,
    `invoices=${included.map((i) => i.id).join(",")}`,
    ...positions.map((p) => `pos:${p.participant}=${p.net.toString()}`),
    `gross=${grossObligations.toString()}`,
    `residual=${residualToMove.toString()}`,
  ].join("\n");

  return {
    currency: req.currency,
    dueBucket: req.dueBucket,
    includedInvoiceIds: included.map((i) => i.id),
    excluded,
    positions,
    grossObligations,
    residualToMove,
    grossFlowReductionBps,
    canonicalPayload,
  };
}

/** Participants who must deposit residual into escrow, exact amounts. */
export function residualDeposits(result: NettingResult) {
  return result.positions
    .filter((p) => p.net < 0n)
    .map((p) => ({ participant: p.participant, amount: -p.net }));
}

/** Participants who receive residual from escrow, exact amounts. */
export function residualPayouts(result: NettingResult) {
  return result.positions
    .filter((p) => p.net > 0n)
    .map((p) => ({ participant: p.participant, amount: p.net }));
}
