export function formatNaira(amount: number, showSign = false): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (showSign) {
    return `${amount < 0 ? '-' : '+'}₦${formatted}`;
  }
  return `₦${formatted}`;
}

export function formatAmountPlain(amount: number): string {
  return Math.abs(amount).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function maskPhoneDisplay(phone: string): string {
  const clean = phone.replace(/\D/g, '');
  if (clean.length >= 10) {
    return `${clean.slice(0, 3)}****${clean.slice(-3)}`;
  }
  return clean;
}

export function maskEmailDisplay(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return email;
  const local = parts[0];
  return `${local.slice(0, 1)}*@${parts[1]}`;
}

export function getAmountMagnitudeLabel(amount: number): string | null {
  if (!Number.isFinite(amount) || amount < 100) return null;
  if (amount < 1000) return 'Hundreds';
  if (amount < 10000) return 'Thousands';
  if (amount < 100000) return 'Tens of Thousands';
  if (amount < 1000000) return 'Hundreds of Thousands';
  return 'Millions';
}

export function formatOPayDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const day = d.getDate();
  const suffix =
    day % 10 === 1 && day !== 11
      ? 'st'
      : day % 10 === 2 && day !== 12
        ? 'nd'
        : day % 10 === 3 && day !== 13
          ? 'rd'
          : 'th';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${months[d.getMonth()]} ${day}${suffix}, ${hh}:${mm}:${ss}`;
}

export function formatReceiptDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const day = d.getDate();
  const suffix =
    day % 10 === 1 && day !== 11
      ? 'st'
      : day % 10 === 2 && day !== 12
        ? 'nd'
        : day % 10 === 3 && day !== 13
          ? 'rd'
          : 'th';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${months[d.getMonth()]} ${day}${suffix}, ${d.getFullYear()} ${hh}:${mm}:${ss}`;
}

export function formatShortTimelineTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${mo}-${day} ${hh}:${mm}:${ss}`;
}

function generateRandomDigits(length: number): string {
  const digits: string[] = [];
  const cryptoObj =
    typeof globalThis !== 'undefined' &&
    typeof globalThis.crypto?.getRandomValues === 'function'
      ? globalThis.crypto
      : null;

  if (cryptoObj) {
    const buf = new Uint32Array(length);
    cryptoObj.getRandomValues(buf);
    for (let i = 0; i < length; i++) {
      // First digit non-zero (1-9), remaining digits 0-9
      digits.push(String(i === 0 ? (buf[i] % 9) + 1 : buf[i] % 10));
    }
    return digits.join('');
  }

  for (let i = 0; i < length; i++) {
    digits.push(
      String(
        i === 0
          ? Math.floor(1 + Math.random() * 9)
          : Math.floor(Math.random() * 10)
      )
    );
  }
  return digits.join('');
}

export function generateTransactionRef(
  _now = new Date(),
  existingRefs?: ReadonlySet<string>
): string {
  let candidate = generateRandomDigits(24);
  while (existingRefs?.has(candidate)) {
    candidate = generateRandomDigits(24);
  }
  return candidate;
}

export function generateSessionId(
  _now = new Date(),
  existingSessions?: ReadonlySet<string>
): string {
  let candidate = generateRandomDigits(30);
  while (existingSessions?.has(candidate)) {
    candidate = generateRandomDigits(30);
  }
  return candidate;
}

export function generateElectricityToken(): string {
  const groups = Array.from({length: 5}, () =>
    String(Math.floor(1000 + Math.random() * 9000))
  );
  return groups.join('-');
}

export function normalizeAccountDigits(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.startsWith('234') && digits.length === 13) {
    return digits.slice(3);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function formatSpacedAccount(account: string): string {
  const digits = account.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  return account;
}
