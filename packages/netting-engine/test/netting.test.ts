import { test } from "node:test";
import assert from "node:assert/strict";
import { runNetting, residualDeposits, residualPayouts, type Invoice } from "../src/index.ts";
import { DEMO_INVOICES, DEMO_REQUEST } from "../src/demo-fixture.ts";

const usd = (dollars: number) => BigInt(dollars) * 10_000_000n;

test("demo: $400k gross settles with $60k residual (85% less gross payment flow)", () => {
  const r = runNetting(DEMO_INVOICES, DEMO_REQUEST);
  assert.equal(r.grossObligations, usd(400_000));
  assert.equal(r.residualToMove, usd(60_000));
  assert.equal(r.grossFlowReductionBps, 8500);
  assert.deepEqual(residualDeposits(r), [{ participant: "A-ID", amount: usd(60_000) }]);
  assert.deepEqual(residualPayouts(r), [
    { participant: "B-CL", amount: usd(20_000) },
    { participant: "C-TR", amount: usd(10_000) },
    { participant: "D-PH", amount: usd(10_000) },
    { participant: "E-VN", amount: usd(10_000) },
    { participant: "F-ID", amount: usd(10_000) },
  ]);
  assert.equal(r.positions.reduce((s, p) => s + p.net, 0n), 0n);
});

test("disputed invoice is excluded with reason, does not change positions", () => {
  const r = runNetting(DEMO_INVOICES, DEMO_REQUEST);
  assert.deepEqual(r.excluded, [{ id: "inv-007", reason: "disputed" }]);
  assert.equal(r.includedInvoiceIds.length, 6);
});

test("invoice without dual approval never enters netting", () => {
  const inv: Invoice = {
    id: "x1", payer: "A", payee: "B", amount: usd(10), currency: "USDC",
    dueBucket: "2026-12-W4", payerApproved: true, payeeApproved: false, status: "proposed",
  };
  const r = runNetting([inv], DEMO_REQUEST);
  assert.deepEqual(r.excluded, [{ id: "x1", reason: "not_dual_approved" }]);
  assert.equal(r.grossObligations, 0n);
  assert.equal(r.grossFlowReductionBps, 0);
});

test("wrong currency / due bucket are excluded, not mixed", () => {
  const mk = (id: string, patch: Partial<Invoice>): Invoice => ({
    id, payer: "A", payee: "B", amount: usd(10), currency: "USDC",
    dueBucket: "2026-12-W4", payerApproved: true, payeeApproved: true,
    status: "active", ...patch,
  });
  const r = runNetting(
    [mk("a", { currency: "EURC" }), mk("b", { dueBucket: "2027-01-W1" }), mk("c", {})],
    DEMO_REQUEST,
  );
  assert.deepEqual(r.excluded, [
    { id: "a", reason: "wrong_currency" },
    { id: "b", reason: "wrong_due_bucket" },
  ]);
  assert.deepEqual(r.includedInvoiceIds, ["c"]);
});

test("multiple debtors: deposits exactly cover payouts", () => {
  const mk = (id: string, payer: string, payee: string, amt: number): Invoice => ({
    id, payer, payee, amount: usd(amt), currency: "USDC", dueBucket: "2026-12-W4",
    payerApproved: true, payeeApproved: true, status: "active",
  });
  // A->C 100, B->C 50, C->A 30  =>  A net -70, B net -50, C net +120
  const r = runNetting([mk("1", "A", "C", 100), mk("2", "B", "C", 50), mk("3", "C", "A", 30)], DEMO_REQUEST);
  const dep = residualDeposits(r).reduce((s, d) => s + d.amount, 0n);
  const pay = residualPayouts(r).reduce((s, d) => s + d.amount, 0n);
  assert.equal(dep, usd(120));
  assert.equal(dep, pay);
});

test("zero-net participant neither deposits nor receives", () => {
  const mk = (id: string, payer: string, payee: string): Invoice => ({
    id, payer, payee, amount: usd(10), currency: "USDC", dueBucket: "2026-12-W4",
    payerApproved: true, payeeApproved: true, status: "active",
  });
  const r = runNetting([mk("1", "A", "B"), mk("2", "B", "A")], DEMO_REQUEST);
  assert.equal(r.residualToMove, 0n);
  assert.equal(r.grossFlowReductionBps, 10_000);
  assert.deepEqual(residualDeposits(r), []);
  assert.deepEqual(residualPayouts(r), []);
});

test("invalid input throws: duplicate id, self-invoice, non-positive amount", () => {
  const base: Invoice = {
    id: "1", payer: "A", payee: "B", amount: usd(10), currency: "USDC",
    dueBucket: "2026-12-W4", payerApproved: true, payeeApproved: true, status: "active",
  };
  assert.throws(() => runNetting([base, base], DEMO_REQUEST), /duplicate/);
  assert.throws(() => runNetting([{ ...base, payee: "A" }], DEMO_REQUEST), /payer === payee/);
  assert.throws(() => runNetting([{ ...base, amount: 0n }], DEMO_REQUEST), /amount/);
});

test("canonical payload is deterministic regardless of input order", () => {
  const a = runNetting(DEMO_INVOICES, DEMO_REQUEST);
  const b = runNetting([...DEMO_INVOICES].reverse(), DEMO_REQUEST);
  assert.equal(a.canonicalPayload, b.canonicalPayload);
});
