import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNaira,
  generateSessionId,
  generateTransactionRef,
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
  assert.equal(maskPhoneDisplay('8012345678'), '801****678');
  assert.equal(normalizeAccountDigits('08012345678'), '8012345678');
  assert.equal(normalizeAccountDigits('+2348012345678'), '8012345678');
});

test('generateTransactionRef and generateSessionId generate unique random IDs every time', () => {
  const now = new Date('2026-12-18T12:00:00Z');
  const refs = new Set<string>();
  const sessions = new Set<string>();

  for (let i = 0; i < 25; i++) {
    const ref = generateTransactionRef(now, refs);
    const sid = generateSessionId(now, sessions);
    assert.match(ref, /^[1-9]\d{23}$/);
    assert.match(sid, /^[1-9]\d{29}$/);
    assert.equal(refs.has(ref), false);
    assert.equal(sessions.has(sid), false);
    refs.add(ref);
    sessions.add(sid);
  }

  assert.equal(refs.size, 25);
  assert.equal(sessions.size, 25);
  // Leading digits should not all share a fixed static prefix across 25 samples
  const refPrefixes = new Set(Array.from(refs).map((r) => r.slice(0, 4)));
  const sessionPrefixes = new Set(Array.from(sessions).map((s) => s.slice(0, 4)));
  assert.ok(refPrefixes.size > 1);
  assert.ok(sessionPrefixes.size > 1);
});
