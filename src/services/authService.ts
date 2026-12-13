import {PersistedUserState} from '../types/opay';
import {createDefaultUserState} from './mockDatabase';
import {normalizeAccountDigits} from '../utils/format';

export interface AuthValidationResult {
  ok: boolean;
  error?: string;
}

export function validateRegistrationInput(input: {
  phone: string;
  fullName: string;
  password6: string;
  confirmPassword6: string;
  pin4: string;
}): AuthValidationResult {
  const digits = normalizeAccountDigits(input.phone);
  if (digits.length !== 10) {
    return {ok: false, error: 'Enter a valid 10-digit Nigerian phone number.'};
  }
  if (input.fullName.trim().length < 3) {
    return {ok: false, error: 'Enter your full legal name (at least 3 characters).'};
  }
  if (!/^\d{6}$/.test(input.password6)) {
    return {ok: false, error: 'Login password must be exactly 6 digits.'};
  }
  if (input.password6 !== input.confirmPassword6) {
    return {ok: false, error: 'Password confirmation does not match.'};
  }
  if (!/^\d{4}$/.test(input.pin4)) {
    return {ok: false, error: 'Payment PIN must be exactly 4 digits.'};
  }
  return {ok: true};
}

export function createRegisteredUser(input: {
  phone: string;
  fullName: string;
  nickname?: string;
  email?: string;
  password6: string;
  pin4: string;
}): PersistedUserState {
  const digits = normalizeAccountDigits(input.phone);
  const cleanName = input.fullName.trim().toUpperCase();
  const firstWord = cleanName.split(/\s+/)[0] || 'User';
  const nickname =
    input.nickname?.trim() ||
    firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();

  return createDefaultUserState({
    phone: digits,
    fullName: cleanName,
    nickname,
    email: input.email?.trim() || `${nickname.toLowerCase()}@opay-sim.local`,
    password6: input.password6,
    pin4: input.pin4,
  });
}

export function verifyLoginPassword(
  user: PersistedUserState,
  passwordAttempt: string
): AuthValidationResult {
  if (!/^\d{6}$/.test(passwordAttempt)) {
    return {ok: false, error: 'Enter your 6-digit login password.'};
  }
  if (user.profile.password6 !== passwordAttempt) {
    return {ok: false, error: 'Incorrect 6-digit password. Try 123456 for the demo account.'};
  }
  return {ok: true};
}

export function generateSimulatedOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function resetUserPassword(
  user: PersistedUserState,
  newPassword6: string,
  confirmPassword6: string
): {ok: boolean; error?: string; nextUser: PersistedUserState} {
  if (!/^\d{6}$/.test(newPassword6)) {
    return {ok: false, error: 'New password must be exactly 6 digits.', nextUser: user};
  }
  if (newPassword6 !== confirmPassword6) {
    return {ok: false, error: 'Passwords do not match.', nextUser: user};
  }
  return {
    ok: true,
    nextUser: {
      ...user,
      profile: {
        ...user.profile,
        password6: newPassword6,
      },
    },
  };
}
