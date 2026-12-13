const KNOWN_BANK_LOGOS_BY_CODE: Record<string, string> = {
  '044': 'https://nigerianbanks.xyz/logo/access-bank.png',
  '063': 'https://nigerianbanks.xyz/logo/access-bank-diamond.png',
  '050': 'https://nigerianbanks.xyz/logo/ecobank-nigeria.png',
  '214': 'https://nigerianbanks.xyz/logo/first-city-monument-bank.png',
  '070': 'https://nigerianbanks.xyz/logo/fidelity-bank.png',
  '011': 'https://nigerianbanks.xyz/logo/first-bank-of-nigeria.png',
  '058': 'https://nigerianbanks.xyz/logo/guaranty-trust-bank.png',
  '030': 'https://nigerianbanks.xyz/logo/heritage-bank.png',
  '301': 'https://nigerianbanks.xyz/logo/jaiz-bank.png',
  '082': 'https://nigerianbanks.xyz/logo/keystone-bank.png',
  '50211': 'https://nigerianbanks.xyz/logo/kuda-bank.png',
  '090267': 'https://nigerianbanks.xyz/logo/kuda-bank.png',
  '50515': 'https://nigerianbanks.xyz/logo/moniepoint-mfb-ng.png',
  '999992': 'https://nigerianbanks.xyz/logo/paycom.png',
  '305': 'https://nigerianbanks.xyz/logo/paycom.png',
  '999991': 'https://nigerianbanks.xyz/logo/palmpay.png',
  '100033': 'https://nigerianbanks.xyz/logo/palmpay.png',
  '076': 'https://nigerianbanks.xyz/logo/polaris-bank.png',
  '101': 'https://nigerianbanks.xyz/logo/providus-bank.png',
  '221': 'https://nigerianbanks.xyz/logo/stanbic-ibtc-bank.png',
  '068': 'https://nigerianbanks.xyz/logo/standard-chartered-bank.png',
  '232': 'https://nigerianbanks.xyz/logo/sterling-bank.png',
  '302': 'https://nigerianbanks.xyz/logo/taj-bank.png',
  '032': 'https://nigerianbanks.xyz/logo/union-bank-of-nigeria.png',
  '033': 'https://nigerianbanks.xyz/logo/united-bank-for-africa.png',
  '215': 'https://nigerianbanks.xyz/logo/unity-bank.png',
  '035': 'https://nigerianbanks.xyz/logo/wema-bank.png',
  '035A': 'https://nigerianbanks.xyz/logo/alat-by-wema.png',
  '057': 'https://nigerianbanks.xyz/logo/zenith-bank.png',
};

const KNOWN_BANK_LOGOS_BY_KEYWORD: Array<[RegExp, string]> = [
  [/\bmonie\s*point\b|\bmoniepoint\b/i, 'https://nigerianbanks.xyz/logo/moniepoint-mfb-ng.png'],
  [/\bpalmpay\b|\bpalm\s*pay\b/i, 'https://nigerianbanks.xyz/logo/palmpay.png'],
  [/\bopay\b|\bpaycom\b/i, 'https://nigerianbanks.xyz/logo/paycom.png'],
  [/\baccess\s*bank.*diamond\b/i, 'https://nigerianbanks.xyz/logo/access-bank-diamond.png'],
  [/\baccess\b/i, 'https://nigerianbanks.xyz/logo/access-bank.png'],
  [/\bgt\s*bank\b|\bguaranty\s*trust\b/i, 'https://nigerianbanks.xyz/logo/guaranty-trust-bank.png'],
  [/\bzenith\b/i, 'https://nigerianbanks.xyz/logo/zenith-bank.png'],
  [/\bfirst\s*bank\b/i, 'https://nigerianbanks.xyz/logo/first-bank-of-nigeria.png'],
  [/\buba\b|\bunited\s*bank\s*for\s*africa\b/i, 'https://nigerianbanks.xyz/logo/united-bank-for-africa.png'],
  [/\bkuda\b/i, 'https://nigerianbanks.xyz/logo/kuda-bank.png'],
  [/\balat\b/i, 'https://nigerianbanks.xyz/logo/alat-by-wema.png'],
  [/\bwema\b/i, 'https://nigerianbanks.xyz/logo/wema-bank.png'],
  [/\bfidelity\b/i, 'https://nigerianbanks.xyz/logo/fidelity-bank.png'],
  [/\bfcmb\b|\bfirst\s*city\s*monument\b/i, 'https://nigerianbanks.xyz/logo/first-city-monument-bank.png'],
  [/\bsterling\b/i, 'https://nigerianbanks.xyz/logo/sterling-bank.png'],
  [/\becobank\b/i, 'https://nigerianbanks.xyz/logo/ecobank-nigeria.png'],
  [/\bpolaris\b/i, 'https://nigerianbanks.xyz/logo/polaris-bank.png'],
  [/\bstanbic\b/i, 'https://nigerianbanks.xyz/logo/stanbic-ibtc-bank.png'],
  [/\bunion\s*bank\b/i, 'https://nigerianbanks.xyz/logo/union-bank-of-nigeria.png'],
  [/\bunity\s*bank\b/i, 'https://nigerianbanks.xyz/logo/unity-bank.png'],
  [/\bprovidus\b/i, 'https://nigerianbanks.xyz/logo/providus-bank.png'],
  [/\bjaiz\b/i, 'https://nigerianbanks.xyz/logo/jaiz-bank.png'],
  [/\btaj\s*bank\b|\btajbank\b/i, 'https://nigerianbanks.xyz/logo/taj-bank.png'],
  [/\bstandard\s*chartered\b/i, 'https://nigerianbanks.xyz/logo/standard-chartered-bank.png'],
  [/\bheritage\b/i, 'https://nigerianbanks.xyz/logo/heritage-bank.png'],
  [/\bkeystone\b/i, 'https://nigerianbanks.xyz/logo/keystone-bank.png'],
];

export function resolveKnownBankLogo(
  bankName?: string | null,
  bankCode?: string | null
): string | null {
  const code = typeof bankCode === 'string' ? bankCode.trim() : '';
  if (code && KNOWN_BANK_LOGOS_BY_CODE[code]) {
    return KNOWN_BANK_LOGOS_BY_CODE[code];
  }

  const name = typeof bankName === 'string' ? bankName.trim() : '';
  if (!name) return null;

  for (const [pattern, logoUrl] of KNOWN_BANK_LOGOS_BY_KEYWORD) {
    if (pattern.test(name)) {
      return logoUrl;
    }
  }
  return null;
}

export function buildBankLogoProxyUrl(logoUrl: string): string | null {
  try {
    const parsed = new URL(logoUrl);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'nigerianbanks.xyz') {
      return null;
    }
    return `/api/bank-logo?url=${encodeURIComponent(parsed.toString())}`;
  } catch {
    return null;
  }
}
