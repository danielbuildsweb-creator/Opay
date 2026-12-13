import {
  fetchNigerianBankLogos,
  mergeBankLogos,
  type NigerianBankLogoEntry,
} from './bankLogos.ts';

export const MONNIFY_SANDBOX_BASE_URL = 'https://sandbox.monnify.com';
export const MONNIFY_LIVE_BASE_URL = 'https://api.monnify.com';

const ALLOWED_MONNIFY_BASE_URLS = new Set([
  MONNIFY_SANDBOX_BASE_URL,
  MONNIFY_LIVE_BASE_URL,
]);

export function resolveMonnifyBaseUrl(rawBaseUrl?: string): {
  ok: true;
  baseUrl: string;
} | {
  ok: false;
  error: string;
} {
  const envBase = (
    process.env.MONNIFY_BASE_URL ||
    process.env.BASE_URL ||
    ''
  ).trim();
  const candidate = (
    rawBaseUrl !== undefined ? rawBaseUrl.trim() : envBase || MONNIFY_SANDBOX_BASE_URL
  ).replace(/\/+$/, '');

  if (!ALLOWED_MONNIFY_BASE_URLS.has(candidate)) {
    return {
      ok: false,
      error: `Unsupported MONNIFY_BASE_URL "${candidate}". Use https://sandbox.monnify.com or https://api.monnify.com.`,
    };
  }

  return {ok: true, baseUrl: candidate};
}

export interface MonnifyBank {
  code: string;
  name: string;
  logo?: string | null;
  ussdTemplate?: string | null;
  baseUssdCode?: string | null;
  transferUssdTemplate?: string | null;
}

export interface MonnifyValidatedAccount {
  accountName: string;
  accountNumber: string;
  bankCode: string;
  bankName: string;
}

export interface MonnifyServiceResult<T> {
  ok: boolean;
  status: number;
  code?: string;
  error?: string;
  data?: T;
  source?: 'monnify_sandbox' | 'monnify_live' | 'catalog';
}

export const SUPPORTED_MONNIFY_BANKS: MonnifyBank[] = [
  {code: '044', name: 'Access Bank'},
  {code: '063', name: 'Access Bank (Diamond)'},
  {code: '023', name: 'Citibank Nigeria'},
  {code: '050', name: 'Ecobank Nigeria'},
  {code: '214', name: 'FCMB'},
  {code: '070', name: 'Fidelity Bank'},
  {code: '011', name: 'First Bank of Nigeria'},
  {code: '058', name: 'Guaranty Trust Bank (GTBank)'},
  {code: '030', name: 'Heritage Bank'},
  {code: '301', name: 'Jaiz Bank'},
  {code: '082', name: 'Keystone Bank'},
  {code: '50211', name: 'Kuda Bank'},
  {code: '303', name: 'Lotus Bank'},
  {code: '50515', name: 'Moniepoint MFB'},
  {code: '999992', name: 'OPay Digital Services (OPay)'},
  {code: '999991', name: 'PalmPay'},
  {code: '104', name: 'Parallex Bank'},
  {code: '076', name: 'Polaris Bank'},
  {code: '105', name: 'PremiumTrust Bank'},
  {code: '101', name: 'Providus Bank'},
  {code: '221', name: 'Stanbic IBTC Bank'},
  {code: '068', name: 'Standard Chartered Bank'},
  {code: '232', name: 'Sterling Bank'},
  {code: '100', name: 'Suntrust Bank'},
  {code: '302', name: 'TAJBank'},
  {code: '102', name: 'Titan Trust Bank'},
  {code: '032', name: 'Union Bank of Nigeria'},
  {code: '033', name: 'United Bank For Africa (UBA)'},
  {code: '215', name: 'Unity Bank'},
  {code: '566', name: 'VFD Microfinance Bank'},
  {code: '035', name: 'Wema Bank'},
  {code: '057', name: 'Zenith Bank'},
];

export function validateEnquiryInput(
  rawAccountNumber: unknown,
  rawBankCode: unknown,
  knownBanks: MonnifyBank[] = SUPPORTED_MONNIFY_BANKS
): {ok: true; accountNumber: string; bankCode: string} | {ok: false; code: string; error: string} {
  const accountNumber =
    typeof rawAccountNumber === 'string' ? rawAccountNumber.trim() : '';
  const bankCode = typeof rawBankCode === 'string' ? rawBankCode.trim() : '';

  if (!/^\d{10}$/.test(accountNumber)) {
    return {
      ok: false,
      code: 'INVALID_ACCOUNT_FORMAT',
      error: 'Account number must be exactly 10 numeric digits.',
    };
  }

  if (!/^\d{3,6}$/.test(bankCode)) {
    return {
      ok: false,
      code: 'UNSUPPORTED_BANK',
      error: 'Please select a valid supported bank code.',
    };
  }

  if (knownBanks.length > 0 && !knownBanks.some((b) => b.code === bankCode)) {
    return {
      ok: false,
      code: 'UNSUPPORTED_BANK',
      error: `Bank code "${bankCode}" is not in the supported Monnify bank list.`,
    };
  }

  return {ok: true, accountNumber, bankCode};
}

export function extractMonnifyAccountDetails(
  payload: unknown,
  fallbackBankName?: string
): MonnifyValidatedAccount | null {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  if (root.requestSuccessful !== true) return null;

  const body = root.responseBody;
  if (!body || typeof body !== 'object') return null;
  const r = body as Record<string, unknown>;

  const accountName = typeof r.accountName === 'string' ? r.accountName.trim() : '';
  const accountNumber =
    typeof r.accountNumber === 'string' ? r.accountNumber.trim() : '';
  const bankCode = typeof r.bankCode === 'string' ? r.bankCode.trim() : '';
  const rawBankName = typeof r.bankName === 'string' ? r.bankName.trim() : '';
  const bankName =
    rawBankName && rawBankName.toLowerCase() !== 'verified bank'
      ? rawBankName
      : typeof fallbackBankName === 'string' && fallbackBankName.trim()
        ? fallbackBankName.trim()
        : '';

  if (!accountName || !accountNumber || !bankCode) {
    return null;
  }

  return {
    accountName,
    accountNumber,
    bankCode,
    bankName: bankName || `Bank (${bankCode})`,
  };
}

export interface MonnifyClientOptions {
  apiKey?: string;
  secretKey?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  logoFetchImpl?: typeof fetch;
  nowMs?: () => number;
  timeoutMs?: number;
}

export function createMonnifyClient(options: MonnifyClientOptions = {}) {
  const fetchFn = options.fetchImpl ?? fetch;
  const logoFetchFn = options.logoFetchImpl ?? fetchFn;
  const getNow = options.nowMs ?? (() => Date.now());
  const timeoutMs = options.timeoutMs ?? 12000;

  let cachedToken: {token: string; expiresAtMs: number; baseUrl: string} | null =
    null;
  let cachedBanks: {
    banks: MonnifyBank[];
    expiresAtMs: number;
    source: 'monnify_sandbox' | 'monnify_live';
  } | null = null;
  let cachedLogos: {
    entries: NigerianBankLogoEntry[];
    expiresAtMs: number;
  } | null = null;

  const getCredentials = () => {
    const apiKey = (
      options.apiKey ??
      (process.env.MONNIFY_API_KEY || process.env.API_KEY || '')
    ).trim();
    const secretKey = (
      options.secretKey ??
      (process.env.MONNIFY_SECRET_KEY || process.env.SECRET_KEY || '')
    ).trim();
    return {apiKey, secretKey};
  };

  const getBaseUrlInfo = () => resolveMonnifyBaseUrl(options.baseUrl);

  async function parseResponseBody(res: Response): Promise<{
    rawText: string;
    body: Record<string, unknown> | null;
  }> {
    const rawText = await res.text().catch(() => '');
    let body: Record<string, unknown> | null = null;
    if (rawText) {
      try {
        const parsed = JSON.parse(rawText) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          body = parsed as Record<string, unknown>;
        }
      } catch {
        body = null;
      }
    }
    return {rawText, body};
  }

  async function authenticate(forceRefresh = false): Promise<{
    ok: boolean;
    token?: string;
    baseUrl?: string;
    status: number;
    code?: string;
    error?: string;
  }> {
    const baseInfo = getBaseUrlInfo();
    if (!baseInfo.ok) {
      console.error('[Monnify Config Error]', baseInfo.error);
      return {
        ok: false,
        status: 500,
        code: 'MONNIFY_INVALID_BASE_URL',
        error: baseInfo.error,
      };
    }

    const baseUrl = baseInfo.baseUrl;
    const {apiKey, secretKey} = getCredentials();
    if (!apiKey || !secretKey) {
      console.error('[Monnify Config Error] Missing MONNIFY_API_KEY or MONNIFY_SECRET_KEY');
      return {
        ok: false,
        status: 503,
        code: 'MONNIFY_CREDENTIALS_MISSING',
        error:
          'Monnify API credentials (MONNIFY_API_KEY and MONNIFY_SECRET_KEY) are not configured on the server.',
      };
    }

    if (
      !forceRefresh &&
      cachedToken &&
      cachedToken.baseUrl === baseUrl &&
      getNow() < cachedToken.expiresAtMs
    ) {
      return {ok: true, status: 200, token: cachedToken.token, baseUrl};
    }

    const encoded = Buffer.from(`${apiKey}:${secretKey}`).toString('base64');
    try {
      const res = await fetchFn(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${encoded}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      const {rawText, body} = await parseResponseBody(res);

      // Redact accessToken if present while logging full status & response details
      const sanitizedResponse = body
        ? {
            ...body,
            ...(body.responseBody && typeof body.responseBody === 'object'
              ? {
                  responseBody: {
                    ...(body.responseBody as Record<string, unknown>),
                    ...('accessToken' in (body.responseBody as Record<string, unknown>)
                      ? {accessToken: '[REDACTED]'}
                      : {}),
                  },
                }
              : {}),
          }
        : rawText;

      if (!res.ok || body?.requestSuccessful !== true) {
        console.error('[Monnify /api/v1/auth/login error]', {
          baseUrl,
          httpStatus: res.status,
          response: sanitizedResponse,
        });
        const isWrongKeys = res.status === 401 || res.status === 403;
        const upstreamMsg =
          typeof body?.responseMessage === 'string' && body.responseMessage.trim()
            ? body.responseMessage.trim()
            : typeof body?.error === 'string' && body.error.trim()
              ? body.error.trim()
              : rawText && !rawText.trim().startsWith('<')
                ? rawText.trim().slice(0, 240)
                : '';
        const msg = isWrongKeys
          ? `Wrong Monnify API credentials (MONNIFY_API_KEY / MONNIFY_SECRET_KEY)${upstreamMsg ? `: ${upstreamMsg}` : '.'}`
          : upstreamMsg || `Monnify authentication failed (HTTP ${res.status}).`;
        return {
          ok: false,
          status: isWrongKeys ? 401 : 502,
          code: isWrongKeys ? 'MONNIFY_INVALID_CREDENTIALS' : 'MONNIFY_AUTH_FAILED',
          error: msg,
        };
      }

      console.error('[Monnify /api/v1/auth/login response]', {
        baseUrl,
        httpStatus: res.status,
        response: sanitizedResponse,
      });

      const rb = body.responseBody as Record<string, unknown> | undefined;
      const accessToken =
        typeof rb?.accessToken === 'string' ? rb.accessToken : '';
      const expiresIn =
        typeof rb?.expiresIn === 'number' && rb.expiresIn > 120
          ? rb.expiresIn
          : 1800;

      if (!accessToken) {
        return {
          ok: false,
          status: 502,
          code: 'MONNIFY_AUTH_FAILED',
          error: 'Monnify authentication did not return an access token.',
        };
      }

      cachedToken = {
        token: accessToken,
        expiresAtMs: getNow() + (expiresIn - 60) * 1000,
        baseUrl,
      };

      return {ok: true, status: 200, token: accessToken, baseUrl};
    } catch (err) {
      console.error('[Monnify /api/v1/auth/login network error]', err);
      const isTimeout =
        err instanceof Error &&
        (err.name === 'TimeoutError' || err.name === 'AbortError');
      return {
        ok: false,
        status: isTimeout ? 504 : 502,
        code: isTimeout ? 'MONNIFY_TIMEOUT' : 'MONNIFY_NETWORK_ERROR',
        error: isTimeout
          ? 'Network timeout while authenticating with Monnify API.'
          : 'Network failure while connecting to Monnify authentication endpoint.',
      };
    }
  }

  async function getLogoEntries(): Promise<NigerianBankLogoEntry[]> {
    if (cachedLogos && getNow() < cachedLogos.expiresAtMs) {
      return cachedLogos.entries;
    }
    const entries = await fetchNigerianBankLogos(
      logoFetchFn,
      Math.min(timeoutMs, 5000)
    );
    if (entries.length > 0) {
      cachedLogos = {
        entries,
        expiresAtMs: getNow() + 6 * 60 * 60 * 1000,
      };
    }
    return entries;
  }

  async function getMonnifyBanksRaw(): Promise<{
    banks: MonnifyBank[];
    source: 'monnify_sandbox' | 'monnify_live' | 'catalog';
    code?: string;
    error?: string;
  }> {
    if (cachedBanks && getNow() < cachedBanks.expiresAtMs) {
      return {
        banks: cachedBanks.banks,
        source: cachedBanks.source,
      };
    }

    const auth = await authenticate();
    if (!auth.ok || !auth.token || !auth.baseUrl) {
      return {
        code: auth.code,
        error: auth.error,
        banks: SUPPORTED_MONNIFY_BANKS,
        source: 'catalog',
      };
    }

    const source =
      auth.baseUrl === MONNIFY_LIVE_BASE_URL
        ? 'monnify_live'
        : 'monnify_sandbox';

    const fetchBanksWithToken = async (token: string) =>
      fetchFn(`${auth.baseUrl}/api/v1/banks`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

    try {
      let res = await fetchBanksWithToken(auth.token);

      if (res.status === 401) {
        cachedToken = null;
        const refreshed = await authenticate(true);
        if (refreshed.ok && refreshed.token) {
          res = await fetchBanksWithToken(refreshed.token);
        }
      }

      const {rawText, body} = await parseResponseBody(res);

      if (
        res.ok &&
        body?.requestSuccessful === true &&
        Array.isArray(body.responseBody)
      ) {
        console.error('[Monnify /api/v1/banks response]', {
          baseUrl: auth.baseUrl,
          httpStatus: res.status,
          requestSuccessful: body.requestSuccessful,
          responseMessage: body.responseMessage,
          bankCount: body.responseBody.length,
        });

        const mapped: MonnifyBank[] = body.responseBody
          .filter(
            (b): b is Record<string, unknown> =>
              Boolean(b) &&
              typeof b === 'object' &&
              typeof (b as Record<string, unknown>).code === 'string' &&
              typeof (b as Record<string, unknown>).name === 'string'
          )
          .map((b) => ({
            code: String(b.code).trim(),
            name: String(b.name).trim(),
            ussdTemplate:
              typeof b.ussdTemplate === 'string' ? b.ussdTemplate : null,
            baseUssdCode:
              typeof b.baseUssdCode === 'string' ? b.baseUssdCode : null,
            transferUssdTemplate:
              typeof b.transferUssdTemplate === 'string'
                ? b.transferUssdTemplate
                : null,
          }));

        if (mapped.length > 0) {
          cachedBanks = {
            banks: mapped,
            expiresAtMs: getNow() + 10 * 60 * 1000,
            source,
          };
          return {
            banks: mapped,
            source,
          };
        }
      } else {
        console.error('[Monnify /api/v1/banks error]', {
          baseUrl: auth.baseUrl,
          httpStatus: res.status,
          response: body ?? rawText,
        });
        return {
          code: 'MONNIFY_BANKS_FAILED',
          error:
            (typeof body?.responseMessage === 'string' && body.responseMessage.trim()) ||
            `Monnify banks fetch failed (HTTP ${res.status}).`,
          banks: SUPPORTED_MONNIFY_BANKS,
          source: 'catalog',
        };
      }
    } catch (err) {
      console.error('[Monnify /api/v1/banks network error]', err);
    }

    return {
      banks: SUPPORTED_MONNIFY_BANKS,
      source: 'catalog',
    };
  }

  async function getBanks(): Promise<MonnifyServiceResult<MonnifyBank[]>> {
    const [monnifyResult, logoEntries] = await Promise.all([
      getMonnifyBanksRaw(),
      getLogoEntries(),
    ]);

    const mergedBanks = mergeBankLogos(monnifyResult.banks, logoEntries);

    return {
      ok: true,
      status: 200,
      ...(monnifyResult.code ? {code: monnifyResult.code} : {}),
      ...(monnifyResult.error ? {error: monnifyResult.error} : {}),
      data: mergedBanks,
      source: monnifyResult.source,
    };
  }

  async function validateBankAccount(
    rawAccountNumber: string,
    rawBankCode: string
  ): Promise<MonnifyServiceResult<MonnifyValidatedAccount>> {
    // Validate 10-digit account format & 3-6 digit bank code without rejecting
    // valid Monnify bank codes that are absent from the static catalog on serverless cold starts.
    const formatCheck = validateEnquiryInput(rawAccountNumber, rawBankCode, []);
    if (!formatCheck.ok) {
      return {
        ok: false,
        status: 400,
        code: formatCheck.code,
        error: formatCheck.error,
      };
    }

    let knownBanks = cachedBanks?.banks ?? SUPPORTED_MONNIFY_BANKS;
    if (
      !cachedBanks &&
      !SUPPORTED_MONNIFY_BANKS.some((b) => b.code === formatCheck.bankCode)
    ) {
      const banksResult = await getMonnifyBanksRaw();
      if (banksResult.source !== 'catalog' && banksResult.banks.length > 0) {
        knownBanks = banksResult.banks;
        const listCheck = validateEnquiryInput(
          formatCheck.accountNumber,
          formatCheck.bankCode,
          knownBanks
        );
        if (!listCheck.ok) {
          return {
            ok: false,
            status: 400,
            code: listCheck.code,
            error: listCheck.error,
          };
        }
      }
    }

    let auth = await authenticate();
    if (!auth.ok || !auth.token || !auth.baseUrl) {
      return {
        ok: false,
        status: auth.status,
        code: auth.code,
        error: auth.error,
      };
    }

    const source =
      auth.baseUrl === MONNIFY_LIVE_BASE_URL
        ? 'monnify_live'
        : 'monnify_sandbox';

    const url = new URL(
      '/api/v2/disbursements/account/validate',
      auth.baseUrl
    );
    url.searchParams.set('accountNumber', formatCheck.accountNumber);
    url.searchParams.set('bankCode', formatCheck.bankCode);

    const runRequest = async (token: string) =>
      fetchFn(url.toString(), {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

    try {
      let res = await runRequest(auth.token);

      if (res.status === 401) {
        console.warn(
          '[Monnify /api/v2/disbursements/account/validate] 401 received — refreshing expired token'
        );
        cachedToken = null;
        auth = await authenticate(true);
        if (!auth.ok || !auth.token) {
          return {
            ok: false,
            status: auth.status,
            code: auth.code,
            error: auth.error,
          };
        }
        res = await runRequest(auth.token);
      }

      const {rawText, body} = await parseResponseBody(res);

      console.error('[Monnify /api/v2/disbursements/account/validate response]', {
        baseUrl: auth.baseUrl,
        httpStatus: res.status,
        accountNumber: formatCheck.accountNumber,
        bankCode: formatCheck.bankCode,
        response: body ?? rawText,
      });

      const matchedBank =
        knownBanks.find((b) => b.code === formatCheck.bankCode) ??
        SUPPORTED_MONNIFY_BANKS.find((b) => b.code === formatCheck.bankCode);
      const extracted = extractMonnifyAccountDetails(body, matchedBank?.name);
      if (res.ok && extracted) {
        return {
          ok: true,
          status: 200,
          data: extracted,
          source,
        };
      }

      if (res.status === 401) {
        return {
          ok: false,
          status: 401,
          code: 'MONNIFY_TOKEN_EXPIRED',
          error:
            (typeof body?.responseMessage === 'string' && body.responseMessage.trim()) ||
            'Monnify access token expired or was rejected after refresh.',
        };
      }

      const apiMessage =
        typeof body?.responseMessage === 'string' && body.responseMessage.trim()
          ? body.responseMessage.trim()
          : typeof body?.error === 'string' && body.error.trim()
            ? body.error.trim()
            : typeof body?.message === 'string' && body.message.trim()
              ? body.message.trim()
              : rawText && !rawText.trim().startsWith('<')
                ? `Monnify HTTP ${res.status}: ${rawText.trim().slice(0, 240)}`
                : `Monnify account validation failed (HTTP ${res.status}).`;

      const isInvalidAccount =
        res.status === 404 ||
        res.status === 400 ||
        res.status === 422 ||
        body?.requestSuccessful === false;

      const status =
        res.status >= 400 && res.status < 500
          ? res.status === 403
            ? 502
            : res.status
          : 502;

      return {
        ok: false,
        status,
        code: isInvalidAccount ? 'ACCOUNT_NOT_FOUND' : 'MONNIFY_API_ERROR',
        error: apiMessage,
      };
    } catch (err) {
      console.error(
        '[Monnify /api/v2/disbursements/account/validate network error]',
        err
      );
      const isTimeout =
        err instanceof Error &&
        (err.name === 'TimeoutError' || err.name === 'AbortError');
      return {
        ok: false,
        status: isTimeout ? 504 : 502,
        code: isTimeout ? 'MONNIFY_TIMEOUT' : 'MONNIFY_NETWORK_ERROR',
        error: isTimeout
          ? 'Request to Monnify API timed out. Please try again.'
          : 'Network failure while reaching Monnify API.',
      };
    }
  }

  return {
    getBanks,
    validateBankAccount,
  };
}
