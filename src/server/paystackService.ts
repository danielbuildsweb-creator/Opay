import {
  fetchNigerianBankLogos,
  mergeBankLogos,
  type NigerianBankLogoEntry,
} from './bankLogos.ts';

export const PAYSTACK_BASE_URL = 'https://api.paystack.co';

function summarizeNonJsonResponse(rawText: string, httpStatus: number): string {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return `HTTP ${httpStatus}`;
  }
  if (trimmed.startsWith('<')) {
    const titleMatch = trimmed.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch?.[1]?.trim()) {
      return titleMatch[1].trim();
    }
    return `HTTP ${httpStatus} HTML error response`;
  }
  return trimmed.slice(0, 240);
}

export interface PaystackBank {
  code: string;
  name: string;
  logo?: string | null;
}

export interface PaystackValidatedAccount {
  accountName: string;
  accountNumber: string;
  bankCode: string;
  bankName: string;
}

export interface PaystackServiceResult<T> {
  ok: boolean;
  status: number;
  httpStatus?: number;
  provider?: 'paystack';
  requestUrl?: string;
  code?: string;
  error?: string;
  responseMessage?: string;
  rawResponse?: unknown;
  data?: T;
  source?: 'paystack_test' | 'paystack_live';
  opayBankCode?: string;
  opayBankName?: string;
}

export function isExplicitAccountNotFoundMessage(message: unknown): boolean {
  if (typeof message !== 'string') return false;
  const trimmed = message.trim();
  if (!trimmed) return false;
  return /\b(could\s*not\s*resolve\s*account(\s*name|\s*number)?|unable\s*to\s*resolve\s*account(\s*name|\s*number)?|account\s*(number\s*)?(could\s*not\s*be\s*resolved|not\s*found|does\s*not\s*exist|doesn'?t\s*exist|is\s*invalid|not\s*active|inactive)|invalid\s*account(\s*number)?|no\s*(matching\s*)?account\s*found)\b/i.test(
    trimmed
  );
}

export function findOpayBankInList(banks: PaystackBank[]): PaystackBank | null {
  const matches = banks.filter(
    (b) =>
      typeof b.name === 'string' &&
      (b.name.toLowerCase().includes('opay') || b.name.toLowerCase().includes('paycom'))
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

  if (!/^[A-Za-z0-9]{2,12}$/.test(bankCode)) {
    return {
      ok: false,
      code: 'UNSUPPORTED_BANK',
      error: 'Please select a valid supported bank code.',
    };
  }

  return {ok: true, accountNumber, bankCode};
}

export function extractPaystackAccountDetails(
  payload: unknown,
  fallbackBankCode: string,
  fallbackBankName?: string
): PaystackValidatedAccount | null {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  if (root.status !== true) return null;

  const data = root.data;
  if (!data || typeof data !== 'object') return null;
  const r = data as Record<string, unknown>;

  const accountName = typeof r.account_name === 'string' ? r.account_name.trim() : '';
  const accountNumber =
    typeof r.account_number === 'string' ? r.account_number.trim() : '';
  const bankCode =
    typeof r.bank_code === 'string' && r.bank_code.trim()
      ? r.bank_code.trim()
      : fallbackBankCode;
  const rawBankName =
    typeof r.bank_name === 'string' ? r.bank_name.trim() : '';
  const bankName =
    rawBankName ||
    (typeof fallbackBankName === 'string' && fallbackBankName.trim()
      ? fallbackBankName.trim()
      : '');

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

export interface PaystackClientOptions {
  secretKey?: string;
  fetchImpl?: typeof fetch;
  logoFetchImpl?: typeof fetch;
  nowMs?: () => number;
  timeoutMs?: number;
  retryDelayMs?: number;
}

export function createPaystackClient(options: PaystackClientOptions = {}) {
  const fetchFn = options.fetchImpl ?? fetch;
  const logoFetchFn = options.logoFetchImpl ?? fetchFn;
  const getNow = options.nowMs ?? (() => Date.now());
  const timeoutMs = options.timeoutMs ?? 12000;
  const retryDelayMs = options.retryDelayMs ?? (options.fetchImpl ? 0 : 200);

  let cachedBanks: {
    banks: PaystackBank[];
    expiresAtMs: number;
    source: 'paystack_test' | 'paystack_live';
  } | null = null;
  let cachedOpayBank: {
    code: string;
    name: string;
    expiresAtMs: number;
  } | null = null;
  let cachedLogos: {
    entries: NigerianBankLogoEntry[];
    expiresAtMs: number;
  } | null = null;

  const getSecretKey = (): string =>
    (options.secretKey ?? process.env.PAYSTACK_SECRET_KEY ?? '').trim();

  const getEnvironmentSource = (secretKey: string): 'paystack_test' | 'paystack_live' =>
    secretKey.startsWith('sk_live_') ? 'paystack_live' : 'paystack_test';

  const waitRetry = async () => {
    if (retryDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  };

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

  async function getPaystackBanksRaw(): Promise<{
    ok: boolean;
    status: number;
    banks: PaystackBank[];
    source?: 'paystack_test' | 'paystack_live';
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

    const secretKey = getSecretKey();
    if (!secretKey) {
      console.warn('[Paystack Config Warning] Missing PAYSTACK_SECRET_KEY');
      return {
        ok: false,
        status: 503,
        code: 'PAYSTACK_CREDENTIALS_MISSING',
        error: 'Paystack secret key (PAYSTACK_SECRET_KEY) is not configured on the server.',
        banks: [],
      };
    }

    const source = getEnvironmentSource(secretKey);
    const banksUrl = `${PAYSTACK_BASE_URL}/bank?country=nigeria&perPage=200`;

    const doFetchBanks = () =>
      fetchFn(banksUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

    try {
      let res = await doFetchBanks();
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        await waitRetry();
        res = await doFetchBanks();
      }

      const {rawText, body} = await parseResponseBody(res);

      if (res.ok && body?.status === true && Array.isArray(body.data)) {
        const seen = new Set<string>();
        const mapped: PaystackBank[] = [];

        for (const item of body.data) {
          if (!item || typeof item !== 'object') continue;
          const record = item as Record<string, unknown>;
          if (record.is_deleted === true || record.active === false) continue;
          if (typeof record.code !== 'string' || typeof record.name !== 'string') continue;

          const code = record.code.trim();
          const name = record.name.trim();
          if (!code || !name) continue;

          const dedupeKey = `${code}::${name.toLowerCase()}`;
          if (seen.has(dedupeKey)) continue;
          seen.add(dedupeKey);

          mapped.push({code, name});
        }

        console.log('[Paystack GET /bank response]', {
          url: banksUrl,
          httpStatus: res.status,
          status: body.status,
          message: body.message,
          bankCount: mapped.length,
        });

        if (mapped.length > 0) {
          cachedBanks = {
            banks: mapped,
            expiresAtMs: getNow() + 10 * 60 * 1000,
            source,
          };
          const opayBank = findOpayBankInList(mapped);
          if (opayBank) {
            cachedOpayBank = {
              code: opayBank.code,
              name: opayBank.name,
              expiresAtMs: getNow() + 10 * 60 * 1000,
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
        const safeRaw = summarizeNonJsonResponse(rawText, res.status);
        console.warn('[Paystack GET /bank warning]', {
          url: banksUrl,
          httpStatus: res.status,
          response: body ?? safeRaw,
        });

        const isWrongKey = res.status === 401 || res.status === 403;
        const isUnavailable =
          res.status === 502 || res.status === 503 || res.status === 504;
        const paystackMsg =
          typeof body?.message === 'string' && body.message.trim()
            ? body.message.trim()
            : rawText && !rawText.trim().startsWith('<')
              ? rawText.trim().slice(0, 240)
              : `Paystack bank fetch failed (HTTP ${res.status}).`;

        return {
          ok: false,
          status: isWrongKey ? 401 : res.status >= 400 ? res.status : 502,
          code: isWrongKey
            ? 'PAYSTACK_INVALID_CREDENTIALS'
            : isUnavailable
              ? 'PAYSTACK_SERVICE_UNAVAILABLE'
              : 'PAYSTACK_BANKS_FAILED',
          error: isWrongKey
            ? `Invalid Paystack secret key (PAYSTACK_SECRET_KEY): ${paystackMsg}`
            : paystackMsg,
          banks: [],
        };
      }
    } catch (err) {
      console.warn('[Paystack GET /bank network error]', err);
      const isTimeout =
        err instanceof Error &&
        (err.name === 'TimeoutError' || err.name === 'AbortError');
      return {
        ok: false,
        status: isTimeout ? 504 : 502,
        code: isTimeout ? 'PAYSTACK_TIMEOUT' : 'PAYSTACK_NETWORK_ERROR',
        error: isTimeout
          ? 'Network timeout while fetching banks from Paystack.'
          : 'Network failure while fetching banks from Paystack.',
        banks: [],
      };
    }

    return {
      ok: false,
      status: 502,
      code: 'PAYSTACK_BANKS_FAILED',
      error: 'Paystack GET /bank returned an empty bank list.',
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
    if (cachedOpayBank && getNow() < cachedOpayBank.expiresAtMs) {
      return {
        ok: true,
        bankCode: cachedOpayBank.code,
        bankName: cachedOpayBank.name,
      };
    }

    const banksResult = await getPaystackBanksRaw();
    if (!banksResult.ok) {
      return {
        ok: false,
        status: banksResult.status,
        code: banksResult.code ?? 'PAYSTACK_BANKS_FAILED',
        error:
          banksResult.error ??
          'Unable to fetch bank list from Paystack to resolve the OPay bank code.',
      };
    }

    const opayBank = findOpayBankInList(banksResult.banks);
    if (!opayBank) {
      return {
        ok: false,
        status: 404,
        code: 'OPAY_BANK_CODE_NOT_FOUND',
        error: 'Could not find an OPay entry in Paystack GET /bank.',
      };
    }

    cachedOpayBank = {
      code: opayBank.code,
      name: opayBank.name,
      expiresAtMs: getNow() + 10 * 60 * 1000,
    };

    console.log('[Paystack OPay bank resolved from /bank]', {
      bankCode: opayBank.code,
      bankName: opayBank.name,
    });

    return {
      ok: true,
      bankCode: opayBank.code,
      bankName: opayBank.name,
    };
  }

  async function getBanks(): Promise<PaystackServiceResult<PaystackBank[]>> {
    const [paystackResult, logoEntries] = await Promise.all([
      getPaystackBanksRaw(),
      getLogoEntries(),
    ]);

    if (!paystackResult.ok) {
      return {
        ok: false,
        status: paystackResult.status,
        code: paystackResult.code ?? 'PAYSTACK_BANKS_FAILED',
        error:
          paystackResult.error ?? 'Failed to load bank list from Paystack.',
        data: [],
      };
    }

    const mergedBanks = mergeBankLogos(paystackResult.banks, logoEntries);
    const opayBank = findOpayBankInList(mergedBanks);

    return {
      ok: true,
      status: 200,
      data: mergedBanks,
      source: paystackResult.source,
      ...(opayBank ? {opayBankCode: opayBank.code, opayBankName: opayBank.name} : {}),
    };
  }

  async function validateBankAccount(
    rawAccountNumber: string,
    rawBankCode: string,
    validateOptions?: {opayOnly?: boolean}
  ): Promise<PaystackServiceResult<PaystackValidatedAccount>> {
    const secretKey = getSecretKey();
    if (!secretKey) {
      console.warn('[Paystack Config Warning] Missing PAYSTACK_SECRET_KEY');
      return {
        ok: false,
        status: 503,
        provider: 'paystack',
        code: 'PAYSTACK_CREDENTIALS_MISSING',
        error:
          'Paystack secret key (PAYSTACK_SECRET_KEY) is not configured on the server.',
      };
    }

    const source = getEnvironmentSource(secretKey);

    let targetBankCode = typeof rawBankCode === 'string' ? rawBankCode.trim() : '';
    let resolvedOpayName: string | undefined;

    if (validateOptions?.opayOnly || !targetBankCode) {
      const opayRes = await resolveOpayBankCode();
      if (!opayRes.ok) {
        return {
          ok: false,
          status: opayRes.status,
          provider: 'paystack',
          source,
          code: opayRes.code,
          error: opayRes.error,
        };
      }
      targetBankCode = opayRes.bankCode;
      resolvedOpayName = opayRes.bankName;
    }

    const formatCheck = validateEnquiryInput(rawAccountNumber, targetBankCode);
    if (!formatCheck.ok) {
      return {
        ok: false,
        status: 400,
        provider: 'paystack',
        source,
        code: formatCheck.code,
        error: formatCheck.error,
      };
    }

    let knownBanks = cachedBanks?.banks ?? [];
    if (!cachedBanks) {
      const banksResult = await getPaystackBanksRaw();
      if (banksResult.ok && banksResult.banks.length > 0) {
        knownBanks = banksResult.banks;
      }
    }

    const matchedKnownBank = knownBanks.find(
      (b) => b.code === formatCheck.bankCode
    );
    const bankName =
      resolvedOpayName ??
      matchedKnownBank?.name ??
      `Bank (${formatCheck.bankCode})`;

    const url = new URL('/bank/resolve', PAYSTACK_BASE_URL);
    url.searchParams.set('account_number', formatCheck.accountNumber);
    url.searchParams.set('bank_code', formatCheck.bankCode);
    const requestUrl = url.toString();

    console.log('[Paystack GET /bank/resolve request]', {
      source: 'paystack',
      environment: source,
      method: 'GET',
      url: requestUrl,
      bankCode: formatCheck.bankCode,
      bankName,
      accountNumber: formatCheck.accountNumber,
    });

    const runRequest = () =>
      fetchFn(requestUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

    try {
      let res = await runRequest();
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        await waitRetry();
        res = await runRequest();
      }

      const {rawText, body} = await parseResponseBody(res);
      const safeRaw = summarizeNonJsonResponse(rawText, res.status);

      console.log('[Paystack GET /bank/resolve response]', {
        source: 'paystack',
        environment: source,
        method: 'GET',
        url: requestUrl,
        bankCode: formatCheck.bankCode,
        bankName,
        accountNumber: formatCheck.accountNumber,
        httpStatus: res.status,
        rawResponse: body ?? safeRaw,
      });

      const extracted = extractPaystackAccountDetails(
        body,
        formatCheck.bankCode,
        bankName
      );
      if (res.ok && extracted) {
        return {
          ok: true,
          status: 200,
          httpStatus: res.status,
          provider: 'paystack',
          requestUrl,
          data: extracted,
          source,
        };
      }

      const paystackMessage =
        typeof body?.message === 'string' && body.message.trim()
          ? body.message.trim()
          : typeof body?.error === 'string' && body.error.trim()
            ? body.error.trim()
            : rawText && !rawText.trim().startsWith('<')
              ? rawText.trim().slice(0, 240)
              : `Paystack returned HTTP ${res.status}.`;

      console.warn('[Paystack GET /bank/resolve error]', {
        source: 'paystack',
        environment: source,
        url: requestUrl,
        httpStatus: res.status,
        response: body ?? safeRaw,
      });

      // Only return ACCOUNT_NOT_FOUND when Paystack explicitly says the account cannot be resolved.
      if (isExplicitAccountNotFoundMessage(paystackMessage)) {
        return {
          ok: false,
          status: res.status >= 400 ? res.status : 404,
          httpStatus: res.status,
          provider: 'paystack',
          requestUrl,
          source,
          code: 'ACCOUNT_NOT_FOUND',
          responseMessage: paystackMessage,
          error: `Account not found at ${bankName}.`,
          rawResponse: body ?? safeRaw,
        };
      }

      const isWrongKey = res.status === 401 || res.status === 403;
      const isRateLimited = res.status === 429;
      const isUnavailable =
        res.status === 502 || res.status === 503 || res.status === 504;

      const errorCode = isWrongKey
        ? 'PAYSTACK_INVALID_CREDENTIALS'
        : isRateLimited
          ? 'PAYSTACK_RATE_LIMITED'
          : isUnavailable
            ? 'PAYSTACK_SERVICE_UNAVAILABLE'
            : 'PAYSTACK_API_ERROR';

      return {
        ok: false,
        status: res.status >= 400 ? res.status : 502,
        httpStatus: res.status,
        provider: 'paystack',
        requestUrl,
        source,
        code: errorCode,
        responseMessage: paystackMessage,
        error: `${paystackMessage} (HTTP ${res.status})`,
        rawResponse: body ?? safeRaw,
      };
    } catch (err) {
      console.warn('[Paystack GET /bank/resolve network error]', {
        source: 'paystack',
        environment: source,
        url: requestUrl,
        bankCode: formatCheck.bankCode,
        accountNumber: formatCheck.accountNumber,
        err,
      });
      const isTimeout =
        err instanceof Error &&
        (err.name === 'TimeoutError' || err.name === 'AbortError');
      return {
        ok: false,
        status: isTimeout ? 504 : 502,
        provider: 'paystack',
        requestUrl,
        source,
        code: isTimeout ? 'PAYSTACK_TIMEOUT' : 'PAYSTACK_NETWORK_ERROR',
        error: isTimeout
          ? 'Request to Paystack timed out, try again.'
          : 'Network error, try again.',
      };
    }
  }

  return {
    getBanks,
    resolveOpayBankCode,
    validateBankAccount,
  };
}
