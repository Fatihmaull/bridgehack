import type { Invoice } from "./index.ts";

/** Amounts are USDC minor units: 1 USDC = 10,000,000 minor units (7 decimals), matching Stellar USDC SAC. */
const usd = (dollars: number) => BigInt(dollars) * 10_000_000n;

const base = {
  currency: "USDC",
  dueBucket: "2026-12-W4",
  payerApproved: true,
  payeeApproved: true,
  status: "active" as const,
};

/**
 * Locked demo: 6 SMEs, $400k gross circular obligations -> $60k residual.
 * A (ID) -> B (CL) $100k -> C (TR) $80k -> D (PH) $70k -> E (VN) $60k
 * -> F (ID) $50k -> A $40k. Plus one disputed invoice that must be excluded.
 */
export const DEMO_INVOICES: Invoice[] = [
  { ...base, id: "inv-001", payer: "A-ID", payee: "B-CL", amount: usd(100_000) },
  { ...base, id: "inv-002", payer: "B-CL", payee: "C-TR", amount: usd(80_000) },
  { ...base, id: "inv-003", payer: "C-TR", payee: "D-PH", amount: usd(70_000) },
  { ...base, id: "inv-004", payer: "D-PH", payee: "E-VN", amount: usd(60_000) },
  { ...base, id: "inv-005", payer: "E-VN", payee: "F-ID", amount: usd(50_000) },
  { ...base, id: "inv-006", payer: "F-ID", payee: "A-ID", amount: usd(40_000) },
  // Disputed: shown in demo, automatically excluded from netting.
  { ...base, id: "inv-007", payer: "C-TR", payee: "A-ID", amount: usd(25_000), status: "disputed" },
];

export const DEMO_REQUEST = { currency: "USDC", dueBucket: "2026-12-W4" };
