"use strict";

// NetCircle demo dashboard. All state is local and simulated: no funds move,
// no wallet is connected, and escrow here is a model of the intended flow.

const PARTICIPANTS = {
  "A-ID": { name: "A · Indonesia SME", country: "Indonesia" },
  "B-CL": { name: "B · Chile SME", country: "Chile" },
  "C-TR": { name: "C · Türkiye SME", country: "Türkiye" },
  "D-PH": { name: "D · Philippines SME", country: "Philippines" },
  "E-VN": { name: "E · Vietnam SME", country: "Vietnam" },
  "F-ID": { name: "F · Indonesia SME", country: "Indonesia" },
  "G-TH": { name: "G · Thailand SME", country: "Thailand" },
  "H-MY": { name: "H · Malaysia SME", country: "Malaysia" },
};

function inv(id, debtor, creditor, amount, patch = {}) {
  return { id, debtor, creditor, amount, debtorApproved: true, creditorApproved: true, disputed: false, ...patch };
}

// Fixtures mirror packages/netting-engine exactly (amounts in whole USDC here;
// engine/contract use 7-decimal minor units).
const PRESETS = {
  perfect: {
    label: "Perfect cycle · 6 SMEs",
    note: "Locked fixture: 6 SMEs, $400,000 gross payment flow nets down to a $60,000 residual settlement flow (85.0% less gross payment flow in this demo). One net debtor (A-ID) deposits; five net creditors receive. INV-007 is disputed and excluded.",
    invoices: [
      inv("INV-001", "A-ID", "B-CL", 100000),
      inv("INV-002", "B-CL", "C-TR", 80000),
      inv("INV-003", "C-TR", "D-PH", 70000),
      inv("INV-004", "D-PH", "E-VN", 60000),
      inv("INV-005", "E-VN", "F-ID", 50000),
      inv("INV-006", "F-ID", "A-ID", 40000),
      inv("INV-007", "C-TR", "A-ID", 25000, { disputed: true }),
    ],
  },
  messy: {
    label: "Messy graph · 8 SMEs",
    note: "Devil's-advocate fixture: 8 SMEs, branching graph, $460,000 gross payment flow nets down to a $110,000 residual settlement flow (76.08% less gross payment flow), with 4 net debtors and 4 net creditors. Four invoices are excluded: disputed, not dual-approved, wrong due bucket, wrong currency.",
    invoices: [
      inv("M-001", "A-ID", "B-CL", 90000),
      inv("M-002", "C-TR", "B-CL", 30000),
      inv("M-003", "B-CL", "D-PH", 75000),
      inv("M-004", "B-CL", "E-VN", 20000),
      inv("M-005", "D-PH", "F-ID", 60000),
      inv("M-006", "E-VN", "F-ID", 45000),
      inv("M-007", "F-ID", "G-TH", 55000),
      inv("M-008", "G-TH", "A-ID", 35000),
      inv("M-009", "H-MY", "A-ID", 50000),
      inv("M-010", "D-PH", "H-MY", 18000, { disputed: true }),
      inv("M-011", "G-TH", "C-TR", 22000, { creditorApproved: false }),
      inv("M-012", "E-VN", "A-ID", 40000, { excludedReason: "wrong due bucket" }),
      inv("M-013", "C-TR", "F-ID", 15000, { excludedReason: "wrong currency" }),
    ],
  },
};

const state = {
  preset: "perfect",
  invoices: [],
  consents: {},
  locked: false,
  lockedSnapshot: null, // { debtors: [{id, amount}], creditors: [{id, amount}], residual }
  deposits: {}, // participantId -> amount deposited
  deadlinePassed: false,
  settled: false,
  cancelled: false,
  audit: [],
};

const $ = (id) => document.getElementById(id);
const fmtUsd = (n) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const fmtUsdc7 = (n) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 7, maximumFractionDigits: 7 });
const participantLabel = (id) => `${PARTICIPANTS[id].name} (${PARTICIPANTS[id].country})`;

function audit(message) {
  state.audit.push({ at: new Date(), message });
}

function isEligible(invoice) {
  return invoice.debtorApproved && invoice.creditorApproved && !invoice.disputed && !invoice.excludedReason;
}

function invoiceStatus(invoice) {
  if (invoice.disputed) return { text: "Disputed — excluded", cls: "status-disputed" };
  if (invoice.excludedReason) return { text: `Excluded — ${invoice.excludedReason}`, cls: "status-disputed" };
  if (invoice.debtorApproved && invoice.creditorApproved)
    return { text: "Eligible", cls: "status-eligible" };
  return { text: "Pending dual approval — excluded", cls: "status-pending" };
}

function compute() {
  const eligible = state.invoices.filter(isEligible);
  const gross = eligible.reduce((sum, i) => sum + i.amount, 0);
  const positions = new Map();
  const ensure = (id) => {
    if (!positions.has(id)) positions.set(id, { id, payable: 0, receivable: 0, net: 0 });
    return positions.get(id);
  };
  for (const invoice of eligible) {
    ensure(invoice.debtor).payable += invoice.amount;
    ensure(invoice.creditor).receivable += invoice.amount;
  }
  for (const p of positions.values()) p.net = p.receivable - p.payable;
  const sorted = [...positions.values()].sort((a, b) => a.net - b.net);
  const debtors = sorted.filter((p) => p.net < 0).map((p) => ({ id: p.id, amount: -p.net }));
  const creditors = sorted.filter((p) => p.net > 0).map((p) => ({ id: p.id, amount: p.net }));
  const residual = creditors.reduce((sum, c) => sum + c.amount, 0);
  return { eligible, gross, positions: sorted, debtors, creditors, residual };
}

function cyclePhase() {
  if (state.cancelled) return "Cancelled — deposits refunded";
  if (state.settled) return "Settled";
  if (state.locked && state.deadlinePassed) return "Locked — deposit deadline passed";
  if (state.locked) return "Locked — awaiting escrow deposits";
  return "Open — registry & consent";
}

function loadPreset(name, { silent = false } = {}) {
  state.preset = name;
  state.invoices = PRESETS[name].invoices.map((i) => ({ ...i }));
  state.consents = {};
  state.locked = false;
  state.lockedSnapshot = null;
  state.deposits = {};
  state.deadlinePassed = false;
  state.settled = false;
  state.cancelled = false;
  if (!silent) audit(`Loaded fixture: ${PRESETS[name].label}. All invoices dual-approved, no disputes.`);
  render();
}

function resetCycle() {
  loadPreset(state.preset, { silent: true });
  audit(`Cycle reset to the ${PRESETS[state.preset].label} fixture.`);
  render();
}

function onRegistryChange(invoice, field) {
  if (state.locked) return;
  invoice[field] = !invoice[field];
  const status = invoiceStatus(invoice);
  audit(
    `${invoice.id} (${participantLabel(invoice.debtor)} → ${participantLabel(invoice.creditor)}, ` +
      `${fmtUsd(invoice.amount)}): ${field} set to ${invoice[field] ? "yes" : "no"} — now ${status.text.toLowerCase()}. ` +
      "Participant consent reset.",
  );
  state.consents = {};
  render();
}

function allConsented(calc) {
  return calc.positions.length > 0 && calc.positions.every((p) => state.consents[p.id]);
}

function lockCycle() {
  const calc = compute();
  if (state.locked || !allConsented(calc) || calc.residual <= 0) return;
  state.locked = true;
  state.lockedSnapshot = {
    debtors: calc.debtors,
    creditors: calc.creditors,
    residual: calc.residual,
    gross: calc.gross,
    eligibleCount: calc.eligible.length,
  };
  audit(
    `Cycle locked with consent from all ${calc.positions.length} participants. ` +
      `${calc.eligible.length} eligible invoices, ${fmtUsd(calc.gross)} gross payment flow, ` +
      `${fmtUsdc7(calc.residual)} USDC residual across ${calc.debtors.length} net debtors.`,
  );
  render();
}

function deposit(participantId) {
  if (!state.locked || state.settled || state.cancelled || state.deadlinePassed) return;
  const due = state.lockedSnapshot.debtors.find((d) => d.id === participantId);
  if (!due || state.deposits[participantId]) return;
  state.deposits[participantId] = due.amount;
  audit(`${participantLabel(participantId)} deposited ${fmtUsdc7(due.amount)} USDC into simulated escrow.`);
  render();
}

function allDeposited() {
  return (
    state.lockedSnapshot !== null &&
    state.lockedSnapshot.debtors.every((d) => state.deposits[d.id] === d.amount)
  );
}

function settle() {
  if (!state.locked || state.settled || state.cancelled || !allDeposited()) return;
  state.settled = true;
  const payouts = state.lockedSnapshot.creditors
    .map((c) => `${participantLabel(c.id)} ${fmtUsdc7(c.amount)} USDC`)
    .join("; ");
  audit(`Escrow fully funded. Settled: paid net creditors — ${payouts}.`);
  render();
}

function advanceDeadline() {
  if (!state.locked || state.settled || state.cancelled || state.deadlinePassed) return;
  if (allDeposited()) return;
  state.deadlinePassed = true;
  const missing = state.lockedSnapshot.debtors
    .filter((d) => !state.deposits[d.id])
    .map((d) => `${participantLabel(d.id)} (${fmtUsdc7(d.amount)} USDC)`)
    .join(", ");
  audit(`Deposit deadline passed. Missing deposits: ${missing}. Settlement is blocked; the cycle must cancel and refund.`);
  render();
}

function cancelAndRefund() {
  if (!state.locked || state.settled || state.cancelled || !state.deadlinePassed) return;
  state.cancelled = true;
  const refunds = Object.entries(state.deposits);
  if (refunds.length === 0) {
    audit("Cycle cancelled after missed deadline. No deposits had been made, so no refunds were due. No creditor was paid.");
  } else {
    const detail = refunds
      .map(([id, amount]) => `${participantLabel(id)} refunded ${fmtUsdc7(amount)} USDC`)
      .join("; ");
    audit(`Cycle cancelled after missed deadline. Deposits refunded in full — ${detail}. No creditor was paid.`);
  }
  render();
}

function runMissedDepositScenario() {
  loadPreset("messy", { silent: true });
  audit("Failure scenario started on the messy fixture (simulated consent, lock, and deposits).");
  const calc = compute();
  for (const p of calc.positions) state.consents[p.id] = true;
  lockCycle();
  // Every debtor deposits except the largest one.
  const [largest, ...rest] = [...state.lockedSnapshot.debtors].sort((a, b) => b.amount - a.amount);
  for (const d of rest) deposit(d.id);
  audit(
    `${participantLabel(largest.id)} never deposits its ${fmtUsdc7(largest.amount)} USDC residual. ` +
      "Use “Advance past deposit deadline”, then “Cancel cycle & refund deposits”.",
  );
  render();
  $("escrow").scrollIntoView({ behavior: "smooth" });
}

// ---------- Rendering ----------

function renderOverview(calc) {
  const reduction = calc.gross > 0 ? ((calc.gross - calc.residual) / calc.gross) * 100 : 0;
  const excluded = state.invoices.length - calc.eligible.length;
  $("overview-stats").innerHTML = `
    <div class="stat"><div class="label">Gross payment flow</div>
      <div class="value">${fmtUsd(calc.gross)}</div>
      <div class="sub">${calc.eligible.length} eligible invoices${excluded ? ` · ${excluded} excluded` : ""}</div></div>
    <div class="stat highlight"><div class="label">Residual settlement flow</div>
      <div class="value">${fmtUsd(calc.residual)}</div>
      <div class="sub">${fmtUsdc7(calc.residual)} USDC actually moves</div></div>
    <div class="stat"><div class="label">Gross payment flow reduction</div>
      <div class="value">${reduction.toFixed(1)}%</div>
      <div class="sub">${fmtUsd(calc.gross - calc.residual)} of gross payment flow offset by netting</div></div>
    <div class="stat"><div class="label">Participants</div>
      <div class="value">${calc.positions.length} SMEs</div>
      <div class="sub">${calc.debtors.length} net debtors · ${calc.creditors.length} net creditors</div></div>`;
  $("overview-note").textContent = PRESETS[state.preset].note;
  $("preset-perfect").className = state.preset === "perfect" ? "btn btn-primary" : "btn";
  $("preset-messy").className = state.preset === "messy" ? "btn btn-primary" : "btn";
}

function toggleButton(invoice, field, label, kind) {
  const pressed = invoice[field];
  return `<button type="button" class="toggle ${kind}" data-invoice="${invoice.id}" data-field="${field}"
    aria-pressed="${pressed}" ${state.locked ? "disabled" : ""}>${label}: ${pressed ? "Yes" : "No"}</button>`;
}

function renderRegistry(calc) {
  $("registry-badge").textContent = state.locked
    ? "Frozen at lock"
    : `${calc.eligible.length} of ${state.invoices.length} invoices eligible`;
  $("registry-badge").className = `badge ${calc.eligible.length === state.invoices.length ? "good" : "warn"}`;
  $("invoice-rows").innerHTML = state.invoices
    .map((invoice) => {
      const status = invoiceStatus(invoice);
      return `<tr class="${isEligible(invoice) ? "" : "excluded"}">
        <td>${invoice.id}</td>
        <td>${participantLabel(invoice.debtor)}</td>
        <td>${participantLabel(invoice.creditor)}</td>
        <td class="num">${fmtUsd(invoice.amount)}</td>
        <td>${toggleButton(invoice, "debtorApproved", "Debtor", "approve")}</td>
        <td>${toggleButton(invoice, "creditorApproved", "Creditor", "approve")}</td>
        <td>${toggleButton(invoice, "disputed", "Disputed", "dispute")}</td>
        <td class="${status.cls}">${status.text}</td>
      </tr>`;
    })
    .join("");
  for (const button of document.querySelectorAll("#invoice-rows .toggle")) {
    button.addEventListener("click", () => {
      const invoice = state.invoices.find((i) => i.id === button.dataset.invoice);
      onRegistryChange(invoice, button.dataset.field);
    });
  }
}

function renderPositions(calc) {
  $("cycle-state-badge").textContent = cyclePhase();
  $("cycle-state-badge").className =
    "badge " + (state.settled ? "good" : state.cancelled || state.deadlinePassed ? "bad" : state.locked ? "warn" : "");
  $("position-rows").innerHTML = calc.positions
    .map((p) => {
      const role = p.net < 0 ? "Net debtor" : p.net > 0 ? "Net creditor" : "Flat";
      const action =
        p.net < 0
          ? `Deposit ${fmtUsdc7(-p.net)}`
          : p.net > 0
            ? `Receive ${fmtUsdc7(p.net)}`
            : "—";
      return `<tr>
        <td>${participantLabel(p.id)}</td>
        <td class="num">${fmtUsd(p.payable)}</td>
        <td class="num">${fmtUsd(p.receivable)}</td>
        <td class="num">${p.net < 0 ? "−" : ""}${fmtUsd(Math.abs(p.net))}</td>
        <td>${role}</td>
        <td class="num">${action}</td>
      </tr>`;
    })
    .join("");

  $("consent-list").innerHTML = calc.positions
    .map((p) => {
      const residualText =
        p.net < 0
          ? `consents to deposit a ${fmtUsdc7(-p.net)} USDC residual`
          : p.net > 0
            ? `consents to receive a ${fmtUsdc7(p.net)} USDC residual`
            : "consents to a flat (zero) residual";
      return `<label class="consent-item">
        <input type="checkbox" data-consent="${p.id}" ${state.consents[p.id] ? "checked" : ""}
          ${state.locked ? "disabled" : ""} />
        <span><strong>${participantLabel(p.id)}</strong> ${residualText}.</span>
      </label>`;
    })
    .join("");
  for (const box of document.querySelectorAll("[data-consent]")) {
    box.addEventListener("change", () => {
      state.consents[box.dataset.consent] = box.checked;
      audit(
        `${participantLabel(box.dataset.consent)} ${box.checked ? "gave" : "withdrew"} consent to netting.`,
      );
      render();
    });
  }

  const consentedCount = calc.positions.filter((p) => state.consents[p.id]).length;
  $("lock-btn").disabled = state.locked || !allConsented(calc) || calc.residual <= 0;
  $("lock-hint").textContent = state.locked
    ? "Cycle is locked; registry and consent are frozen. Reset to run another cycle."
    : `${consentedCount} of ${calc.positions.length} participants have consented. Lock requires consent from every participant.`;
}

function renderEscrow() {
  const badge = $("escrow-badge");
  const body = $("escrow-body");
  if (!state.locked) {
    badge.textContent = "Not locked yet";
    badge.className = "badge";
    body.innerHTML = `<p class="muted">Lock the cycle first. Net debtors then deposit their
      residual (USDC, 7 decimal places) and, once escrow is fully funded, net creditors are paid.</p>`;
  } else {
    const snap = state.lockedSnapshot;
    const depositedTotal = Object.values(state.deposits).reduce((s, n) => s + n, 0);
    const pct = snap.residual > 0 ? Math.round((depositedTotal / snap.residual) * 100) : 0;
    badge.textContent = state.settled
      ? "Settled"
      : state.cancelled
        ? "Cancelled & refunded"
        : `${fmtUsdc7(depositedTotal)} / ${fmtUsdc7(snap.residual)} USDC deposited`;
    badge.className = "badge " + (state.settled ? "good" : state.cancelled ? "bad" : "warn");

    const debtorRows = snap.debtors
      .map((d) => {
        const done = state.deposits[d.id] === d.amount;
        const refunded = state.cancelled && done;
        const action = refunded
          ? `<span class="status-disputed">Refunded</span>`
          : done
            ? `<span class="status-eligible">Deposited</span>`
            : state.cancelled
              ? `<span class="status-disputed">Never deposited</span>`
              : `<button type="button" class="btn btn-small" data-deposit="${d.id}"
                   ${state.deadlinePassed || state.settled ? "disabled" : ""}>Deposit</button>`;
        return `<div class="escrow-row"><span>${participantLabel(d.id)}</span>
          <span>${fmtUsdc7(d.amount)} USDC</span><span>${action}</span></div>`;
      })
      .join("");
    const creditorRows = snap.creditors
      .map((c) => {
        const status = state.settled
          ? `<span class="status-eligible">Paid</span>`
          : state.cancelled
            ? `<span class="status-disputed">Not paid — cycle cancelled</span>`
            : `<span class="muted">Awaiting full escrow</span>`;
        return `<div class="escrow-row"><span>${participantLabel(c.id)}</span>
          <span>${fmtUsdc7(c.amount)} USDC</span><span>${status}</span></div>`;
      })
      .join("");

    body.innerHTML = `
      <div class="progress" aria-hidden="true"><div style="width:${pct}%"></div></div>
      <p class="muted small">Escrow funding: ${pct}% of the ${fmtUsdc7(snap.residual)} USDC residual.
      ${state.deadlinePassed && !state.cancelled ? "<strong>Deposit deadline has passed with escrow incomplete — settlement is blocked.</strong>" : ""}</p>
      <div class="escrow-grid">
        <div class="escrow-box"><h4>Net debtors deposit</h4>${debtorRows}</div>
        <div class="escrow-box"><h4>Net creditors receive</h4>${creditorRows}</div>
      </div>`;
    for (const button of body.querySelectorAll("[data-deposit]")) {
      button.addEventListener("click", () => deposit(button.dataset.deposit));
    }
  }

  $("settle-btn").disabled = !state.locked || state.settled || state.cancelled || !allDeposited();
  $("deadline-btn").disabled =
    !state.locked || state.settled || state.cancelled || state.deadlinePassed || allDeposited();
  $("cancel-btn").disabled = !state.locked || state.settled || state.cancelled || !state.deadlinePassed;
}

function renderAudit() {
  $("audit-list").innerHTML = state.audit
    .map(
      (entry) =>
        `<li><span class="when">${entry.at.toLocaleTimeString("en-GB")}</span>${entry.message}</li>`,
    )
    .join("");
}

function render() {
  const calc = compute();
  renderOverview(calc);
  renderRegistry(calc);
  renderPositions(calc);
  renderEscrow();
  renderAudit();
}

// ---------- Fystack status ----------

async function loadFystackStatus() {
  const pill = $("fystack-pill");
  const body = $("fystack-body");
  try {
    const response = await fetch("/api/fystack/status");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const status = await response.json();
    pill.textContent = `Fystack: ${status.status.replaceAll("_", " ")}`;
    pill.className = "fystack-pill " + (status.configured ? "warn" : "warn");
    body.innerHTML = `
      <dl class="kv">
        <dt>Status</dt><dd><code>${status.status}</code></dd>
        <dt>Configured</dt><dd>${status.configured ? "Yes" : "No"}</dd>
        <dt>Environment</dt><dd>${status.environment ?? "not set"}</dd>
        <dt>Missing variables</dt><dd>${status.missing.length ? status.missing.map((m) => `<code>${m}</code>`).join(" ") : "none"}</dd>
        <dt>Capabilities</dt><dd>treasury: ${status.capabilities.treasury} · policy check: ${status.capabilities.policyCheck} · batch payout: ${status.capabilities.batchPayout}</dd>
      </dl>
      <p>${status.message}</p>
      <p class="small">Batch payouts will carry an idempotency key per batch so retries cannot
      pay twice, and amounts are decimal strings with at most 7 decimal places, matching USDC on Stellar.</p>`;
  } catch {
    pill.textContent = "Fystack: status unreachable";
    pill.className = "fystack-pill warn";
    body.innerHTML = `<p>The status endpoint could not be reached (for example when this page is
      opened as a local file). Start the server with <code>npm start</code> and reload.
      No Fystack call is attempted from the browser.</p>`;
  }
}

// ---------- Wire up ----------

$("preset-perfect").addEventListener("click", () => loadPreset("perfect"));
$("preset-messy").addEventListener("click", () => loadPreset("messy"));
$("lock-btn").addEventListener("click", lockCycle);
$("reset-btn").addEventListener("click", resetCycle);
$("settle-btn").addEventListener("click", settle);
$("deadline-btn").addEventListener("click", advanceDeadline);
$("cancel-btn").addEventListener("click", cancelAndRefund);
$("scenario-btn").addEventListener("click", runMissedDepositScenario);

audit("NetCircle demo started. Escrow and payouts are simulated; no funds move.");
loadPreset("perfect", { silent: true });
audit("Loaded locked perfect-cycle fixture: 6 SMEs, one disputed invoice excluded.");
render();
loadFystackStatus();
