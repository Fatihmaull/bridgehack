use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token, vec, Address, BytesN, Env, Symbol, Vec,
};

const USDC: i128 = 10_000_000; // 7 decimals
const WINDOW_SECS: u64 = 3_600;
const START_TS: u64 = 1_700_000_000;

fn hash(env: &Env, byte: u8) -> BytesN<32> {
    BytesN::from_array(env, &[byte; 32])
}

fn bucket(env: &Env) -> Symbol {
    Symbol::new(env, "2026W51")
}

/// Returns (env, contract_id, admin, token_id) with a large exposure cap.
fn setup() -> (Env, Address, Address, Address) {
    setup_with_cap(1_000_000 * USDC)
}

fn setup_with_cap(exposure_cap: i128) -> (Env, Address, Address, Address) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|li| li.timestamp = START_TS);
    let admin = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract_v2(admin.clone()).address();
    let contract_id = env.register(NetCircleContract, ());
    let client = NetCircleContractClient::new(&env, &contract_id);
    client.initialize(&admin, &token_id, &exposure_cap, &WINDOW_SECS);
    (env, contract_id, admin, token_id)
}

fn mint(env: &Env, token_id: &Address, to: &Address, amount: i128) {
    token::StellarAssetClient::new(env, token_id).mint(to, &amount);
}

fn balance(env: &Env, token_id: &Address, who: &Address) -> i128 {
    token::Client::new(env, token_id).balance(who)
}

/// Propose + dual-approve an invoice; returns its id.
fn approved_invoice(
    env: &Env,
    client: &NetCircleContractClient<'_>,
    debtor: &Address,
    creditor: &Address,
    amount_usdc: i128,
    hash_byte: u8,
) -> u64 {
    approved_invoice_in_bucket(env, client, debtor, creditor, amount_usdc, bucket(env), hash_byte)
}

fn approved_invoice_in_bucket(
    env: &Env,
    client: &NetCircleContractClient<'_>,
    debtor: &Address,
    creditor: &Address,
    amount_usdc: i128,
    invoice_bucket: Symbol,
    hash_byte: u8,
) -> u64 {
    let amount = amount_usdc * USDC;
    let id = client.propose_invoice(
        debtor,
        debtor,
        creditor,
        &amount,
        &invoice_bucket,
        &hash(env, hash_byte),
    );
    client.approve_invoice(&id, debtor);
    client.approve_invoice(&id, creditor);
    assert_eq!(client.get_invoice(&id).status, InvoiceStatus::Approved);
    id
}

fn position(participant: &Address, net_usdc: i128) -> Position {
    Position {
        participant: participant.clone(),
        net: net_usdc * USDC,
    }
}

#[test]
fn happy_path_netting_deposit_and_atomic_settle() {
    let (env, contract_id, admin, token_id) = setup();
    let client = NetCircleContractClient::new(&env, &contract_id);
    let a = Address::generate(&env);
    let b = Address::generate(&env);
    let c = Address::generate(&env);
    mint(&env, &token_id, &a, 100 * USDC);
    mint(&env, &token_id, &b, 5 * USDC);
    mint(&env, &token_id, &c, 5 * USDC);

    // A owes B 100, B owes C 80, C owes A 60.
    // Nets: A -40 (deposits), B +20, C +20. Gross 240 -> residual 40.
    let inv1 = approved_invoice(&env, &client, &a, &b, 100, 1);
    let inv2 = approved_invoice(&env, &client, &b, &c, 80, 2);
    let inv3 = approved_invoice(&env, &client, &c, &a, 60, 3);
    assert_eq!(client.get_invoice_count(), 3);

    let cycle_id = client.create_cycle(
        &admin,
        &bucket(&env),
        &vec![&env, inv1, inv2, inv3],
        &hash(&env, 10),
    );
    // Reserved but not locked before consent + commit.
    assert_eq!(client.get_invoice(&inv1).status, InvoiceStatus::Approved);
    assert_eq!(client.get_invoice(&inv1).cycle_id, cycle_id);

    client.consent_cycle(&cycle_id, &a);
    client.consent_cycle(&cycle_id, &b);
    client.consent_cycle(&cycle_id, &c);
    assert!(client.has_consented(&cycle_id, &a));

    client.commit_netting_result(
        &admin,
        &cycle_id,
        &vec![&env, position(&a, -40), position(&b, 20), position(&c, 20)],
        &hash(&env, 11),
    );
    assert_eq!(client.get_invoice(&inv1).status, InvoiceStatus::Locked);
    assert_eq!(client.get_position(&cycle_id, &a), -40 * USDC);
    assert_eq!(client.required_deposit(&cycle_id, &a), 40 * USDC);
    assert_eq!(client.required_deposit(&cycle_id, &b), 0);
    assert_eq!(client.get_cycle(&cycle_id).total_payout, 40 * USDC);

    // Cannot settle before the residual is deposited.
    assert_eq!(
        client.try_settle_cycle(&admin, &cycle_id),
        Err(Ok(Error::InsufficientDeposits))
    );

    client.deposit_residual(&cycle_id, &a, &(40 * USDC));
    assert_eq!(client.get_deposit(&cycle_id, &a), 40 * USDC);
    assert_eq!(client.get_cycle(&cycle_id).status, CycleStatus::Funded);
    assert_eq!(balance(&env, &token_id, &contract_id), 40 * USDC);

    client.settle_cycle(&admin, &cycle_id);
    assert_eq!(client.get_cycle(&cycle_id).status, CycleStatus::Settled);
    assert_eq!(client.get_invoice(&inv1).status, InvoiceStatus::Settled);
    assert_eq!(client.get_invoice(&inv2).status, InvoiceStatus::Settled);
    assert_eq!(client.get_invoice(&inv3).status, InvoiceStatus::Settled);
    assert_eq!(balance(&env, &token_id, &a), 60 * USDC);
    assert_eq!(balance(&env, &token_id, &b), 25 * USDC);
    assert_eq!(balance(&env, &token_id, &c), 25 * USDC);
    assert_eq!(balance(&env, &token_id, &contract_id), 0);
}

#[test]
fn dispute_excludes_invoice_and_blocks_commit_until_resolved() {
    let (env, contract_id, admin, _token_id) = setup();
    let client = NetCircleContractClient::new(&env, &contract_id);
    let a = Address::generate(&env);
    let b = Address::generate(&env);
    let c = Address::generate(&env);

    let inv1 = approved_invoice(&env, &client, &a, &b, 100, 1);
    let inv2 = approved_invoice(&env, &client, &b, &a, 70, 2);
    let inv3 = approved_invoice(&env, &client, &c, &a, 50, 3);

    // Disputed invoice is excluded: selection including it is rejected.
    client.dispute_invoice(&inv3, &c);
    assert_eq!(client.get_invoice(&inv3).status, InvoiceStatus::Disputed);
    assert_eq!(
        client.try_create_cycle(
            &admin,
            &bucket(&env),
            &vec![&env, inv1, inv2, inv3],
            &hash(&env, 10),
        ),
        Err(Ok(Error::InvalidInvoiceStatus))
    );

    // Cycle without the disputed invoice succeeds.
    let cycle_id = client.create_cycle(
        &admin,
        &bucket(&env),
        &vec![&env, inv1, inv2],
        &hash(&env, 10),
    );
    client.consent_cycle(&cycle_id, &a);
    client.consent_cycle(&cycle_id, &b);

    // Disputing a reserved invoice blocks commit.
    client.dispute_invoice(&inv1, &a);
    assert_eq!(
        client.try_commit_netting_result(
            &admin,
            &cycle_id,
            &vec![&env, position(&a, -30), position(&b, 30)],
            &hash(&env, 11),
        ),
        Err(Ok(Error::InvalidInvoiceStatus))
    );

    // Admin rejects the dispute; invoice is Approved again, commit works.
    client.resolve_dispute(&admin, &inv1, &false);
    assert_eq!(client.get_invoice(&inv1).status, InvoiceStatus::Approved);
    client.commit_netting_result(
        &admin,
        &cycle_id,
        &vec![&env, position(&a, -30), position(&b, 30)],
        &hash(&env, 11),
    );
    assert_eq!(client.get_cycle(&cycle_id).status, CycleStatus::Committed);

    // Upholding a dispute cancels the invoice terminally.
    client.resolve_dispute(&admin, &inv3, &true);
    assert_eq!(client.get_invoice(&inv3).status, InvoiceStatus::Cancelled);
}

#[test]
fn commit_rejects_wrong_positions_and_missing_consent() {
    let (env, contract_id, admin, _token_id) = setup();
    let client = NetCircleContractClient::new(&env, &contract_id);
    let a = Address::generate(&env);
    let b = Address::generate(&env);

    let inv1 = approved_invoice(&env, &client, &a, &b, 100, 1);
    let inv2 = approved_invoice(&env, &client, &b, &a, 70, 2);
    let cycle_id = client.create_cycle(
        &admin,
        &bucket(&env),
        &vec![&env, inv1, inv2],
        &hash(&env, 10),
    );

    // Only one of two participants consents: commit must fail.
    client.consent_cycle(&cycle_id, &a);
    assert_eq!(
        client.try_commit_netting_result(
            &admin,
            &cycle_id,
            &vec![&env, position(&a, -30), position(&b, 30)],
            &hash(&env, 11),
        ),
        Err(Ok(Error::ConsentMissing))
    );
    // Double consent and non-participant consent are rejected.
    assert_eq!(
        client.try_consent_cycle(&cycle_id, &a),
        Err(Ok(Error::AlreadyConsented))
    );
    let outsider = Address::generate(&env);
    assert_eq!(
        client.try_consent_cycle(&cycle_id, &outsider),
        Err(Ok(Error::NotParticipant))
    );

    client.consent_cycle(&cycle_id, &b);
    // Wrong net (off by one USDC) is rejected by on-chain recomputation.
    assert_eq!(
        client.try_commit_netting_result(
            &admin,
            &cycle_id,
            &vec![&env, position(&a, -29), position(&b, 29)],
            &hash(&env, 11),
        ),
        Err(Ok(Error::PositionMismatch))
    );
    // Missing a participant is rejected.
    assert_eq!(
        client.try_commit_netting_result(
            &admin,
            &cycle_id,
            &vec![&env, position(&a, -30)],
            &hash(&env, 11),
        ),
        Err(Ok(Error::PositionMismatch))
    );
    // Correct positions (any order) commit.
    client.commit_netting_result(
        &admin,
        &cycle_id,
        &vec![&env, position(&b, 30), position(&a, -30)],
        &hash(&env, 11),
    );
    assert_eq!(client.get_position(&cycle_id, &a), -30 * USDC);
}

#[test]
fn exact_deposit_only() {
    let (env, contract_id, admin, token_id) = setup();
    let client = NetCircleContractClient::new(&env, &contract_id);
    let a = Address::generate(&env);
    let b = Address::generate(&env);
    let c = Address::generate(&env);
    mint(&env, &token_id, &a, 200 * USDC);
    mint(&env, &token_id, &b, 200 * USDC);

    // A owes C 100, B owes C 50, C owes A 20.
    // Nets: A -80, B -50, C +130.
    let inv1 = approved_invoice(&env, &client, &a, &c, 100, 1);
    let inv2 = approved_invoice(&env, &client, &b, &c, 50, 2);
    let inv3 = approved_invoice(&env, &client, &c, &a, 20, 3);
    let cycle_id = client.create_cycle(
        &admin,
        &bucket(&env),
        &vec![&env, inv1, inv2, inv3],
        &hash(&env, 10),
    );
    client.consent_cycle(&cycle_id, &a);
    client.consent_cycle(&cycle_id, &b);
    client.consent_cycle(&cycle_id, &c);
    client.commit_netting_result(
        &admin,
        &cycle_id,
        &vec![
            &env,
            position(&a, -80),
            position(&b, -50),
            position(&c, 130),
        ],
        &hash(&env, 11),
    );

    // Under- and over-payment revert; net creditor cannot deposit.
    assert_eq!(
        client.try_deposit_residual(&cycle_id, &a, &(79 * USDC)),
        Err(Ok(Error::ExactDepositRequired))
    );
    assert_eq!(
        client.try_deposit_residual(&cycle_id, &a, &(81 * USDC)),
        Err(Ok(Error::ExactDepositRequired))
    );
    assert_eq!(
        client.try_deposit_residual(&cycle_id, &c, &(130 * USDC)),
        Err(Ok(Error::NoDepositRequired))
    );

    client.deposit_residual(&cycle_id, &a, &(80 * USDC));
    assert_eq!(
        client.try_deposit_residual(&cycle_id, &a, &(80 * USDC)),
        Err(Ok(Error::AlreadyDeposited))
    );
    // Still short B's residual: settle reverts.
    assert_eq!(
        client.try_settle_cycle(&admin, &cycle_id),
        Err(Ok(Error::InsufficientDeposits))
    );
    client.deposit_residual(&cycle_id, &b, &(50 * USDC));
    assert_eq!(client.get_cycle(&cycle_id).status, CycleStatus::Funded);
    client.settle_cycle(&c, &cycle_id);
    assert_eq!(balance(&env, &token_id, &c), 130 * USDC);
}

#[test]
fn cancel_after_deadline_refunds_and_reactivates_invoices() {
    let (env, contract_id, admin, token_id) = setup();
    let client = NetCircleContractClient::new(&env, &contract_id);
    let a = Address::generate(&env);
    let b = Address::generate(&env);
    let c = Address::generate(&env);
    mint(&env, &token_id, &a, 200 * USDC);
    mint(&env, &token_id, &b, 200 * USDC);

    // Nets: A -80, B -50, C +130 (as in exact_deposit_only).
    let inv1 = approved_invoice(&env, &client, &a, &c, 100, 1);
    let inv2 = approved_invoice(&env, &client, &b, &c, 50, 2);
    let inv3 = approved_invoice(&env, &client, &c, &a, 20, 3);
    let cycle_id = client.create_cycle(
        &admin,
        &bucket(&env),
        &vec![&env, inv1, inv2, inv3],
        &hash(&env, 10),
    );
    client.consent_cycle(&cycle_id, &a);
    client.consent_cycle(&cycle_id, &b);
    client.consent_cycle(&cycle_id, &c);
    client.commit_netting_result(
        &admin,
        &cycle_id,
        &vec![
            &env,
            position(&a, -80),
            position(&b, -50),
            position(&c, 130),
        ],
        &hash(&env, 11),
    );

    // A deposits; B withholds. Operator cannot cancel once a deposit
    // exists, and nobody can cancel before the deadline.
    client.deposit_residual(&cycle_id, &a, &(80 * USDC));
    assert_eq!(balance(&env, &token_id, &a), 120 * USDC);
    assert_eq!(
        client.try_cancel_cycle(&admin, &cycle_id),
        Err(Ok(Error::CancelNotAllowed))
    );
    assert_eq!(
        client.try_cancel_cycle(&c, &cycle_id),
        Err(Ok(Error::CancelNotAllowed))
    );

    // Past the deposit deadline: late deposits revert, anyone can cancel.
    env.ledger()
        .with_mut(|li| li.timestamp = START_TS + WINDOW_SECS + 1);
    assert_eq!(
        client.try_deposit_residual(&cycle_id, &b, &(50 * USDC)),
        Err(Ok(Error::DeadlinePassed))
    );
    client.cancel_cycle(&c, &cycle_id);

    assert_eq!(client.get_cycle(&cycle_id).status, CycleStatus::Cancelled);
    // Full refund, escrow empty.
    assert_eq!(balance(&env, &token_id, &a), 200 * USDC);
    assert_eq!(balance(&env, &token_id, &contract_id), 0);
    // Invoices are active again and unreserved.
    for inv in [inv1, inv2, inv3] {
        let invoice = client.get_invoice(&inv);
        assert_eq!(invoice.status, InvoiceStatus::Approved);
        assert_eq!(invoice.cycle_id, 0);
    }
    // No double cancel / settle after cancel.
    assert_eq!(
        client.try_cancel_cycle(&c, &cycle_id),
        Err(Ok(Error::InvalidCycleStatus))
    );
    assert_eq!(
        client.try_settle_cycle(&admin, &cycle_id),
        Err(Ok(Error::InvalidCycleStatus))
    );

    // Reactivated invoices can be selected into a fresh cycle.
    let cycle2 = client.create_cycle(
        &admin,
        &bucket(&env),
        &vec![&env, inv1, inv2, inv3],
        &hash(&env, 12),
    );
    assert_eq!(client.get_cycle_count(), 2);
    assert_eq!(client.get_invoice(&inv1).cycle_id, cycle2);
}

#[test]
fn operator_cancel_before_deposit_releases_invoices() {
    let (env, contract_id, admin, _token_id) = setup();
    let client = NetCircleContractClient::new(&env, &contract_id);
    let a = Address::generate(&env);
    let b = Address::generate(&env);
    let inv1 = approved_invoice(&env, &client, &a, &b, 100, 1);
    let inv2 = approved_invoice(&env, &client, &b, &a, 70, 2);
    let cycle_id = client.create_cycle(
        &admin,
        &bucket(&env),
        &vec![&env, inv1, inv2],
        &hash(&env, 10),
    );
    // Non-operator cannot cancel before the deadline.
    assert_eq!(
        client.try_cancel_cycle(&a, &cycle_id),
        Err(Ok(Error::CancelNotAllowed))
    );
    // Operator can cancel while no deposit exists (even pre-commit).
    client.cancel_cycle(&admin, &cycle_id);
    assert_eq!(client.get_cycle(&cycle_id).status, CycleStatus::Cancelled);
    assert_eq!(client.get_invoice(&inv1).status, InvoiceStatus::Approved);
    assert_eq!(client.get_invoice(&inv1).cycle_id, 0);
}

#[test]
fn selection_validation_bucket_duplicate_exposure_and_auth() {
    // Exposure cap 150 USDC: single invoices of 100 pass, a -200 net fails.
    let (env, contract_id, admin, _token_id) = setup_with_cap(150 * USDC);
    let client = NetCircleContractClient::new(&env, &contract_id);
    let a = Address::generate(&env);
    let b = Address::generate(&env);
    let c = Address::generate(&env);

    let inv1 = approved_invoice(&env, &client, &a, &b, 100, 1);
    let inv2 = approved_invoice(&env, &client, &a, &c, 100, 2);
    let other_bucket = Symbol::new(&env, "2026W52");
    let inv3 = approved_invoice_in_bucket(&env, &client, &b, &a, 10, other_bucket, 3);

    // Duplicate selection.
    assert_eq!(
        client.try_create_cycle(&admin, &bucket(&env), &vec![&env, inv1, inv1], &hash(&env, 10)),
        Err(Ok(Error::DuplicateInvoice))
    );
    // Bucket mismatch.
    assert_eq!(
        client.try_create_cycle(&admin, &bucket(&env), &vec![&env, inv1, inv3], &hash(&env, 10)),
        Err(Ok(Error::BucketMismatch))
    );
    // Net exposure: A would be -200, over the 150 cap.
    assert_eq!(
        client.try_create_cycle(&admin, &bucket(&env), &vec![&env, inv1, inv2], &hash(&env, 10)),
        Err(Ok(Error::ExposureCapExceeded))
    );
    // Only the admin/operator may create cycles.
    assert_eq!(
        client.try_create_cycle(&a, &bucket(&env), &vec![&env, inv1, inv2], &hash(&env, 10)),
        Err(Ok(Error::Unauthorized))
    );
    // Single-invoice amount over the cap is rejected at proposal.
    assert_eq!(
        client.try_propose_invoice(
            &a,
            &a,
            &b,
            &(151 * USDC),
            &bucket(&env),
            &hash(&env, 4),
        ),
        Err(Ok(Error::ExposureCapExceeded))
    );
    // Reserved invoices cannot be selected into a second cycle.
    let inv4 = approved_invoice(&env, &client, &b, &a, 90, 5);
    let cycle_id = client.create_cycle(
        &admin,
        &bucket(&env),
        &vec![&env, inv1, inv4],
        &hash(&env, 10),
    );
    assert_eq!(client.get_invoice(&inv1).cycle_id, cycle_id);
    assert_eq!(
        client.try_create_cycle(&admin, &bucket(&env), &vec![&env, inv1, inv4], &hash(&env, 11)),
        Err(Ok(Error::InvoiceLocked))
    );
}

#[test]
fn dual_approval_and_initialization_guards() {
    let (env, contract_id, admin, token_id) = setup();
    let client = NetCircleContractClient::new(&env, &contract_id);
    let a = Address::generate(&env);
    let b = Address::generate(&env);

    // Re-initialization is rejected.
    assert_eq!(
        client.try_initialize(&admin, &token_id, &(1_000 * USDC), &WINDOW_SECS),
        Err(Ok(Error::AlreadyInitialized))
    );
    assert_eq!(client.get_config().admin, admin);
    assert_eq!(client.get_config().token, token_id);

    // One approval is not enough for eligibility.
    let id = client.propose_invoice(&a, &a, &b, &(50 * USDC), &bucket(&env), &hash(&env, 1));
    client.approve_invoice(&id, &a);
    assert_eq!(client.get_invoice(&id).status, InvoiceStatus::Proposed);
    assert_eq!(
        client.try_approve_invoice(&id, &a),
        Err(Ok(Error::AlreadyApproved))
    );
    let outsider = Address::generate(&env);
    assert_eq!(
        client.try_approve_invoice(&id, &outsider),
        Err(Ok(Error::NotInvoiceParty))
    );
    let inv2 = approved_invoice(&env, &client, &b, &a, 40, 2);
    assert_eq!(
        client.try_create_cycle(&admin, &bucket(&env), &vec![&env, id, inv2], &hash(&env, 10)),
        Err(Ok(Error::InvalidInvoiceStatus))
    );
    client.approve_invoice(&id, &b);
    assert_eq!(client.get_invoice(&id).status, InvoiceStatus::Approved);

    // Zero hash and self-invoice are rejected.
    assert_eq!(
        client.try_propose_invoice(&a, &a, &b, &(10 * USDC), &bucket(&env), &hash(&env, 0)),
        Err(Ok(Error::InvalidHash))
    );
    assert_eq!(
        client.try_propose_invoice(&a, &a, &a, &(10 * USDC), &bucket(&env), &hash(&env, 9)),
        Err(Ok(Error::SelfInvoice))
    );

    // Unknown ids.
    assert_eq!(client.try_get_invoice(&999), Err(Ok(Error::InvoiceNotFound)));
    assert_eq!(client.try_get_cycle(&999), Err(Ok(Error::CycleNotFound)));

    // Keep Vec import used even if vec! macro paths change.
    let _empty: Vec<u64> = Vec::new(&env);
}
