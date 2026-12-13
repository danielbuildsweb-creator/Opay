import test from 'node:test';
import assert from 'node:assert/strict';
import {TransactionRecord} from '../types/opay';
import {filterTransactions, summarizeTransactions} from './transactionFilter';

const sampleTransactions: TransactionRecord[] = [
  {
    id: 'tx-1',
    reference: '26120801594800123456',
    sessionId: '100004261208015948000000000001',
    title: 'Welcome Credit',
    direction: 'in',
    amount: 10000,
    fee: 0,
    vat: 0,
    totalDebited: 0,
    cashbackEarned: 0,
    category: 'AddMoney',
    status: 'Successful',
    createdAt: '2026-12-08T01:59:48',
    senderName: 'OPay System',
    senderAccount: 'OPAY-WELCOME',
    senderBank: 'OPay',
    recipientName: 'CHINONSO BRIGHT OKAFOR',
    recipientAccount: '8012345678',
    recipientBank: 'OPay',
    paymentMethod: 'OWealth',
  },
  {
    id: 'tx-2',
    reference: '26120718491600345678',
    sessionId: '100004261207184916000000000003',
    title: 'Transfer to ADEOLA OGUNLEYE',
    direction: 'out',
    amount: 2500,
    fee: 0,
    vat: 0,
    totalDebited: 2500,
    cashbackEarned: 0,
    category: 'Transfer',
    status: 'Successful',
    createdAt: '2026-12-07T18:49:16',
    senderName: 'CHINONSO BRIGHT OKAFOR',
    senderAccount: '8012345678',
    senderBank: 'OPay',
    recipientName: 'ADEOLA FIKAYO OGUNLEYE',
    recipientAccount: '0123456789',
    recipientBank: 'Access Bank',
    paymentMethod: 'OWealth',
  },
  {
    id: 'tx-3',
    reference: '26120713085800789012',
    sessionId: '100004261207130858000000000008',
    title: 'Airtime',
    direction: 'out',
    amount: 500,
    fee: 0,
    vat: 0,
    totalDebited: 500,
    cashbackEarned: 5,
    category: 'Airtime',
    status: 'Successful',
    createdAt: '2026-12-07T13:08:58',
    senderName: 'CHINONSO BRIGHT OKAFOR',
    senderAccount: '8012345678',
    senderBank: 'OPay',
    recipientName: 'MTN Airtime',
    recipientAccount: '08012345678',
    recipientBank: 'MTN Nigeria',
    paymentMethod: 'OWealth',
  },
];

test('filterTransactions filters by category, status, month, and search text', () => {
  const airtimeOnly = filterTransactions(sampleTransactions, {
    category: 'Airtime',
    status: 'All',
    monthKey: '2026-12',
    search: '',
  });
  assert.equal(airtimeOnly.length, 1);
  assert.equal(airtimeOnly[0].category, 'Airtime');

  const searchAdeola = filterTransactions(sampleTransactions, {
    category: 'All',
    status: 'All',
    monthKey: 'All',
    search: 'ADEOLA',
  });
  assert.equal(searchAdeola.length, 1);
  assert.equal(searchAdeola[0].amount, 2500);
});

test('summarizeTransactions computes In/Out totals accurately', () => {
  const summary = summarizeTransactions(sampleTransactions);
  assert.equal(summary.totalIn, 10000);
  assert.equal(summary.totalOut, 3000);
  assert.equal(summary.byCategory[0].category, 'Transfer');
});
