// Fystack treasury adapter.
//
// Honesty contract:
// - Configuration comes only from environment variables. Secret values are
//   never returned by status/health calls.
// - No Fystack endpoint, base URL, or request shape is invented here. Until
//   the real sandbox API surface is verified against Fystack documentation
//   or a sandbox account, every operational method throws instead of
//   pretending to call Fystack:
//     * not configured            -> FystackNotConfiguredError
//     * configured but unverified -> FystackVerificationRequiredError

import { randomUUID } from "node:crypto";

export const FYSTACK_REQUIRED_ENV = [
  "FYSTACK_API_KEY",
  "FYSTACK_API_SECRET",
  "FYSTACK_ENVIRONMENT",
  "FYSTACK_WORKSPACE_ID",
];

export const FYSTACK_OPTIONAL_ENV = ["FYSTACK_BASE_URL"];

const VALID_ENVIRONMENTS = new Set(["sandbox", "production"]);

export class FystackNotConfiguredError extends Error {
  constructor(missing) {
    super(
      `Fystack is not configured. Missing environment variables: ${missing.join(", ")}.`,
    );
    this.name = "FystackNotConfiguredError";
    this.code = "FYSTACK_NOT_CONFIGURED";
    this.missing = [...missing];
  }
}

export class FystackVerificationRequiredError extends Error {
  constructor(operation) {
    super(
      `Fystack credentials are present, but the ${operation} endpoint has not ` +
        "been verified against Fystack sandbox documentation yet. " +
        "Refusing to call an unverified endpoint.",
    );
    this.name = "FystackVerificationRequiredError";
    this.code = "FYSTACK_ENDPOINT_VERIFICATION_REQUIRED";
    this.operation = operation;
  }
}

/**
 * Generate an idempotency key for a payout batch. Callers must persist the
 * key with their batch record and reuse the same key on retries so a retry
 * can never create a duplicate payout.
 */
export function generateIdempotencyKey(prefix = "netcircle") {
  const safePrefix = String(prefix).replace(/[^a-zA-Z0-9_-]/g, "-");
  return `${safePrefix}-${randomUUID()}`;
}

function readConfig(env) {
  const values = {};
  for (const name of [...FYSTACK_REQUIRED_ENV, ...FYSTACK_OPTIONAL_ENV]) {
    const raw = env?.[name];
    values[name] = typeof raw === "string" && raw.trim() !== "" ? raw.trim() : null;
  }

  const missing = FYSTACK_REQUIRED_ENV.filter((name) => values[name] === null);
  const invalid = [];
  if (
    values.FYSTACK_ENVIRONMENT !== null &&
    !VALID_ENVIRONMENTS.has(values.FYSTACK_ENVIRONMENT)
  ) {
    invalid.push("FYSTACK_ENVIRONMENT");
  }

  return { values, missing, invalid };
}

// USDC on Stellar uses 7 decimal places; amounts cross this boundary as
// decimal strings so no float rounding can creep into a payout.
const USDC_AMOUNT_PATTERN = /^(0|[1-9]\d*)(\.\d{1,7})?$/;

function validateBatchPayoutInput(input) {
  if (input === null || typeof input !== "object") {
    throw new TypeError("createBatchPayout requires an input object.");
  }
  const { idempotencyKey, payouts } = input;
  if (typeof idempotencyKey !== "string" || idempotencyKey.trim() === "") {
    throw new TypeError(
      "createBatchPayout requires a non-empty idempotencyKey string. " +
        "Use generateIdempotencyKey() and reuse the same key on retries.",
    );
  }
  if (!Array.isArray(payouts) || payouts.length === 0) {
    throw new TypeError("createBatchPayout requires a non-empty payouts array.");
  }
  for (const [index, payout] of payouts.entries()) {
    if (payout === null || typeof payout !== "object") {
      throw new TypeError(`payouts[${index}] must be an object.`);
    }
    if (typeof payout.recipient !== "string" || payout.recipient.trim() === "") {
      throw new TypeError(`payouts[${index}].recipient must be a non-empty string.`);
    }
    if (
      typeof payout.amountUsdc !== "string" ||
      !USDC_AMOUNT_PATTERN.test(payout.amountUsdc) ||
      Number(payout.amountUsdc) <= 0
    ) {
      throw new TypeError(
        `payouts[${index}].amountUsdc must be a positive decimal string ` +
          "with at most 7 decimal places (USDC on Stellar).",
      );
    }
  }
}

export function createFystackAdapter(env = process.env) {
  const { values, missing, invalid } = readConfig(env);
  const configured = missing.length === 0 && invalid.length === 0;

  function getStatus() {
    let status;
    let message;
    if (invalid.length > 0) {
      status = "invalid_configuration";
      message =
        "FYSTACK_ENVIRONMENT must be \"sandbox\" or \"production\". " +
        "No Fystack call will be attempted.";
    } else if (!configured) {
      status = "not_configured";
      message =
        "Fystack credentials are not set in this environment. " +
        "Treasury, policy checks, and batch payouts are unavailable; " +
        "the dashboard runs on simulated escrow only.";
    } else {
      status = "configured_unverified";
      message =
        "Fystack credentials are present, but no endpoint has been verified " +
        "against Fystack sandbox documentation yet, so operational calls " +
        "are refused rather than sent to a guessed endpoint.";
    }

    return {
      provider: "Fystack",
      configured,
      status,
      environment: values.FYSTACK_ENVIRONMENT,
      baseUrlConfigured: values.FYSTACK_BASE_URL !== null,
      missing: [...missing],
      invalid: [...invalid],
      capabilities: {
        treasury: configured ? "verification_required" : "unavailable",
        policyCheck: configured ? "verification_required" : "unavailable",
        batchPayout: configured ? "verification_required" : "unavailable",
      },
      message,
    };
  }

  function assertOperational(operation) {
    if (invalid.length > 0 || !configured) {
      throw new FystackNotConfiguredError(
        invalid.length > 0 ? [...missing, ...invalid] : missing,
      );
    }
    throw new FystackVerificationRequiredError(operation);
  }

  return {
    getStatus,
    // Health is the same honest config report; there is no verified
    // Fystack health endpoint to ping yet.
    health: getStatus,

    /** Intended: read treasury balances. Throws until verified. */
    async getTreasury() {
      assertOperational("getTreasury");
    },

    /** Intended: evaluate a payout against treasury policy. Throws until verified. */
    async checkPolicy(_input) {
      assertOperational("checkPolicy");
    },

    /**
     * Intended: submit a batch payout under an idempotency key.
     * Input is validated first (programmer errors surface immediately),
     * then configuration/verification errors are thrown. No request is
     * sent until the endpoint is verified.
     */
    async createBatchPayout(input) {
      validateBatchPayoutInput(input);
      assertOperational("createBatchPayout");
    },
  };
}
