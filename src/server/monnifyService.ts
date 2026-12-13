export const MONNIFY_SANDBOX_BASE_URL = 'https://sandbox.monnify.com';

export interface MonnifyBank {
  code: string;
  name: string;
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
  source?: 'monnify_sandbox' | 'catalog';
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
  payload: unknown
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
  const bankName = typeof r.bankName === 'string' ? r.bankName.trim() : '';

  if (!accountName || !accountNumber || !bankCode) {
    return null;
  }

  return {
    accountName,
    accountNumber,
    bankCode,
    bankName: bankName || 'Verified Bank',
  };
}

export interface MonnifyClientOptions {
  apiKey?: string;
  secretKey?: string;
  fetchImpl?: typeof fetch;
  nowMs?: () => number;
  timeoutMs?: number;
}

export function createMonnifyClient(options: MonnifyClientOptions = {}) {
  const fetchFn = options.fetchImpl ?? fetch;
  const getNow = options.nowMs ?? (() => Date.now());
  const timeoutMs = options.timeoutMs ?? 12000;

  let cachedToken: {token: string; expiresAtMs: number} | null = null;
  let cachedBanks: {banks: MonnifyBank[]; expiresAtMs: number} | null = null;

  const getCredentials = () => {
    const apiKey = (options.apiKey ?? process.env.MONNIFY_API_KEY ?? '').trim();
    const secretKey = (
      options.secretKey ??
      process.env.MONNIFY_SECRET_KEY ??
      ''
    ).trim();
    return {apiKey, secretKey};
  };

  async function authenticate(forceRefresh = false): Promise<{
    ok: boolean;
    token?: string;
    status: number;
    code?: string;
    error?: string;
  }> {
    const {apiKey, secretKey} = getCredentials();
    if (!apiKey || !secretKey) {
      return {
        ok: false,
        status: 503,
        code: 'MONNIFY_CREDENTIALS_MISSING',
        error:
          'Monnify sandbox credentials (MONNIFY_API_KEY and MONNIFY_SECRET_KEY) are not configured on the server.',
      };
    }

    if (!forceRefresh && cachedToken && getNow() < cachedToken.expiresAtMs) {
      return {ok: true, status: 200, token: cachedToken.token};
    }

    const encoded = Buffer.from(`${apiKey}:${secretKey}`).toString('base64');
    try {
      const res = await fetchFn(`${MONNIFY_SANDBOX_BASE_URL}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${encoded}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      const body = (await res.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;

      if (!res.ok || body?.requestSuccessful !== true) {
        const msg =
          typeof body?.responseMessage === 'string'
            ? body.responseMessage
            : `Monnify sandbox authentication failed (HTTP ${res.status}).`;
        return {
          ok: false,
          status: res.status === 401 || res.status === 403 ? 502 : 502,
          code: 'MONNIFY_AUTH_FAILED',
          error: msg,
        };
      }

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
          error: 'Monnify sandbox authentication did not return an access token.',
        };
      }

      cachedToken = {
        token: accessToken,
        expiresAtMs: getNow() + (expiresIn - 60) * 1000,
      };

      return {ok: true, status: 200, token: accessToken};
    } catch (err) {
      const isTimeout =
        err instanceof Error &&
        (err.name === 'TimeoutError' || err.name === 'AbortError');
      return {
        ok: false,
        status: isTimeout ? 504 : 502,
        code: isTimeout ? 'MONNIFY_TIMEOUT' : 'MONNIFY_NETWORK_ERROR',
        error: isTimeout
          ? 'Timed out while authenticating with Monnify Sandbox.'
          : 'Network error while connecting to Monnify Sandbox authentication.',
      };
    }
  }

  async function getBanks(): Promise<MonnifyServiceResult<MonnifyBank[]>> {
    if (cachedBanks && getNow() < cachedBanks.expiresAtMs) {
      return {
        ok: true,
        status: 200,
        data: cachedBanks.banks,
        source: 'monnify_sandbox',
      };
    }

    const auth = await authenticate();
    if (!auth.ok || !auth.token) {
      return {
        ok: true,
        status: 200,
        data: SUPPORTED_MONNIFY_BANKS,
        source: 'catalog',
      };
    }

    try {
      const res = await fetchFn(`${MONNIFY_SANDBOX_BASE_URL}/api/v1/banks`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${auth.token}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      const body = (await res.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;

      if (res.ok && body?.requestSuccessful === true && Array.isArray(body.responseBody)) {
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
          cachedBanks = {banks: mapped, expiresAtMs: getNow() + 10 * 60 * 1000};
          return {
            ok: true,
            status: 200,
            data: mapped,
            source: 'monnify_sandbox',
          };
        }
      }
    } catch {
      // Fallback safely to static Monnify bank code catalog
    }

    return {
      ok: true,
      status: 200,
      data: SUPPORTED_MONNIFY_BANKS,
      source: 'catalog',
    };
  }

  async function validateBankAccount(
    rawAccountNumber: string,
    rawBankCode: string
  ): Promise<MonnifyServiceResult<MonnifyValidatedAccount>> {
    const knownBanks = cachedBanks?.banks ?? SUPPORTED_MONNIFY_BANKS;
    const inputCheck = validateEnquiryInput(
      rawAccountNumber,
      rawBankCode,
      knownBanks
    );
    if (!inputCheck.ok) {
      return {
        ok: false,
        status: 400,
        code: inputCheck.code,
        error: inputCheck.error,
      };
    }

    let auth = await authenticate();
    if (!auth.ok || !auth.token) {
      return {
        ok: false,
        status: auth.status,
        code: auth.code,
        error: auth.error,
      };
    }

    const url = new URL(
      '/api/v2/disbursements/account/validate',
      MONNIFY_SANDBOX_BASE_URL
    );
    url.searchParams.set('accountNumber', inputCheck.accountNumber);
    url.searchParams.set('bankCode', inputCheck.bankCode);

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

      const body = (await res.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;

      const extracted = extractMonnifyAccountDetails(body);
      if (res.ok && extracted) {
        return {
          ok: true,
          status: 200,
          data: extracted,
          source: 'monnify_sandbox',
        };
      }

      const apiMessage =
        typeof body?.responseMessage === 'string' && body.responseMessage.trim()
          ? body.responseMessage.trim()
          : `Monnify account validation failed (HTTP ${res.status}).`;

      const status =
        res.status >= 400 && res.status < 500
          ? res.status === 401 || res.status === 403
            ? 502
            : res.status
          : 502;

      return {
        ok: false,
        status,
        code:
          res.status === 404 || res.status === 400 || res.status === 422
            ? 'ACCOUNT_NOT_FOUND'
            : 'MONNIFY_API_ERROR',
        error: apiMessage,
      };
    } catch (err) {
      const isTimeout =
        err instanceof Error &&
        (err.name === 'TimeoutError' || err.name === 'AbortError');
      return {
        ok: false,
        status: isTimeout ? 504 : 502,
        code: isTimeout ? 'MONNIFY_TIMEOUT' : 'MONNIFY_NETWORK_ERROR',
        error: isTimeout
          ? 'Request to Monnify Sandbox timed out. Please try again.'
          : 'Unable to reach Monnify Sandbox API due to a network error.',
      };
    }
  }

  return {
    getBanks,
    validateBankAccount,
  };
}
