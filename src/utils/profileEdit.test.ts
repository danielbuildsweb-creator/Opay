import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefaultUserState} from '../services/mockDatabase';
import {
  formatDobDisplay,
  normalizeAccountNumberInput,
  normalizeProfilePhoneInput,
  validateProfileFieldUpdate,
} from './profileEdit';

const sampleProfile = createDefaultUserState({
  phone: '8012345678',
  fullName: 'Daniel Samuel',
  nickname: 'Saxy',
  email: 'saxy@gmail.com',
  password6: '123456',
  pin4: '1234',
}).profile;

test('normalizeProfilePhoneInput strips leading 0 and +234 cleanly', () => {
  assert.equal(normalizeProfilePhoneInput('08098765432'), '8098765432');
  assert.equal(normalizeProfilePhoneInput('+2348098765432'), '8098765432');
  assert.equal(normalizeProfilePhoneInput('809 876 5432'), '8098765432');
});

test('normalizeAccountNumberInput keeps up to 10 digits including leading zero', () => {
  assert.equal(normalizeAccountNumberInput('0123-456-7890'), '0123456789');
});

test('validateProfileFieldUpdate validates all editable profile fields', () => {
  assert.deepEqual(
    validateProfileFieldUpdate('fullName', '  Samuel   Dave  ', sampleProfile),
    {ok: true, patch: {fullName: 'Samuel Dave'}}
  );
  assert.equal(
    validateProfileFieldUpdate('fullName', 'A', sampleProfile).ok,
    false
  );

  assert.deepEqual(
    validateProfileFieldUpdate('nickname', 'Danny', sampleProfile),
    {ok: true, patch: {nickname: 'Danny'}}
  );
  assert.equal(
    validateProfileFieldUpdate('nickname', '   ', sampleProfile).ok,
    false
  );

  assert.deepEqual(
    validateProfileFieldUpdate('accountNumber', '0192837465', sampleProfile),
    {ok: true, patch: {accountNumber: '0192837465'}}
  );
  assert.equal(
    validateProfileFieldUpdate('accountNumber', '12345', sampleProfile).ok,
    false
  );

  assert.deepEqual(validateProfileFieldUpdate('tier', 3, sampleProfile), {
    ok: true,
    patch: {tier: 3},
  });
  assert.equal(validateProfileFieldUpdate('tier', 4, sampleProfile).ok, false);

  assert.deepEqual(
    validateProfileFieldUpdate('gender', 'Male', sampleProfile),
    {ok: true, patch: {gender: 'Male'}}
  );
  assert.equal(
    validateProfileFieldUpdate('gender', 'Other', sampleProfile).ok,
    false
  );

  assert.deepEqual(
    validateProfileFieldUpdate('dob', '1999-05-15', sampleProfile),
    {ok: true, patch: {dob: '1999-05-15'}}
  );
  assert.equal(
    validateProfileFieldUpdate('dob', '2099-01-01', sampleProfile).ok,
    false
  );
  assert.equal(
    validateProfileFieldUpdate('dob', '1999-02-31', sampleProfile).ok,
    false
  );

  assert.deepEqual(
    validateProfileFieldUpdate('email', 'daniel@example.com', sampleProfile),
    {ok: true, patch: {email: 'daniel@example.com'}}
  );
  assert.equal(
    validateProfileFieldUpdate('email', 'bad-email', sampleProfile).ok,
    false
  );

  assert.deepEqual(
    validateProfileFieldUpdate('address', 'Lekki Phase 1, Lagos', sampleProfile),
    {ok: true, patch: {address: 'Lekki Phase 1, Lagos'}}
  );
  assert.equal(
    validateProfileFieldUpdate('address', 'hi', sampleProfile).ok,
    false
  );
});

test('validateProfileFieldUpdate rejects duplicate mobile numbers across accounts', () => {
  const existing = ['8012345678', '9011122233'];
  assert.deepEqual(
    validateProfileFieldUpdate('phone', '08055566677', sampleProfile, existing),
    {ok: true, patch: {phone: '8055566677'}}
  );
  assert.equal(
    validateProfileFieldUpdate('phone', '09011122233', sampleProfile, existing)
      .ok,
    false
  );
  assert.deepEqual(
    validateProfileFieldUpdate('phone', '8012345678', sampleProfile, existing),
    {ok: true, patch: {phone: '8012345678'}}
  );
});

test('formatDobDisplay respects privacy masking flag', () => {
  assert.equal(formatDobDisplay('1998-04-15', true), '**-**-15');
  assert.equal(formatDobDisplay('1998-04-15', false), '1998-04-15');
});
