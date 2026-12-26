import {UserProfile} from '../types/opay';

export type EditableProfileField =
  | 'accountNumber'
  | 'tier'
  | 'fullName'
  | 'phone'
  | 'nickname'
  | 'gender'
  | 'dob'
  | 'email'
  | 'address';

export const GENDER_OPTIONS: UserProfile['gender'][] = [
  'Male',
  'Female',
  'Prefer not to say',
];

export const TIER_OPTIONS: UserProfile['tier'][] = [1, 2, 3];

export function normalizeProfilePhoneInput(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.startsWith('234') && digits.length === 13) {
    return digits.slice(3);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return digits.slice(1);
  }
  return digits;
}

export function normalizeAccountNumberInput(input: string): string {
  return input.replace(/\D/g, '').slice(0, 10);
}

export function formatDobDisplay(dob: string, masked: boolean): string {
  if (!dob) return masked ? '**-**-**' : '';
  if (masked) {
    return `**-**-${dob.slice(-2)}`;
  }
  return dob;
}

export function validateProfileFieldUpdate(
  field: EditableProfileField,
  rawValue: string | number,
  currentProfile: UserProfile,
  existingPhones: readonly string[] = []
):
  | {ok: true; patch: Partial<UserProfile>}
  | {ok: false; error: string} {
  switch (field) {
    case 'fullName': {
      const cleaned = String(rawValue).trim().replace(/\s+/g, ' ');
      if (cleaned.length < 2) {
        return {ok: false, error: 'Full Name must be at least 2 characters.'};
      }
      return {ok: true, patch: {fullName: cleaned}};
    }

    case 'nickname': {
      const cleaned = String(rawValue).trim();
      if (!cleaned) {
        return {ok: false, error: 'Nickname cannot be empty.'};
      }
      return {ok: true, patch: {nickname: cleaned}};
    }

    case 'phone': {
      const normalized = normalizeProfilePhoneInput(String(rawValue));
      if (!/^\d{10}$/.test(normalized)) {
        return {
          ok: false,
          error:
            'Enter a valid 10-digit Nigerian mobile number (e.g. 8012345678 or 08012345678).',
        };
      }
      const takenByAnother = existingPhones.some(
        (phone) => phone === normalized && phone !== currentProfile.phone
      );
      if (takenByAnother) {
        return {
          ok: false,
          error: 'Another account on this device already uses this mobile number.',
        };
      }
      return {ok: true, patch: {phone: normalized}};
    }

    case 'accountNumber': {
      const digits = String(rawValue).replace(/\D/g, '');
      if (!/^\d{10}$/.test(digits)) {
        return {
          ok: false,
          error: 'OPay Account Number must be exactly 10 digits.',
        };
      }
      return {ok: true, patch: {accountNumber: digits}};
    }

    case 'tier': {
      const num = Number(rawValue);
      if (num !== 1 && num !== 2 && num !== 3) {
        return {ok: false, error: 'Select Tier 1, Tier 2, or Tier 3.'};
      }
      return {ok: true, patch: {tier: num}};
    }

    case 'gender': {
      const val = String(rawValue) as UserProfile['gender'];
      if (!GENDER_OPTIONS.includes(val)) {
        return {ok: false, error: 'Select a valid gender option.'};
      }
      return {ok: true, patch: {gender: val}};
    }

    case 'dob': {
      const val = String(rawValue).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        return {ok: false, error: 'Select a valid date of birth (YYYY-MM-DD).'};
      }
      const [y, m, d] = val.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      const validCalendarDate =
        dt.getUTCFullYear() === y &&
        dt.getUTCMonth() === m - 1 &&
        dt.getUTCDate() === d;
      if (!validCalendarDate || y < 1900) {
        return {ok: false, error: 'Enter a valid calendar date of birth.'};
      }
      const todayIso = new Date().toISOString().slice(0, 10);
      if (val > todayIso) {
        return {ok: false, error: 'Date of birth cannot be in the future.'};
      }
      return {ok: true, patch: {dob: val}};
    }

    case 'email': {
      const cleaned = String(rawValue).trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
        return {ok: false, error: 'Enter a valid email address.'};
      }
      return {ok: true, patch: {email: cleaned}};
    }

    case 'address': {
      const cleaned = String(rawValue).trim();
      if (cleaned.length < 3) {
        return {ok: false, error: 'Address must be at least 3 characters.'};
      }
      return {ok: true, patch: {address: cleaned}};
    }
  }
}
