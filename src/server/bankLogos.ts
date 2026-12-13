export const NIGERIAN_BANKS_LOGO_URL = 'https://nigerianbanks.xyz';

export interface NigerianBankLogoEntry {
  name?: unknown;
  slug?: unknown;
  code?: unknown;
  ussd?: unknown;
  logo?: unknown;
}

const BANK_NAME_ALIASES: Record<string, string[]> = {
  gtbank: ['guaranty trust bank'],
  'guaranty trust bank': ['gtbank'],
  uba: ['united bank for africa'],
  'united bank for africa': ['uba'],
  fcmb: ['first city monument bank'],
  'first city monument bank': ['fcmb'],
  opay: ['opay digital services', 'paycom'],
  'opay digital services': ['opay', 'paycom'],
  'monie point': ['moniepoint mfb', 'moniepoint'],
  'moniepoint mfb': ['monie point', 'moniepoint'],
  'first bank': ['first bank of'],
  'first bank of': ['first bank'],
  'kuda mfb': ['kuda bank'],
  'kuda bank': ['kuda mfb'],
  palmpay: ['palmpay'],
  tajbank: ['taj bank'],
  'taj bank': ['tajbank'],
  'titan trust bank': ['titan bank'],
  'titan bank': ['titan trust bank'],
};

export function sanitizeBankLogoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  if (/\/default-image\.png(?:[?#].*)?$/i.test(trimmed)) return null;
  return trimmed;
}

export function normalizeBankName(
  rawName: string,
  stripParenthetical = true
): string {
  let text = rawName.toLowerCase();
  if (stripParenthetical) {
    text = text.replace(/\([^)]*\)/g, ' ');
  }
  return text
    .replace(/\b(limited|ltd|plc|nigeria|ng)\b/g, ' ')
    .replace(/microfinance\s+bank/g, 'mfb')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function buildBankLogoLookup(entries: NigerianBankLogoEntry[]): {
  byCode: Map<string, string>;
  byName: Map<string, string>;
} {
  const byCode = new Map<string, string>();
  const byName = new Map<string, string>();

  for (const entry of entries) {
    const logo = sanitizeBankLogoUrl(entry?.logo);
    if (!logo) continue;

    if (typeof entry.code === 'string' && entry.code.trim()) {
      const codeKey = entry.code.trim();
      if (!byCode.has(codeKey)) {
        byCode.set(codeKey, logo);
      }
    }

    if (typeof entry.name === 'string' && entry.name.trim()) {
      const fullNorm = normalizeBankName(entry.name, false);
      const strippedNorm = normalizeBankName(entry.name, true);
      if (fullNorm && !byName.has(fullNorm)) {
        byName.set(fullNorm, logo);
      }
      if (strippedNorm && !byName.has(strippedNorm)) {
        byName.set(strippedNorm, logo);
      }
      const aliases = BANK_NAME_ALIASES[strippedNorm];
      if (aliases) {
        for (const alias of aliases) {
          if (!byName.has(alias)) {
            byName.set(alias, logo);
          }
        }
      }
    }
  }

  return {byCode, byName};
}

export function mergeBankLogos<T extends {code: string; name: string}>(
  banks: T[],
  logoEntries: NigerianBankLogoEntry[]
): Array<T & {logo: string | null}> {
  const {byCode, byName} = buildBankLogoLookup(logoEntries);

  return banks.map((bank) => {
    const codeKey = bank.code.trim();
    const byExactCode = codeKey ? byCode.get(codeKey) : undefined;
    if (byExactCode) {
      return {...bank, logo: byExactCode};
    }

    const fullNorm = normalizeBankName(bank.name, false);
    const strippedNorm = normalizeBankName(bank.name, true);
    let byNameMatch =
      (fullNorm ? byName.get(fullNorm) : undefined) ??
      (strippedNorm ? byName.get(strippedNorm) : undefined);

    if (!byNameMatch && strippedNorm) {
      const aliases = BANK_NAME_ALIASES[strippedNorm];
      if (aliases) {
        for (const alias of aliases) {
          const hit = byName.get(alias);
          if (hit) {
            byNameMatch = hit;
            break;
          }
        }
      }
    }

    return {...bank, logo: byNameMatch ?? null};
  });
}

export async function fetchNigerianBankLogos(
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5000
): Promise<NigerianBankLogoEntry[]> {
  try {
    const res = await fetchImpl(NIGERIAN_BANKS_LOGO_URL, {
      method: 'GET',
      headers: {Accept: 'application/json'},
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      console.warn(
        `[bankLogos] ${NIGERIAN_BANKS_LOGO_URL} returned HTTP ${res.status}`
      );
      return [];
    }

    const body = (await res.json().catch(() => null)) as unknown;
    if (!Array.isArray(body)) {
      return [];
    }
    return body as NigerianBankLogoEntry[];
  } catch (err) {
    console.warn('[bankLogos] Failed to fetch Nigerian bank logos:', err);
    return [];
  }
}
