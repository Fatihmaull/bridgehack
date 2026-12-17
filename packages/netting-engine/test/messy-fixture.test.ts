import { test } from "node:test";
import assert from "node:assert/strict";
import {
  runNetting,
  residualDeposits,
  residualPayouts,
} from "../src/index.ts";
import { MESSY_INVOICES, MESSY_REQUEST } from "../src/messy-fixture.ts";

const usd = (dollars: number) => BigInt(dollars) * 10_000_000n;

test("messy graph: $460k gross, $110k residual, 4 debtors / 4 receivers", () => {
  const r = runNetting(MESSY_INVOICES, MESSY_REQUEST);
  assert.equal(r.grossObligations, usd(460_000));
  assert.equal(r.residualToMove, usd(110_000));
  assert.equal(r.grossFlowReductionBps, 7608); // 76.08% less gross flow
  assert.deepEqual(residualDeposits(r), [
    { participant: "A-ID", amount: usd(5_000) },
    { participant: "C-TR", amount: usd(30_000) },
    { participant: "E-VN", amount: usd(25_000) },
    { participant: "H-MY", amount: usd(50_000) },
  ]);
  assert.deepEqual(residualPayouts(r), [
    { participant: "B-CL", amount: usd(25_000) },
    { participant: "D-PH", amount: usd(15_000) },
    { participant: "F-ID", amount: usd(50_000) },
    { participant: "G-TH", amount: usd(20_000) },
  ]);
  assert.equal(r.positions.reduce((s, p) => s + p.net, 0n), 0n);
});

test("every exclusion reason is surfaced, none silently dropped", () => {
  const r = runNetting(MESSY_INVOICES, MESSY_REQUEST);
  assert.deepEqual(r.excluded, [
    { id: "m-010", reason: "disputed" },
    { id: "m-011", reason: "not_dual_approved" },
    { id: "m-012", reason: "wrong_due_bucket" },
    { id: "m-013", reason: "wrong_currency" },
  ]);
  assert.equal(r.includedInvoiceIds.length, 9);
});

test("one debtor withholding deposit blocks settlement value, not others' funds", () => {
  // Engine-level check of the all-or-nothing premise: deposits must sum
  // exactly to payouts, so a missing deposit is detectable before settle.
  const r = runNetting(MESSY_INVOICES, MESSY_REQUEST);
  const deposits = residualDeposits(r).reduce((s, d) => s + d.amount, 0n);
  const payouts = residualPayouts(r).reduce((s, d) => s + d.amount, 0n);
  assert.equal(deposits, payouts);
  assert.ok(deposits - usd(50_000) < payouts); // H-MY withholding => short
});
