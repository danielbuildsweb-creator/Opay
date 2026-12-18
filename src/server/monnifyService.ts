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
  httpStatus?: number;
  provider?: 'monnify';
  requestUrl?: string;
  code?: string;
  error?: string;
  responseMessage?: string;
  monnifyResponseCode?: string;
  rawResponse?: unknown;
  data?: T;
  source?: 'monnify_sandbox' | 'monnify_live';
  opayBankCode?: string;
  opayBankName?: string;
}

export function isExplicitAccountNotFoundMessage(message: unknown): boolean {
  if (typeof message !== 'string') return false;
  const trimmed = message.trim();
  if (!trimmed) return false;
  return /\b(account\s*(number\s*)?(not\s*found|does\s*not\s*exist|doesn'?t\s*exist|is\s*invalid|not\s*active|inactive)|invalid\s*account(\s*number)?|no\s*(matching\s*)?account\s*found|could\s*not\s*resolve\s*account\s*name)\b/i.test(
    trimmed
  );
}

export function findOpayBankInList(banks: MonnifyBank[]): MonnifyBank | null {
  const matches = banks.filter(
    (b) => typeof b.name === 'string' && b.name.toLowerCase().includes('opay')
  );
  if (matches.length === 0) return null;
  const exact = matches.find((b) => b.name.trim().toLowerCase() === 'opay');
  if (exact) return exact;
  const prefix = matches.find((b) => b.name.trim().toLowerCase().startsWith('opay'));
  return prefix ?? matches[0];
}

export function validateEnquiryInput(
  rawAccountNumber: unknown,
  rawBankCode: unknown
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
    baseUrl: string;
  } | null = null;
  let cachedOpayBank: {
    code: string;
    name: string;
    expiresAtMs: number;
    baseUrl: string;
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
    ok: boolean;
    status: number;
    banks: MonnifyBank[];
    source?: 'monnify_sandbox' | 'monnify_live';
    code?: string;
    error?: string;
  }> {
    if (cachedBanks && getNow() < cachedBanks.expiresAtMs) {
      return {
        ok: true,
        status: 200,
        banks: cachedBanks.banks,
        source: cachedBanks.source,
      };
    }

    const auth = await authenticate();
    if (!auth.ok || !auth.token || !auth.baseUrl) {
      return {
        ok: false,
        status: auth.status,
        code: auth.code,
        error: auth.error,
        banks: [],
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
          const moniepointMatches = mapped.filter(
            (b) =>
              typeof b.name === 'string' &&
              /moniepoint|monie\s*point/i.test(b.name)
          );
          console.log('[Monnify Moniepoint banks in GET /api/v1/banks]', moniepointMatches);

          cachedBanks = {
            banks: mapped,
            expiresAtMs: getNow() + 10 * 60 * 1000,
            source,
            baseUrl: auth.baseUrl,
          };
          const opayBank = findOpayBankInList(mapped);
          if (opayBank) {
            cachedOpayBank = {
              code: opayBank.code,
              name: opayBank.name,
              expiresAtMs: getNow() + 10 * 60 * 1000,
              baseUrl: auth.baseUrl,
            };
          }
          return {
            ok: true,
            status: 200,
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
          ok: false,
          status: res.status >= 400 ? res.status : 502,
          code: 'MONNIFY_BANKS_FAILED',
          error:
            (typeof body?.responseMessage === 'string' && body.responseMessage.trim()) ||
            `Monnify banks fetch failed (HTTP ${res.status}).`,
          banks: [],
        };
      }
    } catch (err) {
      console.error('[Monnify /api/v1/banks network error]', err);
      return {
        ok: false,
        status: 502,
        code: 'MONNIFY_NETWORK_ERROR',
        error: 'Network failure while fetching banks from Monnify.',
        banks: [],
      };
    }

    return {
      ok: false,
      status: 502,
      code: 'MONNIFY_BANKS_FAILED',
      error: 'Monnify GET /api/v1/banks returned an empty bank list.',
      banks: [],
    };
  }

  async function resolveOpayBankCode(): Promise<{
    ok: true;
    bankCode: string;
    bankName: string;
  } | {
    ok: false;
    status: number;
    code: string;
    error: string;
  }> {
    const baseInfo = getBaseUrlInfo();
    if (!baseInfo.ok) {
      return {
        ok: false,
        status: 500,
        code: 'MONNIFY_INVALID_BASE_URL',
        error: baseInfo.error,
      };
    }

    if (
      cachedOpayBank &&
      cachedOpayBank.baseUrl === baseInfo.baseUrl &&
      getNow() < cachedOpayBank.expiresAtMs
    ) {
      return {
        ok: true,
        bankCode: cachedOpayBank.code,
        bankName: cachedOpayBank.name,
      };
    }

    const banksResult = await getMonnifyBanksRaw();
    if (!banksResult.ok) {
      return {
        ok: false,
        status: banksResult.status,
        code: banksResult.code ?? 'MONNIFY_BANKS_FAILED',
        error:
          banksResult.error ??
          'Unable to fetch bank list from Monnify to resolve the OPay bank code.',
      };
    }

    const opayBank = findOpayBankInList(banksResult.banks);
    if (!opayBank) {
      return {
        ok: false,
        status: 404,
        code: 'OPAY_BANK_CODE_NOT_FOUND',
        error: 'Could not find an OPay entry in Monnify GET /api/v1/banks.',
      };
    }

    cachedOpayBank = {
      code: opayBank.code,
      name: opayBank.name,
      baseUrl: baseInfo.baseUrl,
      expiresAtMs: getNow() + 10 * 60 * 1000,
    };

    console.log('[Monnify OPay bank resolved from /api/v1/banks]', {
      bankCode: opayBank.code,
      bankName: opayBank.name,
    });

    return {
      ok: true,
      bankCode: opayBank.code,
      bankName: opayBank.name,
    };
  }

  async function getBanks(): Promise<MonnifyServiceResult<MonnifyBank[]>> {
    const [monnifyResult, logoEntries] = await Promise.all([
      getMonnifyBanksRaw(),
      getLogoEntries(),
    ]);

    if (!monnifyResult.ok) {
      return {
        ok: false,
        status: monnifyResult.status,
        code: monnifyResult.code ?? 'MONNIFY_BANKS_FAILED',
        error:
          monnifyResult.error ?? 'Failed to load bank list from Monnify.',
        data: [],
      };
    }

    const mergedBanks = mergeBankLogos(monnifyResult.banks, logoEntries);
    const opayBank = findOpayBankInList(mergedBanks);

    return {
      ok: true,
      status: 200,
      data: mergedBanks,
      source: monnifyResult.source,
      ...(opayBank ? {opayBankCode: opayBank.code, opayBankName: opayBank.name} : {}),
    };
  }

  async function validateBankAccount(
    rawAccountNumber: string,
    rawBankCode: string,
    validateOptions?: {opayOnly?: boolean}
  ): Promise<MonnifyServiceResult<MonnifyValidatedAccount>> {
    let targetBankCode = typeof rawBankCode === 'string' ? rawBankCode.trim() : '';
    let resolvedOpayName: string | undefined;

    if (validateOptions?.opayOnly || !targetBankCode) {
      const opayRes = await resolveOpayBankCode();
      if (!opayRes.ok) {
        return {
          ok: false,
          status: opayRes.status,
          code: opayRes.code,
          error: opayRes.error,
        };
      }
      targetBankCode = opayRes.bankCode;
      resolvedOpayName = opayRes.bankName;
    }

    // Validate 10-digit account format & 3-6 digit bank code
    const formatCheck = validateEnquiryInput(rawAccountNumber, targetBankCode);
    if (!formatCheck.ok) {
      return {
        ok: false,
        status: 400,
        code: formatCheck.code,
        error: formatCheck.error,
      };
    }

    let knownBanks = cachedBanks?.banks ?? [];
    if (!cachedBanks) {
      const banksResult = await getMonnifyBanksRaw();
      if (banksResult.ok && banksResult.banks.length > 0) {
        knownBanks = banksResult.banks;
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

    const matchedKnownBank = knownBanks.find(
      (b) => b.code === formatCheck.bankCode
    );
    const bankName =
      resolvedOpayName ??
      matchedKnownBank?.name ??
      `Bank (${formatCheck.bankCode})`;
    const isMoniepoint =
      /monie/i.test(bankName) || formatCheck.bankCode === '50515';

    const url = new URL(
      '/api/v2/disbursements/account/validate',
      auth.baseUrl
    );
    url.searchParams.set('accountNumber', formatCheck.accountNumber);
    url.searchParams.set('bankCode', formatCheck.bankCode);

    const requestUrl = url.toString();

    console.log('[Monnify /api/v2/disbursements/account/validate request]', {
      source: 'monnify',
      environment: source,
      method: 'GET',
      url: requestUrl,
      bankCode: formatCheck.bankCode,
      bankName,
      isMoniepoint,
      accountNumber: formatCheck.accountNumber,
    });

    const runRequest = async (token: string) =>
      fetchFn(requestUrl, {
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
            provider: 'monnify',
            requestUrl,
            source,
            code: auth.code,
            error: auth.error,
          };
        }
        res = await runRequest(auth.token);
      }

      const {rawText, body} = await parseResponseBody(res);

      console.error(
        '[Monnify /api/v2/disbursements/account/validate raw response]',
        {
          source: 'monnify',
          environment: source,
          method: 'GET',
          url: requestUrl,
          bankCode: formatCheck.bankCode,
          bankName,
          isMoniepoint,
          accountNumber: formatCheck.accountNumber,
          httpStatus: res.status,
          rawText,
          responseBody: body ?? rawText,
        }
      );

      const extracted = extractMonnifyAccountDetails(body, bankName);
      if (res.ok && extracted) {
        return {
          ok: true,
          status: 200,
          httpStatus: res.status,
          provider: 'monnify',
          requestUrl,
          data: extracted,
          source,
        };
      }

      // Token or authentication failure after refresh retry
      if (res.status === 401 || body?.responseCode === '401') {
        return {
          ok: false,
          status: 503,
          httpStatus: res.status,
          provider: 'monnify',
          requestUrl,
          source,
          code: 'SERVICE_UNAVAILABLE',
          error: 'Service unavailable, try again.',
          rawResponse: body ?? rawText,
        };
      }

      const monnifyMessage =
        typeof body?.responseMessage === 'string' && body.responseMessage.trim()
          ? body.responseMessage.trim()
          : typeof body?.error === 'string' && body.error.trim()
            ? body.error.trim()
            : rawText && !rawText.trim().startsWith('<')
              ? rawText.trim().slice(0, 240)
              : `Monnify returned HTTP ${res.status}.`;

      const monnifyResponseCode =
        typeof body?.responseCode === 'string' ? body.responseCode : undefined;

      // Only return ACCOUNT_NOT_FOUND when Monnify's own responseMessage
      // explicitly states that the account does not exist / is invalid.
      if (isExplicitAccountNotFoundMessage(body?.responseMessage)) {
        return {
          ok: false,
          status: res.status >= 400 ? res.status : 404,
          httpStatus: res.status,
          provider: 'monnify',
          requestUrl,
          source,
          code: 'ACCOUNT_NOT_FOUND',
          responseMessage: monnifyMessage,
          ...(monnifyResponseCode ? {monnifyResponseCode} : {}),
          error: `Account not found at ${bankName}.`,
          rawResponse: body ?? rawText,
        };
      }

      // For every other Monnify error, expose MONNIFY_API_ERROR with
      // Monnify's actual responseMessage and HTTP status so the real cause is visible.
      return {
        ok: false,
        status: res.status >= 400 ? res.status : 502,
        httpStatus: res.status,
        provider: 'monnify',
        requestUrl,
        source,
        code: 'MONNIFY_API_ERROR',
        responseMessage: monnifyMessage,
        ...(monnifyResponseCode ? {monnifyResponseCode} : {}),
        error: `${monnifyMessage} (HTTP ${res.status})`,
        rawResponse: body ?? rawText,
      };
    } catch (err) {
      console.error(
        '[Monnify /api/v2/disbursements/account/validate network error]',
        {
          source: 'monnify',
          environment: source,
          url: requestUrl,
          bankCode: formatCheck.bankCode,
          accountNumber: formatCheck.accountNumber,
          err,
        }
      );
      return {
        ok: false,
        status: 502,
        provider: 'monnify',
        requestUrl,
        source,
        code: 'MONNIFY_NETWORK_ERROR',
        error: 'Network error, try again.',
      };
    }
  }

  return {
    getBanks,
    resolveOpayBankCode,
    validateBankAccount,
  };
}
