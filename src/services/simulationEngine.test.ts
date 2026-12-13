import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefaultUserState} from './mockDatabase';
import {
  calculateBankTransferFees,
  clearProcessedKeysForTest,
  executeSavingsMove,
  executeSimulatedCredit,
  executeSimulatedDebit,
  getAvailableBalance,
  lookupDemonstrationAccount,
  lookupMeterCustomer,
  lookupSmartcardCustomer,
} from './simulationEngine';

test('lookupDemonstrationAccount returns consistent results and handles invalid accounts', () => {
  const valid = lookupDemonstrationAccount('7017112627', 'MONIE POINT');
  assert.equal(valid.found, true);
  assert.equal(valid.accountName, 'DANIEL EBERECHUKWU UZOCHUKWU');

  const accessValid = lookupDemonstrationAccount('0123456789', 'Access Bank');
  assert.equal(accessValid.found, true);
  assert.equal(accessValid.accountName, 'ADEOLA FIKAYO OGUNLEYE');

  const invalid = lookupDemonstrationAccount('0000000000', 'Access Bank');
  assert.equal(invalid.found, false);
  assert.ok(invalid.error);
});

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
  assert.equal(startBal, 9688.32);

  // Wrong PIN fails
  const wrongPin = executeSimulatedDebit(initial, {
    idempotencyKey: 'k-1',
    pinAttempt: '9999',
    category: 'Transfer',
    title: 'Transfer to DANIEL',
    amount: 500,
    fee: 0,
    vat: 0,
    recipientName: 'DANIEL EBERECHUKWU UZOCHUKWU',
    recipientAccount: '7017112627',
    recipientBank: 'MONIE POINT',
  });
  assert.equal(wrongPin.ok, false);
  assert.equal(getAvailableBalance(wrongPin.nextState), 9688.32);

  // Insufficient balance fails
  const overBalance = executeSimulatedDebit(initial, {
    idempotencyKey: 'k-2',
    pinAttempt: '1234',
    category: 'Transfer',
    title: 'Large Transfer',
    amount: 50000,
    fee: 0,
    vat: 0,
    recipientName: 'DANIEL EBERECHUKWU UZOCHUKWU',
    recipientAccount: '7017112627',
    recipientBank: 'MONIE POINT',
  });
  assert.equal(overBalance.ok, false);
  assert.match(overBalance.error ?? '', /Insufficient/);

  // Valid transfer succeeds
  const valid = executeSimulatedDebit(initial, {
    idempotencyKey: 'k-3',
    pinAttempt: '1234',
    category: 'Transfer',
    title: 'Transfer to DANIEL EBERECHUKWU UZOCHUKWU',
    amount: 500,
    fee: 0,
    vat: 0,
    recipientName: 'DANIEL EBERECHUKWU UZOCHUKWU',
    recipientAccount: '7017112627',
    recipientBank: 'MONIE POINT',
    isBankTransfer: true,
  });
  assert.equal(valid.ok, true);
  assert.equal(getAvailableBalance(valid.nextState), 9188.32);
  assert.equal(valid.nextState.balances.freeBankTransfersLeft, 2);
  assert.equal(valid.nextState.transactions[0].status, 'Successful');

  // Duplicate idempotency key is blocked
  const duplicate = executeSimulatedDebit(valid.nextState, {
    idempotencyKey: 'k-3',
    pinAttempt: '1234',
    category: 'Transfer',
    title: 'Transfer to DANIEL EBERECHUKWU UZOCHUKWU',
    amount: 500,
    fee: 0,
    vat: 0,
    recipientName: 'DANIEL EBERECHUKWU UZOCHUKWU',
    recipientAccount: '7017112627',
    recipientBank: 'MONIE POINT',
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
    recipientName: 'DANIEL EBERECHUKWU UZOCHUKWU',
    recipientAccount: '45012345678',
    recipientBank: 'Ikeja Electric (IKEDC)',
  });
  assert.equal(elecRes.ok, true);
  assert.ok(elecRes.transaction?.token);
  assert.equal(getAvailableBalance(elecRes.nextState), 7688.32);

  const savRes = executeSavingsMove(elecRes.nextState, 'safeBox', 'deposit', 1000);
  assert.equal(savRes.ok, true);
  assert.equal(getAvailableBalance(savRes.nextState), 6688.32);
  assert.equal(savRes.nextState.balances.safeBox, 1002.07);

  const credited = executeSimulatedCredit(savRes.nextState, 5000);
  assert.equal(getAvailableBalance(credited), 11688.32);
});
