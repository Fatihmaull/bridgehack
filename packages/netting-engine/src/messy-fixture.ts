import type { Invoice } from "./index.ts";

/** Amounts are USDC minor units (7 decimals), same convention as the locked demo fixture. */
const usd = (dollars: number) => BigInt(dollars) * 10_000_000n;

const base = {
  currency: "USDC",
  dueBucket: "2026-12-W4",
  payerApproved: true,
  payeeApproved: true,
  status: "active" as const,
};

/**
 * Devil's-advocate fixture: deliberately NOT a perfect circle.
 * 8 SMEs, branching graph (B and F each have two counterparties on a side),
 * 4 net debtors who must deposit, 4 net receivers, and 4 excluded invoices
 * covering every exclusion reason the demo should show.
 *
 * Included (gross $460k):
 *   A-ID -> B-CL 90k    C-TR -> B-CL 30k    B-CL -> D-PH 75k
 *   B-CL -> E-VN 20k    D-PH -> F-ID 60k    E-VN -> F-ID 45k
 *   F-ID -> G-TH 55k    G-TH -> A-ID 35k    H-MY -> A-ID 50k
 * Net: A -5k, C -30k, E -25k, H -50k (deposit $110k total);
 *      B +25k, D +15k, F +50k, G +20k (receive $110k total).
 * Gross payment flow falls $460k -> $110k (76.08% less flow).
 * That is a flow reduction, NOT an 85%-style "liquidity saved" claim:
 * sequential bilateral payment could reuse the same cash. The honest
 * wins are fewer cross-border transfers, less FX spread/fees, and no
 * chain-delay risk while waiting for the previous payer.
 */
export const MESSY_INVOICES: Invoice[] = [
  { ...base, id: "m-001", payer: "A-ID", payee: "B-CL", amount: usd(90_000) },
  { ...base, id: "m-002", payer: "C-TR", payee: "B-CL", amount: usd(30_000) },
  { ...base, id: "m-003", payer: "B-CL", payee: "D-PH", amount: usd(75_000) },
  { ...base, id: "m-004", payer: "B-CL", payee: "E-VN", amount: usd(20_000) },
  { ...base, id: "m-005", payer: "D-PH", payee: "F-ID", amount: usd(60_000) },
  { ...base, id: "m-006", payer: "E-VN", payee: "F-ID", amount: usd(45_000) },
  { ...base, id: "m-007", payer: "F-ID", payee: "G-TH", amount: usd(55_000) },
  { ...base, id: "m-008", payer: "G-TH", payee: "A-ID", amount: usd(35_000) },
  { ...base, id: "m-009", payer: "H-MY", payee: "A-ID", amount: usd(50_000) },
  // Excluded, each with a reason the UI/audit trail must surface:
  { ...base, id: "m-010", payer: "D-PH", payee: "H-MY", amount: usd(18_000), status: "disputed" },
  { ...base, id: "m-011", payer: "G-TH", payee: "C-TR", amount: usd(22_000), payeeApproved: false, status: "proposed" },
  { ...base, id: "m-012", payer: "E-VN", payee: "A-ID", amount: usd(40_000), dueBucket: "2027-01-W2" },
  { ...base, id: "m-013", payer: "C-TR", payee: "F-ID", amount: usd(15_000), currency: "EURC" },
];

export const MESSY_REQUEST = { currency: "USDC", dueBucket: "2026-12-W4" };
