#!/usr/bin/env node
// NetCircle x Fystack sandbox smoke check.
//
// Default mode is READ-ONLY and needs no credentials: it verifies, against
// Fystack's public sandbox endpoints, that Stellar Testnet and its USDC
// asset exist and match the Circle testnet issuer NetCircle already uses.
//
// Authenticated modes need env vars (never hardcode, never commit):
//   FYSTACK_API_KEY, FYSTACK_API_SECRET   (sandbox key; secret shown once)
//   FYSTACK_WORKSPACE_ID                  (for --list-wallets)
//   FYSTACK_WALLET_ID                     (for --deposit-address)
//
//   node fystack-stellar-smoke.mjs                    # public check only
//   node fystack-stellar-smoke.mjs --list-wallets     # signed, read-only
//   node fystack-stellar-smoke.mjs --deposit-address  # signed, read-only
//   node fystack-stellar-smoke.mjs --create-wallet    # WRITES: creates an
//        MPC treasury wallet in the sandbox workspace, adds the Stellar
//        testnet USDC asset, and prints its deposit address.
//        Only run this when Maul has approved creating the wallet.
//
// Signing follows @fystack/sdk 0.2.0 docs/api-key-signing.md (HMAC scheme):
//   canonical = method=<M>&path=<path incl /api/v1, no query>&timestamp=<s>&body=<raw>
//   ACCESS-SIGN = base64(hex(HMAC_SHA256(key=api_secret_string, msg=canonical)))

import { createHmac } from "node:crypto";

const BASE = "https://api.enterprise-sandbox.fystack.io";
const EXPECTED_USDC_ISSUER =
  "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

async function publicGet(path) {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`GET ${path} -> HTTP ${res.status}`);
  const body = await res.json();
  if (body.success !== true || !Array.isArray(body.data)) {
    throw new Error(`GET ${path} -> unexpected envelope: ${JSON.stringify(body).slice(0, 200)}`);
  }
  return body.data;
}

async function signed(method, path, payload) {
  const apiKey = process.env.FYSTACK_API_KEY;
  const apiSecret = process.env.FYSTACK_API_SECRET;
  if (!apiKey || !apiSecret) {
    throw new Error("FYSTACK_API_KEY / FYSTACK_API_SECRET not set in environment");
  }
  const rawBody = payload === undefined ? "" : JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const canonical = `method=${method}&path=/api/v1${path}&timestamp=${timestamp}&body=${rawBody}`;
  const hexDigest = createHmac("sha256", apiSecret).update(canonical).digest("hex");
  const sign = Buffer.from(hexDigest, "utf8").toString("base64");
  const res = await fetch(`${BASE}/api/v1${path}`, {
    method,
    headers: {
      "ACCESS-API-KEY": apiKey,
      "ACCESS-TIMESTAMP": timestamp,
      "ACCESS-SIGN": sign,
      ...(rawBody ? { "Content-Type": "application/json" } : {}),
    },
    ...(rawBody ? { body: rawBody } : {}),
  });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status}: ${text.slice(0, 300)}`);
  return body.data ?? body;
}

async function publicCheck() {
  const networks = await publicGet("/api/v1/networks");
  const stellar = networks.find((n) => n.internal_code === "STELLAR_TESTNET");
  if (!stellar) throw new Error("STELLAR_TESTNET not found in sandbox networks");
  if (stellar.disabled) throw new Error("STELLAR_TESTNET is disabled in sandbox");

  const assets = await publicGet(
    `/api/v1/assets?network_id=${encodeURIComponent(stellar.id)}&limit=1000`,
  );
  const usdc = assets.find((a) => a.symbol === "USDC");
  if (!usdc) throw new Error("USDC asset not found on STELLAR_TESTNET");
  const [issuer, code] = String(usdc.address ?? "").split(":");
  const checks = {
    network: stellar.internal_code,
    network_id: stellar.id,
    usdc_asset_id: usdc.id,
    usdc_decimals: usdc.decimals,
    usdc_address_type: usdc.address_type,
    usdc_issuer: issuer,
    issuer_matches_circle_testnet: issuer === EXPECTED_USDC_ISSUER && code === "USDC",
    usdc_whitelisted: usdc.is_whitelisted,
  };
  console.log(JSON.stringify(checks, null, 2));
  if (usdc.decimals !== 7) throw new Error(`USDC decimals ${usdc.decimals} != 7`);
  if (!checks.issuer_matches_circle_testnet) {
    throw new Error("USDC issuer does not match Circle testnet issuer");
  }
  return { stellar, usdc };
}

const mode = process.argv[2] ?? "--public";
const { usdc } = await publicCheck();

if (mode === "--public") {
  console.log("Public check OK. No authenticated call made.");
} else if (mode === "--list-wallets") {
  const workspaceId = process.env.FYSTACK_WORKSPACE_ID;
  if (!workspaceId) throw new Error("FYSTACK_WORKSPACE_ID not set");
  const wallets = await signed("GET", `/workspaces/${encodeURIComponent(workspaceId)}/wallets`);
  console.log(JSON.stringify(wallets, null, 2));
} else if (mode === "--deposit-address") {
  const walletId = process.env.FYSTACK_WALLET_ID;
  if (!walletId) throw new Error("FYSTACK_WALLET_ID not set");
  const addr = await signed(
    "GET",
    `/wallets/${encodeURIComponent(walletId)}/deposit-address?asset_id=${encodeURIComponent(usdc.id)}`,
  );
  console.log(JSON.stringify(addr, null, 2));
} else if (mode === "--create-wallet") {
  const created = await signed("POST", "/wallets", {
    name: "NetCircle treasury (sandbox)",
    wallet_type: "mpc",
    wallet_purpose: "payment",
  });
  console.log("created:", JSON.stringify(created, null, 2));
  const walletId = created.wallet_id ?? created.id;
  if (!walletId) throw new Error("create wallet response had no wallet_id");
  // MPC creation is async (7-15s per docs); poll creation status.
  for (let i = 0; i < 30; i++) {
    const status = await signed("GET", `/wallets/creation-status/${encodeURIComponent(walletId)}`);
    console.log("creation-status:", JSON.stringify(status));
    if (status.status === "success") break;
    if (status.status === "error") throw new Error("wallet creation failed");
    await new Promise((r) => setTimeout(r, 2000));
  }
  const added = await signed(
    "PUT",
    `/wallets/${encodeURIComponent(walletId)}/asset/${encodeURIComponent(usdc.id)}`,
  );
  console.log("asset added:", JSON.stringify(added, null, 2));
  const addr = await signed(
    "GET",
    `/wallets/${encodeURIComponent(walletId)}/deposit-address?asset_id=${encodeURIComponent(usdc.id)}`,
  );
  console.log("deposit address:", JSON.stringify(addr, null, 2));
} else {
  console.error(`Unknown mode ${mode}. Use --public, --list-wallets, --deposit-address, or --create-wallet.`);
  process.exit(2);
}
