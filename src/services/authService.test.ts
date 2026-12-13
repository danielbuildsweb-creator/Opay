import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRegisteredUser,
  resetUserPassword,
  validateRegistrationInput,
  verifyLoginPassword,
} from './authService';
import {createDefaultUserState} from './mockDatabase';

test('validateRegistrationInput validates phone, password match, and 4-digit PIN', () => {
  const badPhone = validateRegistrationInput({
    phone: '12345',
    fullName: 'Ada Lovelace',
    password6: '112233',
    confirmPassword6: '112233',
    pin4: '4321',
  });
  assert.equal(badPhone.ok, false);

  const mismatch = validateRegistrationInput({
    phone: '08012345678',
    fullName: 'Ada Lovelace',
    password6: '112233',
    confirmPassword6: '112244',
    pin4: '4321',
  });
  assert.equal(mismatch.ok, false);

  const valid = validateRegistrationInput({
    phone: '08012345678',
    fullName: 'Ada Lovelace',
    password6: '112233',
    confirmPassword6: '112233',
    pin4: '4321',
  });
  assert.equal(valid.ok, true);
});

test('createRegisteredUser, verifyLoginPassword, and resetUserPassword work consistently', () => {
  const user = createRegisteredUser({
    phone: '08012345678',
    fullName: 'Ada Lovelace',
    password6: '654321',
    pin4: '2468',
  });
  assert.equal(user.profile.phone, '8012345678');
  assert.equal(user.profile.nickname, 'Ada');
  assert.equal(user.balances.owealth, 10000);

  assert.equal(verifyLoginPassword(user, '654321').ok, true);
  assert.equal(verifyLoginPassword(user, '000000').ok, false);

  const reset = resetUserPassword(user, '998877', '998877');
  assert.equal(reset.ok, true);
  assert.equal(verifyLoginPassword(reset.nextUser, '998877').ok, true);

  const def = createDefaultUserState();
  assert.equal(verifyLoginPassword(def, '123456').ok, true);
});
