import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefaultUserState} from './mockDatabase';
import {
  calculateBankTransferFees,
  clearProcessedKeysForTest,
  executeSavingsMove,
  executeSimulatedCredit,
  executeSimulatedCreditWithTx,
  executeSimulatedDebit,
  getAvailableBalance,
  getDailyEarnedAmount,
  lookupMeterCustomer,
  lookupSmartcardCustomer,
} from './simulationEngine';

test('calculateBankTransferFees honors free transfers and calculates fee + VAT when exhausted', () => {
  assert.deepEqual(calculateBankTransferFees(true, 0, 5000), {
    fee: 0,
    vat: 0,
    total: 5000,
  });
  assert.deepEqual(calculateBankTransferFees(false, 3, 500), {
    fee: 0,
    vat: 0,
    total: 500,
  });
  assert.deepEqual(calculateBankTransferFees(false, 0, 1000), {
    fee: 10,
    vat: 0.75,
    total: 1010.75,
  });
});

test('executeSimulatedDebit enforces PIN, balance, idempotency, and updates balance & records', () => {
  clearProcessedKeysForTest();
  const initial = createDefaultUserState();
  const startBal = getAvailableBalance(initial);
  assert.equal(startBal, 10000);

  // Wrong PIN fails
  const wrongPin = executeSimulatedDebit(initial, {
    idempotencyKey: 'k-1',
    pinAttempt: '9999',
    category: 'Transfer',
    title: 'Transfer to ADEOLA',
    amount: 500,
    fee: 0,
    vat: 0,
    recipientName: 'ADEOLA FIKAYO OGUNLEYE',
    recipientAccount: '0123456789',
    recipientBank: 'Access Bank',
  });
  assert.equal(wrongPin.ok, false);
  assert.equal(getAvailableBalance(wrongPin.nextState), 10000);

  // Insufficient balance fails
  const overBalance = executeSimulatedDebit(initial, {
    idempotencyKey: 'k-2',
    pinAttempt: '1234',
    category: 'Transfer',
    title: 'Large Transfer',
    amount: 50000,
    fee: 0,
    vat: 0,
    recipientName: 'ADEOLA FIKAYO OGUNLEYE',
    recipientAccount: '0123456789',
    recipientBank: 'Access Bank',
  });
  assert.equal(overBalance.ok, false);
  assert.match(overBalance.error ?? '', /Insufficient/);

  // Valid transfer succeeds
  const valid = executeSimulatedDebit(initial, {
    idempotencyKey: 'k-3',
    pinAttempt: '1234',
    category: 'Transfer',
    title: 'Transfer to ADEOLA FIKAYO OGUNLEYE',
    amount: 500,
    fee: 0,
    vat: 0,
    recipientName: 'ADEOLA FIKAYO OGUNLEYE',
    recipientAccount: '0123456789',
    recipientBank: 'Access Bank',
    isBankTransfer: true,
  });
  assert.equal(valid.ok, true);
  assert.equal(getAvailableBalance(valid.nextState), 9500);
  assert.equal(valid.nextState.balances.freeBankTransfersLeft, 2);
  assert.equal(valid.nextState.transactions[0].status, 'Successful');

  // Duplicate idempotency key is blocked
  const duplicate = executeSimulatedDebit(valid.nextState, {
    idempotencyKey: 'k-3',
    pinAttempt: '1234',
    category: 'Transfer',
    title: 'Transfer to ADEOLA FIKAYO OGUNLEYE',
    amount: 500,
    fee: 0,
    vat: 0,
    recipientName: 'ADEOLA FIKAYO OGUNLEYE',
    recipientAccount: '0123456789',
    recipientBank: 'Access Bank',
  });
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.error ?? '', /Duplicate/);
});

test('electricity token, credit top-up, and savings moves maintain consistent balances', () => {
  clearProcessedKeysForTest();
  const initial = createDefaultUserState();
  const meter = lookupMeterCustomer('45012345678', 'Ikeja Electric (IKEDC)');
  assert.equal(meter.found, true);

  const tv = lookupSmartcardCustomer('7029182736', 'DStv');
  assert.equal(tv.found, true);

  const elecRes = executeSimulatedDebit(initial, {
    idempotencyKey: 'k-elec-1',
    pinAttempt: '1234',
    category: 'Electricity',
    title: 'IKEDC Prepaid',
    amount: 2000,
    fee: 0,
    vat: 0,
    recipientName: 'ADEOLA FIKAYO OGUNLEYE',
    recipientAccount: '45012345678',
    recipientBank: 'Ikeja Electric (IKEDC)',
  });
  assert.equal(elecRes.ok, true);
  assert.ok(elecRes.transaction?.token);
  assert.equal(getAvailableBalance(elecRes.nextState), 8000);

  const savRes = executeSavingsMove(elecRes.nextState, 'safeBox', 'deposit', 1000);
  assert.equal(savRes.ok, true);
  assert.equal(getAvailableBalance(savRes.nextState), 7000);
  assert.equal(savRes.nextState.balances.safeBox, 1000);

  const credited = executeSimulatedCredit(savRes.nextState, 5000);
  assert.equal(getAvailableBalance(credited), 12000);
});

test('getDailyEarnedAmount computes realistic non-zero earnings when balance exists', () => {
  const user = createDefaultUserState();
  assert.equal(getDailyEarnedAmount(user), 4.11);

  user.balances.owealth = 200;
  assert.equal(getDailyEarnedAmount(user), 0.08);

  user.balances.owealth = 10;
  assert.equal(getDailyEarnedAmount(user), 0.01);

  user.balances.owealth = 0;
  assert.equal(getDailyEarnedAmount(user), 0);
});

test('executeSimulatedCreditWithTx records sender bank, sender name, and generates a receipt transaction', () => {
  const initial = createDefaultUserState();
  const {nextState, transaction} = executeSimulatedCreditWithTx(
    initial,
    5000,
    'Transfer from SAMUEL DAVE',
    'SAMUEL DAVE',
    'Moniepoint Microfinance Bank'
  );

  assert.ok(transaction);
  assert.equal(transaction.direction, 'in');
  assert.equal(transaction.amount, 5000);
  assert.equal(transaction.senderName, 'SAMUEL DAVE');
  assert.equal(transaction.senderBank, 'Moniepoint Microfinance Bank');
  assert.match(transaction.senderAccount, /^\d{10}$/);
  assert.equal(getAvailableBalance(nextState), 15000);
  assert.equal(nextState.notifications[0].title, 'Credit Alert');
  assert.match(nextState.notifications[0].body, /SAMUEL DAVE/);
  assert.match(nextState.notifications[0].body, /Moniepoint Microfinance Bank/);
});

test('consecutive debits, credits, and savings transactions generate unique references and session IDs', () => {
  clearProcessedKeysForTest();
  const initial = createDefaultUserState();

  const debit1 = executeSimulatedDebit(initial, {
    idempotencyKey: 'uniq-debit-1',
    pinAttempt: '1234',
    category: 'Transfer',
    title: 'Transfer 1',
    amount: 200,
    fee: 0,
    vat: 0,
    recipientName: 'ADEOLA FIKAYO OGUNLEYE',
    recipientAccount: '0123456789',
    recipientBank: 'Access Bank',
    cashbackEarned: 5,
  });
  assert.equal(debit1.ok, true);

  const debit2 = executeSimulatedDebit(debit1.nextState, {
    idempotencyKey: 'uniq-debit-2',
    pinAttempt: '1234',
    category: 'Airtime',
    title: 'MTN Airtime',
    amount: 100,
    fee: 0,
    vat: 0,
    recipientName: '08012345678',
    recipientAccount: '08012345678',
    recipientBank: 'MTN',
  });
  assert.equal(debit2.ok, true);

  const credit1 = executeSimulatedCreditWithTx(
    debit2.nextState,
    1000,
    'Transfer from TEST',
    'TEST SENDER',
    'Kuda Bank'
  );
  const credit2 = executeSimulatedCreditWithTx(
    credit1.nextState,
    1500,
    'Transfer from TEST 2',
    'TEST SENDER 2',
    'OPay'
  );
  const savings1 = executeSavingsMove(credit2.nextState, 'safeBox', 'deposit', 250);
  assert.equal(savings1.ok, true);

  const newRefs = savings1.nextState.transactions
    .slice(0, 6)
    .map((tx) => tx.reference);
  const newSessions = savings1.nextState.transactions
    .slice(0, 6)
    .map((tx) => tx.sessionId);

  assert.equal(new Set(newRefs).size, 6);
  assert.equal(new Set(newSessions).size, 6);
  for (const r of newRefs) assert.match(r, /^[1-9]\d{23}$/);
  for (const s of newSessions) assert.match(s, /^[1-9]\d{29}$/);
});


