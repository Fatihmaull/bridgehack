import assert from "node:assert/strict";
import test from "node:test";

import {
  createFystackAdapter,
  generateIdempotencyKey,
  FystackNotConfiguredError,
  FystackVerificationRequiredError,
} from "../server/fystack-adapter.mjs";

const CONFIGURED_ENV = {
  FYSTACK_API_KEY: "test-key-value",
  FYSTACK_API_SECRET: "test-secret-value",
  FYSTACK_ENVIRONMENT: "sandbox",
  FYSTACK_WORKSPACE_ID: "test-workspace-id",
};

test("not configured: status is honest and names missing variables", () => {
  const adapter = createFystackAdapter({});
  const status = adapter.getStatus();
  assert.equal(status.provider, "Fystack");
  assert.equal(status.configured, false);
  assert.equal(status.status, "not_configured");
  assert.deepEqual(status.missing, [
    "FYSTACK_API_KEY",
    "FYSTACK_API_SECRET",
    "FYSTACK_ENVIRONMENT",
    "FYSTACK_WORKSPACE_ID",
  ]);
  assert.equal(status.capabilities.treasury, "unavailable");
  assert.equal(status.capabilities.batchPayout, "unavailable");
  assert.deepEqual(adapter.health(), status);
});

test("not configured: operational methods throw NotConfigured", async () => {
  const adapter = createFystackAdapter({});
  await assert.rejects(adapter.getTreasury(), (error) => {
    assert.ok(error instanceof FystackNotConfiguredError);
    assert.equal(error.code, "FYSTACK_NOT_CONFIGURED");
    return true;
  });
  await assert.rejects(adapter.checkPolicy({}), FystackNotConfiguredError);
  await assert.rejects(
    adapter.createBatchPayout({
      idempotencyKey: generateIdempotencyKey("cycle-1"),
      payouts: [{ recipient: "GEXAMPLE", amountUsdc: "10000.0000000" }],
    }),
    FystackNotConfiguredError,
  );
});

test("configured but unverified: status says so and methods refuse", async () => {
  const adapter = createFystackAdapter(CONFIGURED_ENV);
  const status = adapter.getStatus();
  assert.equal(status.configured, true);
  assert.equal(status.status, "configured_unverified");
  assert.equal(status.environment, "sandbox");
  assert.deepEqual(status.missing, []);
  assert.equal(status.capabilities.treasury, "verification_required");

  await assert.rejects(adapter.getTreasury(), (error) => {
    assert.ok(error instanceof FystackVerificationRequiredError);
    assert.equal(error.code, "FYSTACK_ENDPOINT_VERIFICATION_REQUIRED");
    return true;
  });
  await assert.rejects(adapter.checkPolicy({}), FystackVerificationRequiredError);
  await assert.rejects(
    adapter.createBatchPayout({
      idempotencyKey: generateIdempotencyKey("cycle-1"),
      payouts: [{ recipient: "GEXAMPLE", amountUsdc: "0.0000001" }],
    }),
    FystackVerificationRequiredError,
  );
});

test("status never leaks secret values", () => {
  const adapter = createFystackAdapter({
    ...CONFIGURED_ENV,
    FYSTACK_BASE_URL: "https://example.invalid",
  });
  const serialized = JSON.stringify(adapter.getStatus());
  assert.ok(!serialized.includes("test-key-value"));
  assert.ok(!serialized.includes("test-secret-value"));
  assert.equal(adapter.getStatus().baseUrlConfigured, true);
});

test("invalid environment is reported, not silently accepted", async () => {
  const adapter = createFystackAdapter({
    ...CONFIGURED_ENV,
    FYSTACK_ENVIRONMENT: "staging-please",
  });
  const status = adapter.getStatus();
  assert.equal(status.configured, false);
  assert.equal(status.status, "invalid_configuration");
  assert.deepEqual(status.invalid, ["FYSTACK_ENVIRONMENT"]);
  await assert.rejects(adapter.getTreasury(), FystackNotConfiguredError);
});

test("blank values count as missing", () => {
  const adapter = createFystackAdapter({
    FYSTACK_API_KEY: "  ",
    FYSTACK_API_SECRET: "",
    FYSTACK_ENVIRONMENT: "sandbox",
  });
  assert.deepEqual(adapter.getStatus().missing, [
    "FYSTACK_API_KEY",
    "FYSTACK_API_SECRET",
    "FYSTACK_WORKSPACE_ID",
  ]);
});

test("createBatchPayout requires an idempotency key", async () => {
  const adapter = createFystackAdapter(CONFIGURED_ENV);
  await assert.rejects(
    adapter.createBatchPayout({
      payouts: [{ recipient: "GEXAMPLE", amountUsdc: "10" }],
    }),
    TypeError,
  );
  await assert.rejects(
    adapter.createBatchPayout({
      idempotencyKey: "   ",
      payouts: [{ recipient: "GEXAMPLE", amountUsdc: "10" }],
    }),
    TypeError,
  );
});

test("createBatchPayout validates payout amounts to 7 decimal places", async () => {
  const adapter = createFystackAdapter(CONFIGURED_ENV);
  const base = { idempotencyKey: generateIdempotencyKey("cycle-2") };
  await assert.rejects(
    adapter.createBatchPayout({ ...base, payouts: [] }),
    TypeError,
  );
  await assert.rejects(
    adapter.createBatchPayout({
      ...base,
      payouts: [{ recipient: "GEXAMPLE", amountUsdc: "1.00000001" }],
    }),
    TypeError,
  );
  await assert.rejects(
    adapter.createBatchPayout({
      ...base,
      payouts: [{ recipient: "GEXAMPLE", amountUsdc: "0" }],
    }),
    TypeError,
  );
  await assert.rejects(
    adapter.createBatchPayout({
      ...base,
      payouts: [{ recipient: "", amountUsdc: "10" }],
    }),
    TypeError,
  );
  // A valid 7-decimal amount passes validation and reaches the
  // verification-required refusal instead of a TypeError.
  await assert.rejects(
    adapter.createBatchPayout({
      ...base,
      payouts: [{ recipient: "GEXAMPLE", amountUsdc: "25000.0000000" }],
    }),
    FystackVerificationRequiredError,
  );
});

test("generateIdempotencyKey produces unique prefixed keys", () => {
  const a = generateIdempotencyKey("cycle-42");
  const b = generateIdempotencyKey("cycle-42");
  assert.notEqual(a, b);
  assert.ok(a.startsWith("cycle-42-"));
  assert.ok(generateIdempotencyKey().startsWith("netcircle-"));
});
