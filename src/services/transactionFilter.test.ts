import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefaultUserState} from './mockDatabase';
import {filterTransactions, summarizeTransactions} from './transactionFilter';

test('filterTransactions filters by category, status, month, and search text', () => {
  const {transactions} = createDefaultUserState();

  const airtimeOnly = filterTransactions(transactions, {
    category: 'Airtime',
    status: 'All',
    monthKey: '2026-12',
    search: '',
  });
  assert.equal(airtimeOnly.length, 1);
  assert.equal(airtimeOnly[0].category, 'Airtime');

  const searchMary = filterTransactions(transactions, {
    category: 'All',
    status: 'All',
    monthKey: 'All',
    search: 'ERNESTINA',
  });
  assert.equal(searchMary.length, 1);
  assert.equal(searchMary[0].amount, 1100);
});

test('summarizeTransactions computes In/Out totals accurately', () => {
  const {transactions} = createDefaultUserState();
  const summary = summarizeTransactions(transactions);
  assert.equal(summary.totalIn, 8005.57);
  assert.equal(summary.totalOut, 3600.7);
  assert.equal(summary.byCategory[0].category, 'Transfer');
});
