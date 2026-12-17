#![no_std]

//! NetCircle — dual-approved invoice registry + multilateral netting escrow.
//!
//! Amounts are `i128` USDC minor units (7 decimals): 1 USDC = 10_000_000.
//!
//! Sign convention for net positions:
//! - `net > 0`: net creditor (payee) — receives `net` at settlement.
//! - `net < 0`: net debtor (payer) — deposits exactly `-net` into escrow.
//! - `net == 0`: fully offset, no deposit and no payout.
//!
//! Lifecycle:
//! 1. `propose_invoice` (proposer must be the debtor or the creditor).
//! 2. `approve_invoice` by BOTH debtor and creditor (dual approval).
//!    Either party may `dispute_invoice` while the invoice is not locked;
//!    the admin `resolve_dispute`s (uphold = cancelled, reject = restored).
//! 3. Operator (admin) `create_cycle` over dual-approved, undisputed
//!    invoices in one due `bucket`. Invoices are *reserved* (`cycle_id`
//!    set, status stays `Approved`) so they cannot be double-selected,
//!    but they are not locked yet.
//! 4. Every participant must `consent_cycle` before the consent deadline.
//! 5. Operator `commit_netting_result`: the contract recomputes net
//!    positions from the reserved invoices and rejects any supplied
//!    position that does not match exactly. Only now are invoices
//!    `Locked` and the deposit deadline starts.
//! 6. Net debtors `deposit_residual` of exactly their residual.
//! 7. `settle_cycle` pays all net creditors atomically once fully funded.
//!    Alternatively `cancel_cycle` refunds every deposit in full and
//!    returns invoices to `Approved`/unreserved: the operator may cancel
//!    only before any deposit exists; after the relevant deadline anyone
//!    may cancel (so escrow can never be trapped by a missing operator).
//!
//! `exposure_cap` bounds (a) any single invoice amount and (b) the absolute
//! net position of any participant in a cycle. Gross flow is intentionally
//! not capped: reducing gross flow is the point of netting.
//!
//! `selection_hash`, `result_hash`, and invoice `document_hash` are
//! SHA-256 attestations of off-chain canonical payloads. The contract
//! stores them for audit and rejects the zero hash, but it cannot verify
//! a hash preimage it never receives; safety does not depend on them
//! because positions are recomputed on-chain at commit time.

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, token, Address, BytesN, Env, Symbol, Vec,
};

#[cfg(test)]
mod test;

/// Upper bound on invoices per cycle, to bound on-chain recomputation.
pub const MAX_INVOICES_PER_CYCLE: u32 = 64;

const INSTANCE_TTL_THRESHOLD: u32 = 100_000;
const INSTANCE_TTL_EXTEND_TO: u32 = 200_000;
const PERSISTENT_TTL_THRESHOLD: u32 = 100_000;
const PERSISTENT_TTL_EXTEND_TO: u32 = 200_000;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
    InvalidConfig = 4,
    InvalidAmount = 5,
    SelfInvoice = 6,
    NotInvoiceParty = 7,
    InvoiceNotFound = 8,
    CycleNotFound = 9,
    InvalidInvoiceStatus = 10,
    AlreadyApproved = 11,
    BucketMismatch = 12,
    InvoiceLocked = 13,
    ExposureCapExceeded = 14,
    EmptySelection = 15,
    TooFewInvoices = 16,
    SelectionTooLarge = 17,
    DuplicateInvoice = 18,
    TooFewParticipants = 19,
    ConsentMissing = 20,
    AlreadyConsented = 21,
    NotParticipant = 22,
    PositionMismatch = 23,
    InvalidCycleStatus = 24,
    DeadlinePassed = 25,
    CancelNotAllowed = 26,
    ExactDepositRequired = 27,
    AlreadyDeposited = 28,
    NoDepositRequired = 29,
    InsufficientDeposits = 30,
    InsufficientEscrowBalance = 31,
    InvalidHash = 32,
    Overflow = 33,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Config {
    pub admin: Address,
    /// USDC Stellar Asset Contract (SAC) address used for escrow.
    pub token: Address,
    /// Max single-invoice amount and max absolute net position (minor units).
    pub exposure_cap: i128,
    /// Seconds allowed for the consent phase and, separately, for deposits.
    pub deposit_window_secs: u64,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum InvoiceStatus {
    /// Proposed; waiting for one or both approvals.
    Proposed,
    /// Dual-approved and undisputed: eligible for cycle selection.
    Approved,
    /// Disputed by a party: excluded until the admin resolves it.
    Disputed,
    /// Locked into a committed cycle.
    Locked,
    /// Settled through a cycle.
    Settled,
    /// Cancelled (dispute upheld). Terminal.
    Cancelled,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Invoice {
    pub id: u64,
    /// Payer.
    pub debtor: Address,
    /// Payee.
    pub creditor: Address,
    /// USDC minor units (7 decimals), always > 0.
    pub amount: i128,
    /// Due bucket, e.g. `2026W51`. Only same-bucket invoices net together.
    pub bucket: Symbol,
    /// SHA-256 of the off-chain invoice document / canonical payload.
    pub document_hash: BytesN<32>,
    pub status: InvoiceStatus,
    pub debtor_approved: bool,
    pub creditor_approved: bool,
    /// 0 = unreserved. Otherwise the cycle that reserved/locked this invoice.
    pub cycle_id: u64,
    pub disputed_by: Option<Address>,
    pub created_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum CycleStatus {
    /// Created; collecting participant consent. Invoices reserved, not locked.
    Open,
    /// Positions committed and verified; collecting exact residual deposits.
    Committed,
    /// Fully funded (or zero residual); ready to settle.
    Funded,
    Settled,
    Cancelled,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Position {
    pub participant: Address,
    /// Signed net in USDC minor units. See crate docs for the convention.
    pub net: i128,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DepositRecord {
    pub participant: Address,
    pub amount: i128,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Cycle {
    pub id: u64,
    pub bucket: Symbol,
    pub invoice_ids: Vec<u64>,
    pub participants: Vec<Address>,
    /// SHA-256 attestation of the off-chain selection payload.
    pub selection_hash: BytesN<32>,
    /// SHA-256 attestation of the off-chain netting result payload.
    pub result_hash: Option<BytesN<32>>,
    /// Canonical positions in `participants` order; empty until commit.
    pub positions: Vec<Position>,
    pub consents: Vec<Address>,
    pub deposits: Vec<DepositRecord>,
    pub status: CycleStatus,
    pub created_at: u64,
    /// Consent + commit must happen at or before this timestamp.
    pub consent_deadline: u64,
    /// 0 until commit; deposits must happen at or before this timestamp.
    pub deposit_deadline: u64,
    pub total_deposited: i128,
    /// Sum of positive net positions; equals required total deposits.
    pub total_payout: i128,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum DataKey {
    Config,
    NextInvoiceId,
    NextCycleId,
    Invoice(u64),
    Cycle(u64),
}

#[contract]
pub struct NetCircleContract;

#[contractimpl]
impl NetCircleContract {
    /// One-time initialization. `admin` is also the cycle operator and the
    /// dispute resolver. `token` is the USDC SAC used for escrow.
    pub fn initialize(
        env: Env,
        admin: Address,
        token: Address,
        exposure_cap: i128,
        deposit_window_secs: u64,
    ) -> Result<(), Error> {
        admin.require_auth();
        if env.storage().instance().has(&DataKey::Config) {
            return Err(Error::AlreadyInitialized);
        }
        if exposure_cap <= 0 || deposit_window_secs == 0 {
            return Err(Error::InvalidConfig);
        }
        let config = Config {
            admin: admin.clone(),
            token: token.clone(),
            exposure_cap,
            deposit_window_secs,
        };
        env.storage().instance().set(&DataKey::Config, &config);
        env.storage().instance().set(&DataKey::NextInvoiceId, &1u64);
        env.storage().instance().set(&DataKey::NextCycleId, &1u64);
        bump_instance(&env);
        env.events().publish(
            (Symbol::new(&env, "initialized"),),
            (admin, token, exposure_cap, deposit_window_secs),
        );
        Ok(())
    }

    /// Propose an invoice. The proposer must be the debtor or the creditor.
    /// Both parties must still approve explicitly before it is eligible.
    /// Returns the new invoice id.
    pub fn propose_invoice(
        env: Env,
        proposer: Address,
        debtor: Address,
        creditor: Address,
        amount: i128,
        bucket: Symbol,
        document_hash: BytesN<32>,
    ) -> Result<u64, Error> {
        proposer.require_auth();
        let config = load_config(&env)?;
        if debtor == creditor {
            return Err(Error::SelfInvoice);
        }
        if proposer != debtor && proposer != creditor {
            return Err(Error::NotInvoiceParty);
        }
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        if amount > config.exposure_cap {
            return Err(Error::ExposureCapExceeded);
        }
        require_nonzero_hash(&env, &document_hash)?;

        let id = next_id(&env, &DataKey::NextInvoiceId)?;
        let invoice = Invoice {
            id,
            debtor: debtor.clone(),
            creditor: creditor.clone(),
            amount,
            bucket: bucket.clone(),
            document_hash,
            status: InvoiceStatus::Proposed,
            debtor_approved: false,
            creditor_approved: false,
            cycle_id: 0,
            disputed_by: None,
            created_at: env.ledger().timestamp(),
        };
        save_invoice(&env, &invoice);
        env.events().publish(
            (Symbol::new(&env, "invoice_proposed"), id),
            (debtor, creditor, amount, bucket),
        );
        Ok(id)
    }

    /// Approve an invoice as its debtor or creditor. The invoice becomes
    /// `Approved` (eligible) only after both parties have approved.
    pub fn approve_invoice(env: Env, invoice_id: u64, approver: Address) -> Result<(), Error> {
        approver.require_auth();
        load_config(&env)?;
        let mut invoice = load_invoice(&env, invoice_id)?;
        if invoice.status == InvoiceStatus::Approved {
            return Err(Error::AlreadyApproved);
        }
        if invoice.status != InvoiceStatus::Proposed {
            return Err(Error::InvalidInvoiceStatus);
        }
        if approver == invoice.debtor {
            if invoice.debtor_approved {
                return Err(Error::AlreadyApproved);
            }
            invoice.debtor_approved = true;
        } else if approver == invoice.creditor {
            if invoice.creditor_approved {
                return Err(Error::AlreadyApproved);
            }
            invoice.creditor_approved = true;
        } else {
            return Err(Error::NotInvoiceParty);
        }
        if invoice.debtor_approved && invoice.creditor_approved {
            invoice.status = InvoiceStatus::Approved;
        }
        let debtor_approved = invoice.debtor_approved;
        let creditor_approved = invoice.creditor_approved;
        save_invoice(&env, &invoice);
        env.events().publish(
            (Symbol::new(&env, "invoice_approved"), invoice_id),
            (approver, debtor_approved, creditor_approved),
        );
        Ok(())
    }

    /// Dispute an invoice as one of its parties. Allowed while `Proposed`
    /// or `Approved` (including while reserved by an uncommitted cycle,
    /// which then cannot commit until the dispute is resolved). A disputed
    /// invoice is excluded from cycle selection.
    pub fn dispute_invoice(env: Env, invoice_id: u64, disputer: Address) -> Result<(), Error> {
        disputer.require_auth();
        load_config(&env)?;
        let mut invoice = load_invoice(&env, invoice_id)?;
        if disputer != invoice.debtor && disputer != invoice.creditor {
            return Err(Error::NotInvoiceParty);
        }
        if invoice.status != InvoiceStatus::Proposed && invoice.status != InvoiceStatus::Approved {
            return Err(Error::InvalidInvoiceStatus);
        }
        invoice.status = InvoiceStatus::Disputed;
        invoice.disputed_by = Some(disputer.clone());
        save_invoice(&env, &invoice);
        env.events()
            .publish((Symbol::new(&env, "invoice_disputed"), invoice_id), (disputer,));
        Ok(())
    }

    /// Admin resolves a dispute. Upholding cancels the invoice terminally;
    /// rejecting restores it to `Approved` (both approvals present) or
    /// `Proposed` (approvals still missing).
    pub fn resolve_dispute(
        env: Env,
        admin: Address,
        invoice_id: u64,
        uphold_dispute: bool,
    ) -> Result<(), Error> {
        admin.require_auth();
        require_admin(&env, &admin)?;
        let mut invoice = load_invoice(&env, invoice_id)?;
        if invoice.status != InvoiceStatus::Disputed {
            return Err(Error::InvalidInvoiceStatus);
        }
        invoice.disputed_by = None;
        if uphold_dispute {
            invoice.status = InvoiceStatus::Cancelled;
        } else if invoice.debtor_approved && invoice.creditor_approved {
            invoice.status = InvoiceStatus::Approved;
        } else {
            invoice.status = InvoiceStatus::Proposed;
        }
        save_invoice(&env, &invoice);
        env.events().publish(
            (Symbol::new(&env, "dispute_resolved"), invoice_id),
            (uphold_dispute,),
        );
        Ok(())
    }

    /// Operator proposes a netting cycle over dual-approved, undisputed,
    /// unreserved invoices that all share `bucket`. Validates duplicates,
    /// eligibility, and per-participant net exposure against the cap.
    /// Invoices are reserved for this cycle but locked only at commit,
    /// after every participant has consented. Returns the cycle id.
    pub fn create_cycle(
        env: Env,
        operator: Address,
        bucket: Symbol,
        invoice_ids: Vec<u64>,
        selection_hash: BytesN<32>,
    ) -> Result<u64, Error> {
        operator.require_auth();
        let config = require_admin(&env, &operator)?;
        require_nonzero_hash(&env, &selection_hash)?;
        if invoice_ids.is_empty() {
            return Err(Error::EmptySelection);
        }
        if invoice_ids.len() < 2 {
            return Err(Error::TooFewInvoices);
        }
        if invoice_ids.len() > MAX_INVOICES_PER_CYCLE {
            return Err(Error::SelectionTooLarge);
        }
        // Reject duplicate invoice ids.
        for i in 0..invoice_ids.len() {
            for j in (i + 1)..invoice_ids.len() {
                if invoice_ids.get(i).unwrap() == invoice_ids.get(j).unwrap() {
                    return Err(Error::DuplicateInvoice);
                }
            }
        }

        let invoices = load_invoices(&env, &invoice_ids)?;
        let mut participants: Vec<Address> = Vec::new(&env);
        for i in 0..invoices.len() {
            let invoice = invoices.get(i).unwrap();
            if invoice.status != InvoiceStatus::Approved {
                // Covers Proposed (not dual-approved), Disputed (excluded),
                // Locked, Settled, and Cancelled invoices.
                return Err(Error::InvalidInvoiceStatus);
            }
            if invoice.bucket != bucket {
                return Err(Error::BucketMismatch);
            }
            if invoice.cycle_id != 0 {
                return Err(Error::InvoiceLocked);
            }
            if invoice.amount > config.exposure_cap {
                return Err(Error::ExposureCapExceeded);
            }
            if !contains_address(&participants, &invoice.debtor) {
                participants.push_back(invoice.debtor.clone());
            }
            if !contains_address(&participants, &invoice.creditor) {
                participants.push_back(invoice.creditor.clone());
            }
        }
        if participants.len() < 2 {
            return Err(Error::TooFewParticipants);
        }
        // Net-exposure check: no participant's absolute net position in
        // this cycle may exceed the cap.
        let positions = compute_positions(&env, &participants, &invoices)?;
        for i in 0..positions.len() {
            let net = positions.get(i).unwrap().net;
            let magnitude = net.checked_abs().ok_or(Error::Overflow)?;
            if magnitude > config.exposure_cap {
                return Err(Error::ExposureCapExceeded);
            }
        }

        let now = env.ledger().timestamp();
        let consent_deadline = now
            .checked_add(config.deposit_window_secs)
            .ok_or(Error::Overflow)?;
        let id = next_id(&env, &DataKey::NextCycleId)?;
        let cycle = Cycle {
            id,
            bucket: bucket.clone(),
            invoice_ids: invoice_ids.clone(),
            participants,
            selection_hash: selection_hash.clone(),
            result_hash: None,
            positions: Vec::new(&env),
            consents: Vec::new(&env),
            deposits: Vec::new(&env),
            status: CycleStatus::Open,
            created_at: now,
            consent_deadline,
            deposit_deadline: 0,
            total_deposited: 0,
            total_payout: 0,
        };
        save_cycle(&env, &cycle);
        // Reserve (do not lock) the invoices for this cycle.
        for i in 0..invoices.len() {
            let mut invoice = invoices.get(i).unwrap();
            invoice.cycle_id = id;
            save_invoice(&env, &invoice);
        }
        env.events().publish(
            (Symbol::new(&env, "cycle_created"), id),
            (operator, bucket, selection_hash, consent_deadline),
        );
        Ok(id)
    }

    /// A participant consents to an `Open` cycle. Every participant must
    /// consent before the operator can commit (and thereby lock invoices).
    pub fn consent_cycle(env: Env, cycle_id: u64, participant: Address) -> Result<(), Error> {
        participant.require_auth();
        load_config(&env)?;
        let mut cycle = load_cycle(&env, cycle_id)?;
        if cycle.status != CycleStatus::Open {
            return Err(Error::InvalidCycleStatus);
        }
        if env.ledger().timestamp() > cycle.consent_deadline {
            return Err(Error::DeadlinePassed);
        }
        if !contains_address(&cycle.participants, &participant) {
            return Err(Error::NotParticipant);
        }
        if contains_address(&cycle.consents, &participant) {
            return Err(Error::AlreadyConsented);
        }
        cycle.consents.push_back(participant.clone());
        let consent_count = cycle.consents.len();
        let participant_count = cycle.participants.len();
        save_cycle(&env, &cycle);
        env.events().publish(
            (Symbol::new(&env, "cycle_consented"), cycle_id),
            (participant, consent_count, participant_count),
        );
        Ok(())
    }

    /// Operator commits the off-chain netting result. The contract
    /// recomputes net positions from the reserved invoices and requires
    /// the supplied `positions` to match exactly (same participants, no
    /// duplicates, identical nets). Requires consent from every
    /// participant. On success invoices become `Locked` and the deposit
    /// deadline starts.
    pub fn commit_netting_result(
        env: Env,
        operator: Address,
        cycle_id: u64,
        positions: Vec<Position>,
        result_hash: BytesN<32>,
    ) -> Result<(), Error> {
        operator.require_auth();
        let config = require_admin(&env, &operator)?;
        require_nonzero_hash(&env, &result_hash)?;
        let mut cycle = load_cycle(&env, cycle_id)?;
        if cycle.status != CycleStatus::Open {
            return Err(Error::InvalidCycleStatus);
        }
        let now = env.ledger().timestamp();
        if now > cycle.consent_deadline {
            return Err(Error::DeadlinePassed);
        }
        if cycle.consents.len() != cycle.participants.len() {
            return Err(Error::ConsentMissing);
        }
        for i in 0..cycle.participants.len() {
            let participant = cycle.participants.get(i).unwrap();
            if !contains_address(&cycle.consents, &participant) {
                return Err(Error::ConsentMissing);
            }
        }

        // Re-validate the reserved invoices at commit time: a dispute (or
        // an upheld dispute cancelling an invoice) after selection must
        // block the commit rather than settle a contested invoice.
        let invoices = load_invoices(&env, &cycle.invoice_ids)?;
        for i in 0..invoices.len() {
            let invoice = invoices.get(i).unwrap();
            if invoice.status != InvoiceStatus::Approved {
                return Err(Error::InvalidInvoiceStatus);
            }
            if invoice.bucket != cycle.bucket {
                return Err(Error::BucketMismatch);
            }
            if invoice.cycle_id != cycle_id {
                return Err(Error::InvoiceLocked);
            }
        }

        let expected = compute_positions(&env, &cycle.participants, &invoices)?;
        if positions.len() != expected.len() {
            return Err(Error::PositionMismatch);
        }
        for i in 0..positions.len() {
            let supplied = positions.get(i).unwrap();
            // No duplicate participants in the supplied positions.
            for j in (i + 1)..positions.len() {
                if supplied.participant == positions.get(j).unwrap().participant {
                    return Err(Error::PositionMismatch);
                }
            }
            let mut matched = false;
            for k in 0..expected.len() {
                let want = expected.get(k).unwrap();
                if want.participant == supplied.participant {
                    if want.net != supplied.net {
                        return Err(Error::PositionMismatch);
                    }
                    matched = true;
                }
            }
            if !matched {
                return Err(Error::PositionMismatch);
            }
        }

        let mut total_payout: i128 = 0;
        for i in 0..expected.len() {
            let net = expected.get(i).unwrap().net;
            if net > 0 {
                total_payout = total_payout.checked_add(net).ok_or(Error::Overflow)?;
            }
        }
        let deposit_deadline = now
            .checked_add(config.deposit_window_secs)
            .ok_or(Error::Overflow)?;

        // Lock the invoices now that consent + verified positions exist.
        for i in 0..invoices.len() {
            let mut invoice = invoices.get(i).unwrap();
            invoice.status = InvoiceStatus::Locked;
            save_invoice(&env, &invoice);
        }
        cycle.positions = expected;
        cycle.result_hash = Some(result_hash.clone());
        cycle.total_payout = total_payout;
        cycle.deposit_deadline = deposit_deadline;
        cycle.status = if total_payout == 0 {
            CycleStatus::Funded
        } else {
            CycleStatus::Committed
        };
        save_cycle(&env, &cycle);
        env.events().publish(
            (Symbol::new(&env, "netting_committed"), cycle_id),
            (operator, result_hash, total_payout, deposit_deadline),
        );
        Ok(())
    }

    /// A net debtor deposits exactly its residual (`-net`) into escrow
    /// before the deposit deadline. Partial or excess deposits revert.
    pub fn deposit_residual(
        env: Env,
        cycle_id: u64,
        depositor: Address,
        amount: i128,
    ) -> Result<(), Error> {
        depositor.require_auth();
        let config = load_config(&env)?;
        let mut cycle = load_cycle(&env, cycle_id)?;
        if cycle.status != CycleStatus::Committed {
            return Err(Error::InvalidCycleStatus);
        }
        if env.ledger().timestamp() > cycle.deposit_deadline {
            return Err(Error::DeadlinePassed);
        }
        let net = position_of(&cycle, &depositor)?;
        if net >= 0 {
            return Err(Error::NoDepositRequired);
        }
        let required = net.checked_neg().ok_or(Error::Overflow)?;
        for i in 0..cycle.deposits.len() {
            if cycle.deposits.get(i).unwrap().participant == depositor {
                return Err(Error::AlreadyDeposited);
            }
        }
        if amount != required {
            return Err(Error::ExactDepositRequired);
        }

        token::Client::new(&env, &config.token).transfer(
            &depositor,
            &env.current_contract_address(),
            &amount,
        );
        cycle.deposits.push_back(DepositRecord {
            participant: depositor.clone(),
            amount,
        });
        cycle.total_deposited = cycle
            .total_deposited
            .checked_add(amount)
            .ok_or(Error::Overflow)?;
        if cycle.total_deposited == cycle.total_payout {
            cycle.status = CycleStatus::Funded;
        }
        let total_deposited = cycle.total_deposited;
        save_cycle(&env, &cycle);
        env.events().publish(
            (Symbol::new(&env, "residual_deposited"), cycle_id),
            (depositor, amount, total_deposited),
        );
        Ok(())
    }

    /// Settle a fully funded cycle: pay every net creditor from escrow in
    /// one atomic transaction and mark the invoices `Settled`. Callable by
    /// anyone once funded, so settlement cannot be blocked by the operator.
    pub fn settle_cycle(env: Env, caller: Address, cycle_id: u64) -> Result<(), Error> {
        caller.require_auth();
        let config = load_config(&env)?;
        let mut cycle = load_cycle(&env, cycle_id)?;
        if cycle.status == CycleStatus::Committed {
            return Err(Error::InsufficientDeposits);
        }
        if cycle.status != CycleStatus::Funded {
            return Err(Error::InvalidCycleStatus);
        }
        if cycle.total_deposited != cycle.total_payout {
            return Err(Error::InsufficientDeposits);
        }
        let token_client = token::Client::new(&env, &config.token);
        if token_client.balance(&env.current_contract_address()) < cycle.total_payout {
            return Err(Error::InsufficientEscrowBalance);
        }

        cycle.status = CycleStatus::Settled;
        save_cycle(&env, &cycle);
        let invoices = load_invoices(&env, &cycle.invoice_ids)?;
        for i in 0..invoices.len() {
            let mut invoice = invoices.get(i).unwrap();
            invoice.status = InvoiceStatus::Settled;
            save_invoice(&env, &invoice);
        }
        for i in 0..cycle.positions.len() {
            let position = cycle.positions.get(i).unwrap();
            if position.net > 0 {
                token_client.transfer(
                    &env.current_contract_address(),
                    &position.participant,
                    &position.net,
                );
            }
        }
        env.events().publish(
            (Symbol::new(&env, "cycle_settled"), cycle_id),
            (caller, cycle.total_payout),
        );
        Ok(())
    }

    /// Cancel a cycle, refund every deposit in full, and return its
    /// invoices to active (`Approved`, unreserved; disputed/cancelled
    /// invoices keep their status but lose the reservation).
    ///
    /// - The operator may cancel only before any deposit exists.
    /// - After the consent deadline (`Open`) or deposit deadline
    ///   (`Committed`/`Funded`), anyone may cancel, guaranteeing refunds
    ///   even if the operator disappears. A fully funded cycle can still
    ///   settle after its deposit deadline; whichever transaction lands
    ///   first wins.
    pub fn cancel_cycle(env: Env, caller: Address, cycle_id: u64) -> Result<(), Error> {
        caller.require_auth();
        let config = load_config(&env)?;
        let mut cycle = load_cycle(&env, cycle_id)?;
        let deadline = match cycle.status {
            CycleStatus::Open => cycle.consent_deadline,
            CycleStatus::Committed | CycleStatus::Funded => cycle.deposit_deadline,
            CycleStatus::Settled | CycleStatus::Cancelled => {
                return Err(Error::InvalidCycleStatus)
            }
        };
        let operator_pre_deposit = caller == config.admin && cycle.total_deposited == 0;
        let after_deadline = env.ledger().timestamp() > deadline;
        if !operator_pre_deposit && !after_deadline {
            return Err(Error::CancelNotAllowed);
        }

        let mut refund_total: i128 = 0;
        for i in 0..cycle.deposits.len() {
            refund_total = refund_total
                .checked_add(cycle.deposits.get(i).unwrap().amount)
                .ok_or(Error::Overflow)?;
        }

        cycle.status = CycleStatus::Cancelled;
        save_cycle(&env, &cycle);
        let invoices = load_invoices(&env, &cycle.invoice_ids)?;
        for i in 0..invoices.len() {
            let mut invoice = invoices.get(i).unwrap();
            if invoice.cycle_id == cycle_id && invoice.status != InvoiceStatus::Settled {
                invoice.cycle_id = 0;
                if invoice.status == InvoiceStatus::Locked {
                    invoice.status = InvoiceStatus::Approved;
                }
                save_invoice(&env, &invoice);
            }
        }
        if refund_total > 0 {
            let token_client = token::Client::new(&env, &config.token);
            for i in 0..cycle.deposits.len() {
                let deposit = cycle.deposits.get(i).unwrap();
                token_client.transfer(
                    &env.current_contract_address(),
                    &deposit.participant,
                    &deposit.amount,
                );
            }
        }
        env.events().publish(
            (Symbol::new(&env, "cycle_cancelled"), cycle_id),
            (caller, refund_total),
        );
        Ok(())
    }

    // ---- Getters ----

    pub fn get_config(env: Env) -> Result<Config, Error> {
        load_config(&env)
    }

    pub fn get_invoice(env: Env, invoice_id: u64) -> Result<Invoice, Error> {
        load_config(&env)?;
        load_invoice(&env, invoice_id)
    }

    pub fn get_cycle(env: Env, cycle_id: u64) -> Result<Cycle, Error> {
        load_config(&env)?;
        load_cycle(&env, cycle_id)
    }

    pub fn get_invoice_count(env: Env) -> Result<u64, Error> {
        load_config(&env)?;
        let next: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextInvoiceId)
            .unwrap_or(1);
        Ok(next.saturating_sub(1))
    }

    pub fn get_cycle_count(env: Env) -> Result<u64, Error> {
        load_config(&env)?;
        let next: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextCycleId)
            .unwrap_or(1);
        Ok(next.saturating_sub(1))
    }

    pub fn has_consented(env: Env, cycle_id: u64, participant: Address) -> Result<bool, Error> {
        load_config(&env)?;
        let cycle = load_cycle(&env, cycle_id)?;
        Ok(contains_address(&cycle.consents, &participant))
    }

    /// Committed net position of a participant (see sign convention).
    pub fn get_position(env: Env, cycle_id: u64, participant: Address) -> Result<i128, Error> {
        load_config(&env)?;
        let cycle = load_cycle(&env, cycle_id)?;
        position_of(&cycle, &participant)
    }

    /// Exact residual a participant must deposit; 0 for net creditors and
    /// zero-net participants. Errors before positions are committed.
    pub fn required_deposit(
        env: Env,
        cycle_id: u64,
        participant: Address,
    ) -> Result<i128, Error> {
        load_config(&env)?;
        let cycle = load_cycle(&env, cycle_id)?;
        let net = position_of(&cycle, &participant)?;
        if net < 0 {
            net.checked_neg().ok_or(Error::Overflow)
        } else {
            Ok(0)
        }
    }

    /// Amount already deposited by a participant in a cycle (0 if none).
    pub fn get_deposit(env: Env, cycle_id: u64, participant: Address) -> Result<i128, Error> {
        load_config(&env)?;
        let cycle = load_cycle(&env, cycle_id)?;
        for i in 0..cycle.deposits.len() {
            let deposit = cycle.deposits.get(i).unwrap();
            if deposit.participant == participant {
                return Ok(deposit.amount);
            }
        }
        Ok(0)
    }
}

// ---- Internal helpers (not exported) ----

fn load_config(env: &Env) -> Result<Config, Error> {
    env.storage()
        .instance()
        .get(&DataKey::Config)
        .ok_or(Error::NotInitialized)
}

fn require_admin(env: &Env, caller: &Address) -> Result<Config, Error> {
    let config = load_config(env)?;
    if *caller != config.admin {
        return Err(Error::Unauthorized);
    }
    Ok(config)
}

fn load_invoice(env: &Env, invoice_id: u64) -> Result<Invoice, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Invoice(invoice_id))
        .ok_or(Error::InvoiceNotFound)
}

fn save_invoice(env: &Env, invoice: &Invoice) {
    let key = DataKey::Invoice(invoice.id);
    env.storage().persistent().set(&key, invoice);
    env.storage()
        .persistent()
        .extend_ttl(&key, PERSISTENT_TTL_THRESHOLD, PERSISTENT_TTL_EXTEND_TO);
}

fn load_cycle(env: &Env, cycle_id: u64) -> Result<Cycle, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Cycle(cycle_id))
        .ok_or(Error::CycleNotFound)
}

fn save_cycle(env: &Env, cycle: &Cycle) {
    let key = DataKey::Cycle(cycle.id);
    env.storage().persistent().set(&key, cycle);
    env.storage()
        .persistent()
        .extend_ttl(&key, PERSISTENT_TTL_THRESHOLD, PERSISTENT_TTL_EXTEND_TO);
}

fn load_invoices(env: &Env, invoice_ids: &Vec<u64>) -> Result<Vec<Invoice>, Error> {
    let mut invoices: Vec<Invoice> = Vec::new(env);
    for i in 0..invoice_ids.len() {
        invoices.push_back(load_invoice(env, invoice_ids.get(i).unwrap())?);
    }
    Ok(invoices)
}

fn next_id(env: &Env, key: &DataKey) -> Result<u64, Error> {
    let id: u64 = env.storage().instance().get(key).unwrap_or(1);
    let next = id.checked_add(1).ok_or(Error::Overflow)?;
    env.storage().instance().set(key, &next);
    bump_instance(env);
    Ok(id)
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_EXTEND_TO);
}

fn require_nonzero_hash(env: &Env, hash: &BytesN<32>) -> Result<(), Error> {
    if hash.clone() == BytesN::from_array(env, &[0u8; 32]) {
        return Err(Error::InvalidHash);
    }
    Ok(())
}

fn contains_address(addresses: &Vec<Address>, needle: &Address) -> bool {
    for i in 0..addresses.len() {
        if addresses.get(i).unwrap() == *needle {
            return true;
        }
    }
    false
}

fn position_of(cycle: &Cycle, participant: &Address) -> Result<i128, Error> {
    if cycle.positions.is_empty() {
        return Err(Error::InvalidCycleStatus);
    }
    for i in 0..cycle.positions.len() {
        let position = cycle.positions.get(i).unwrap();
        if position.participant == *participant {
            return Ok(position.net);
        }
    }
    Err(Error::NotParticipant)
}

/// Recompute net positions from invoices, in `participants` order.
/// Creditor gains `amount`, debtor loses `amount`; the sum is always zero.
fn compute_positions(
    env: &Env,
    participants: &Vec<Address>,
    invoices: &Vec<Invoice>,
) -> Result<Vec<Position>, Error> {
    let mut nets: Vec<i128> = Vec::new(env);
    for _ in 0..participants.len() {
        nets.push_back(0);
    }
    for i in 0..invoices.len() {
        let invoice = invoices.get(i).unwrap();
        for j in 0..participants.len() {
            let participant = participants.get(j).unwrap();
            if participant == invoice.creditor {
                let updated = nets
                    .get(j)
                    .unwrap()
                    .checked_add(invoice.amount)
                    .ok_or(Error::Overflow)?;
                nets.set(j, updated);
            }
            if participant == invoice.debtor {
                let updated = nets
                    .get(j)
                    .unwrap()
                    .checked_sub(invoice.amount)
                    .ok_or(Error::Overflow)?;
                nets.set(j, updated);
            }
        }
    }
    let mut positions: Vec<Position> = Vec::new(env);
    for i in 0..participants.len() {
        positions.push_back(Position {
            participant: participants.get(i).unwrap(),
            net: nets.get(i).unwrap(),
        });
    }
    Ok(positions)
}
