import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNaira,
  getAmountMagnitudeLabel,
  maskPhoneDisplay,
  normalizeAccountDigits,
} from './format';

test('formatNaira formats currency accurately with optional sign', () => {
  assert.equal(formatNaira(9688.32), '₦9,688.32');
  assert.equal(formatNaira(500), '₦500.00');
  assert.equal(formatNaira(-1100, true), '-₦1,100.00');
  assert.equal(formatNaira(8000, true), '+₦8,000.00');
});

test('getAmountMagnitudeLabel maps amounts to OPay magnitude badges', () => {
  assert.equal(getAmountMagnitudeLabel(50), null);
  assert.equal(getAmountMagnitudeLabel(500), 'Hundreds');
  assert.equal(getAmountMagnitudeLabel(5000), 'Thousands');
  assert.equal(getAmountMagnitudeLabel(25000), 'Tens of Thousands');
  assert.equal(getAmountMagnitudeLabel(250000), 'Hundreds of Thousands');
  assert.equal(getAmountMagnitudeLabel(1500000), 'Millions');
});

test('maskPhoneDisplay and normalizeAccountDigits handle Nigerian formats', () => {
  assert.equal(maskPhoneDisplay('7017112627'), '701****627');
  assert.equal(normalizeAccountDigits('07017112627'), '7017112627');
  assert.equal(normalizeAccountDigits('+2347017112627'), '7017112627');
});
