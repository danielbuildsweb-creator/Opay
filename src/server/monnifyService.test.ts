import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMonnifyClient,
  extractMonnifyAccountDetails,
  MONNIFY_SANDBOX_BASE_URL,
  validateEnquiryInput,
} from './monnifyService';
import {mergeBankLogos, NIGERIAN_BANKS_LOGO_URL} from './bankLogos';

test('validateEnquiryInput rejects non-10-digit account numbers and unsupported banks', () => {
  const shortRes = validateEnquiryInput('012345', '058');
  assert.equal(shortRes.ok, false);
  if (!shortRes.ok) {
    assert.equal(shortRes.code, 'INVALID_ACCOUNT_FORMAT');
  }

  const badBankRes = validateEnquiryInput('0123456789', '12');
  assert.equal(badBankRes.ok, false);
  if (!badBankRes.ok) {
    assert.equal(badBankRes.code, 'UNSUPPORTED_BANK');
  }

  const validRes = validateEnquiryInput('0123456789', '058');
  assert.equal(validRes.ok, true);
});

test('extractMonnifyAccountDetails parses Monnify responseBody fields cleanly', () => {
  const extracted = extractMonnifyAccountDetails({
    requestSuccessful: true,
    responseMessage: 'success',
    responseCode: '0',
    responseBody: {
      accountNumber: '0123456789',
      accountName: 'JOHN DOE',
      bankCode: '058',
      bankName: 'Guaranty Trust Bank',
    },
  });
  assert.deepEqual(extracted, {
    accountName: 'JOHN DOE',
    accountNumber: '0123456789',
    bankCode: '058',
    bankName: 'Guaranty Trust Bank',
  });

  assert.equal(
    extractMonnifyAccountDetails({requestSuccessful: false, responseBody: {}}),
    null
  );
});

test('validateBankAccount fails honestly with 503 when sandbox credentials are missing', async () => {
  const client = createMonnifyClient({
    apiKey: '',
    secretKey: '',
    fetchImpl: async () => {
      throw new Error('fetch should not be called without credentials');
    },
  });

  const res = await client.validateBankAccount('0123456789', '058');
  assert.equal(res.ok, false);
  assert.equal(res.status, 503);
  assert.equal(res.code, 'MONNIFY_CREDENTIALS_MISSING');
  assert.equal(res.data, undefined);
});

test('validateBankAccount authenticates with Monnify sandbox and calls v2 validation endpoint', async () => {
  const calls: Array<{url: string; authHeader: string | null; method: string}> = [];

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      authHeader: headers.get('Authorization'),
      method: init?.method ?? 'GET',
    });

    if (url.endsWith('/api/v1/banks')) {
      return new Response(
        JSON.stringify({
          requestSuccessful: true,
          responseBody: [{code: '058', name: 'Guaranty Trust Bank'}],
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}}
      );
    }

    if (url === `${MONNIFY_SANDBOX_BASE_URL}/api/v1/auth/login`) {
      return new Response(
        JSON.stringify({
          requestSuccessful: true,
          responseMessage: 'success',
          responseBody: {
            accessToken: 'sandbox-jwt-token-123',
            expiresIn: 1800,
          },
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}}
      );
    }

    if (
      url ===
      `${MONNIFY_SANDBOX_BASE_URL}/api/v2/disbursements/account/validate?accountNumber=0123456789&bankCode=058`
    ) {
      return new Response(
        JSON.stringify({
          requestSuccessful: true,
          responseMessage: 'success',
          responseCode: '0',
          responseBody: {
            accountNumber: '0123456789',
            accountName: 'ADEOLA FIKAYO OGUNLEYE',
            bankCode: '058',
            bankName: 'Guaranty Trust Bank',
          },
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}}
      );
    }

    return new Response('Not Found', {status: 404});
  }) as typeof fetch;

  const client = createMonnifyClient({
    apiKey: 'MK_TEST_KEY',
    secretKey: 'MK_TEST_SECRET',
    fetchImpl: mockFetch,
  });

  const result = await client.validateBankAccount('0123456789', '058');
  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
  assert.equal(result.provider, 'monnify');
  assert.equal(
    result.requestUrl,
    `${MONNIFY_SANDBOX_BASE_URL}/api/v2/disbursements/account/validate?accountNumber=0123456789&bankCode=058`
  );
  assert.deepEqual(result.data, {
    accountName: 'ADEOLA FIKAYO OGUNLEYE',
    accountNumber: '0123456789',
    bankCode: '058',
    bankName: 'Guaranty Trust Bank',
  });

  assert.equal(calls.length, 3);
  assert.equal(
    calls[0].authHeader,
    `Basic ${Buffer.from('MK_TEST_KEY:MK_TEST_SECRET').toString('base64')}`
  );
  assert.equal(calls[1].authHeader, 'Bearer sandbox-jwt-token-123');

  // Second call reuses cached token & banks without hitting auth or banks again
  await client.validateBankAccount('0123456789', '058');
  assert.equal(calls.length, 4);
});

test('validateBankAccount handles invalid account responses and network errors accurately', async () => {
  const clientWithApiFail = createMonnifyClient({
    apiKey: 'MK_TEST_KEY',
    secretKey: 'MK_TEST_SECRET',
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/banks')) {
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: [{code: '058', name: 'Guaranty Trust Bank'}],
          }),
          {status: 200}
        );
      }
      if (url.endsWith('/api/v1/auth/login')) {
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: {accessToken: 'tok', expiresIn: 1800},
          }),
          {status: 200}
        );
      }
      return new Response(
        JSON.stringify({
          requestSuccessful: false,
          responseMessage: 'Could not resolve account name. Check details and try again.',
          responseCode: '99',
        }),
        {status: 422}
      );
    }) as typeof fetch,
  });

  const apiFailRes = await clientWithApiFail.validateBankAccount('0000000000', '058');
  assert.equal(apiFailRes.ok, false);
  assert.equal(apiFailRes.status, 422);
  assert.equal(apiFailRes.code, 'ACCOUNT_NOT_FOUND');
  assert.equal(apiFailRes.error, 'Account not found at Guaranty Trust Bank.');

  const clientWithNetFail = createMonnifyClient({
    apiKey: 'MK_TEST_KEY',
    secretKey: 'MK_TEST_SECRET',
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/login')) {
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: {accessToken: 'tok', expiresIn: 1800},
          }),
          {status: 200}
        );
      }
      throw new Error('ECONNRESET');
    }) as typeof fetch,
  });

  const netFailRes = await clientWithNetFail.validateBankAccount('0123456789', '058');
  assert.equal(netFailRes.ok, false);
  assert.equal(netFailRes.status, 502);
  assert.equal(netFailRes.code, 'MONNIFY_NETWORK_ERROR');
});

test('validateBankAccount detects wrong keys and handles expired token refresh or persistent 401', async () => {
  const wrongKeyClient = createMonnifyClient({
    apiKey: 'WRONG_KEY',
    secretKey: 'WRONG_SECRET',
    baseUrl: 'https://api.monnify.com',
    fetchImpl: (async (input: RequestInfo | URL) => {
      assert.equal(String(input), 'https://api.monnify.com/api/v1/auth/login');
      return new Response(
        JSON.stringify({
          requestSuccessful: false,
          responseMessage: 'Invalid credentials',
          responseCode: '99',
        }),
        {status: 401}
      );
    }) as typeof fetch,
  });

  const wrongRes = await wrongKeyClient.validateBankAccount('0123456789', '058');
  assert.equal(wrongRes.ok, false);
  assert.equal(wrongRes.status, 401);
  assert.equal(wrongRes.code, 'MONNIFY_INVALID_CREDENTIALS');
  assert.match(wrongRes.error ?? '', /Wrong Monnify API credentials/i);

  let authCalls = 0;
  let validateCalls = 0;
  const expiredTokenClient = createMonnifyClient({
    apiKey: 'MK_KEY',
    secretKey: 'MK_SECRET',
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/login')) {
        authCalls += 1;
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: {accessToken: `tok-${authCalls}`, expiresIn: 1800},
          }),
          {status: 200}
        );
      }
      if (url.endsWith('/api/v1/banks')) {
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: [{code: '058', name: 'GTBank'}],
          }),
          {status: 200}
        );
      }
      validateCalls += 1;
      if (validateCalls === 1) {
        return new Response(
          JSON.stringify({requestSuccessful: false, responseMessage: 'Token expired'}),
          {status: 401}
        );
      }
      return new Response(
        JSON.stringify({
          requestSuccessful: true,
          responseBody: {
            accountNumber: '0123456789',
            accountName: 'JOHN DOE',
            bankCode: '058',
            bankName: 'GTBank',
          },
        }),
        {status: 200}
      );
    }) as typeof fetch,
  });

  const refreshedRes = await expiredTokenClient.validateBankAccount('0123456789', '058');
  assert.equal(refreshedRes.ok, true);
  assert.equal(refreshedRes.data?.accountName, 'JOHN DOE');
  assert.equal(authCalls, 2);
  assert.equal(validateCalls, 2);
});

test('mergeBankLogos matches by bank code first, falls back to normalized name, and treats default-image.png as null', () => {
  const merged = mergeBankLogos(
    [
      {code: '044', name: 'Access Bank'},
      {code: '99958', name: 'Guaranty Trust Bank (GTBank)'},
      {code: '030', name: 'Heritage Bank'},
      {code: '50739', name: 'Goodnews Microfinance Bank'},
    ],
    [
      {
        code: '044',
        name: 'Access Bank Nigeria',
        logo: 'https://nigerianbanks.xyz/logo/access-bank.png',
      },
      {
        code: '058',
        name: 'Guaranty Trust Bank',
        logo: 'https://nigerianbanks.xyz/logo/guaranty-trust-bank.png',
      },
      {
        code: '50739',
        name: 'Goodnews Microfinance Bank',
        logo: 'https://nigerianbanks.xyz/logo/default-image.png',
      },
    ]
  );

  assert.equal(merged[0].logo, 'https://nigerianbanks.xyz/logo/access-bank.png');
  assert.equal(
    merged[1].logo,
    'https://nigerianbanks.xyz/logo/guaranty-trust-bank.png'
  );
  assert.equal(merged[2].logo, null);
  assert.equal(merged[3].logo, null);
});

test('getBanks merges logos from nigerianbanks.xyz and handles logo endpoint failure gracefully', async () => {
  const client = createMonnifyClient({
    apiKey: 'MK',
    secretKey: 'SK',
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/login')) {
        return new Response(JSON.stringify({requestSuccessful: true, responseBody: {accessToken: 'tok'}}), {status: 200});
      }
      if (url.endsWith('/api/v1/banks')) {
        return new Response(JSON.stringify({
          requestSuccessful: true,
          responseBody: [
            {code: '50515', name: 'Moniepoint MFB'},
            {code: '030', name: 'Heritage Bank'},
            {code: '058', name: 'Guaranty Trust Bank'}
          ]
        }), {status: 200});
      }
      return new Response('Not Found', {status: 404});
    }) as typeof fetch,
    logoFetchImpl: (async (input: RequestInfo | URL) => {
      assert.equal(String(input), NIGERIAN_BANKS_LOGO_URL);
      return new Response(
        JSON.stringify([
          {
            code: '50515',
            name: 'Moniepoint MFB',
            logo: 'https://nigerianbanks.xyz/logo/moniepoint-mfb-ng.png',
          },
          {
            code: '058',
            name: 'Guaranty Trust Bank',
            logo: 'https://nigerianbanks.xyz/logo/guaranty-trust-bank.png',
          },
        ]),
        {status: 200, headers: {'Content-Type': 'application/json'}}
      );
    }) as typeof fetch,
  });

  const result = await client.getBanks();
  assert.equal(result.ok, true);
  assert.ok(Array.isArray(result.data) && result.data.length > 0);
  const moniepoint = result.data.find((b) => b.code === '50515');
  const heritage = result.data.find((b) => b.code === '030');
  assert.equal(
    moniepoint?.logo,
    'https://nigerianbanks.xyz/logo/moniepoint-mfb-ng.png'
  );
  assert.equal(heritage?.logo, null);

  const failingLogoClient = createMonnifyClient({
    apiKey: 'MK',
    secretKey: 'SK',
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/login')) {
        return new Response(JSON.stringify({requestSuccessful: true, responseBody: {accessToken: 'tok'}}), {status: 200});
      }
      if (url.endsWith('/api/v1/banks')) {
        return new Response(JSON.stringify({
          requestSuccessful: true,
          responseBody: [{code: '50515', name: 'Moniepoint MFB'}]
        }), {status: 200});
      }
      return new Response('Not Found', {status: 404});
    }) as typeof fetch,
    logoFetchImpl: (async () => {
      throw new Error('Logo service unavailable');
    }) as typeof fetch,
  });

  const fallbackRes = await failingLogoClient.getBanks();
  assert.equal(fallbackRes.ok, true);
  assert.ok(Array.isArray(fallbackRes.data) && fallbackRes.data.length > 0);
  assert.equal(fallbackRes.data[0].logo, null);
});

test('validateBankAccount resolves real bank name from bank list when Monnify omits bankName', async () => {
  const client = createMonnifyClient({
    apiKey: 'MK_KEY',
    secretKey: 'MK_SECRET',
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/login')) {
        return new Response(JSON.stringify({requestSuccessful: true, responseBody: {accessToken: 'tok'}}), {status: 200});
      }
      if (url.endsWith('/api/v1/banks')) {
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: [{code: '999992', name: 'OPay Digital Services (OPay)'}],
          }),
          {status: 200}
        );
      }
      return new Response(
        JSON.stringify({
          requestSuccessful: true,
          responseMessage: 'success',
          responseCode: '0',
          responseBody: {
            accountNumber: '8114000099',
            accountName: 'GLORY EDET EFFIONG',
            bankCode: '999992',
          },
        }),
        {status: 200}
      );
    }) as typeof fetch,
  });

  const result = await client.validateBankAccount('8114000099', '999992');
  assert.equal(result.ok, true);
  assert.equal(result.data?.accountName, 'GLORY EDET EFFIONG');
  assert.equal(result.data?.bankName, 'OPay Digital Services (OPay)');
});

test('reads MONNIFY_API_KEY, MONNIFY_SECRET_KEY, and MONNIFY_BASE_URL from process.env', async () => {
  const prevApiKey = process.env.MONNIFY_API_KEY;
  const prevSecretKey = process.env.MONNIFY_SECRET_KEY;
  const prevBaseUrl = process.env.MONNIFY_BASE_URL;
  const prevLegacyBase = process.env.BASE_URL;

  try {
    process.env.MONNIFY_API_KEY = 'ENV_MONNIFY_KEY';
    process.env.MONNIFY_SECRET_KEY = 'ENV_MONNIFY_SECRET';
    process.env.MONNIFY_BASE_URL = 'https://api.monnify.com';
    process.env.BASE_URL = 'https://invalid.example.com';

    const seenUrls: string[] = [];
    const client = createMonnifyClient({
      fetchImpl: (async (input: RequestInfo | URL) => {
        const url = String(input);
        seenUrls.push(url);
        if (url.endsWith('/api/v1/auth/login')) {
          return new Response(
            JSON.stringify({
              requestSuccessful: true,
              responseBody: {accessToken: 'env-tok', expiresIn: 1800},
            }),
            {status: 200}
          );
        }
        if (url.endsWith('/api/v1/banks')) {
          return new Response(
            JSON.stringify({
              requestSuccessful: true,
              responseBody: [{code: '058', name: 'GTBank'}],
            }),
            {status: 200}
          );
        }
        return new Response(
          JSON.stringify({
            requestSuccessful: false,
            responseMessage: 'Account enquiry not enabled on merchant profile',
            responseCode: '99',
          }),
          {status: 403}
        );
      }) as typeof fetch,
    });

    const res = await client.validateBankAccount('0123456789', '058');
    assert.ok(seenUrls[0].includes('/api/v1/auth/login'));
    assert.equal(seenUrls[1], 'https://api.monnify.com/api/v1/banks');
    assert.ok(seenUrls.some((u) => u.includes('/api/v2/disbursements/account/validate')));
    assert.equal(res.ok, false);
    assert.equal(res.code, 'MONNIFY_API_ERROR');
    assert.equal(res.httpStatus, 403);
    assert.equal(res.responseMessage, 'Account enquiry not enabled on merchant profile');
    assert.equal(
      res.error,
      'Account enquiry not enabled on merchant profile (HTTP 403)'
    );
  } finally {
    if (prevApiKey === undefined) delete process.env.MONNIFY_API_KEY;
    else process.env.MONNIFY_API_KEY = prevApiKey;
    if (prevSecretKey === undefined) delete process.env.MONNIFY_SECRET_KEY;
    else process.env.MONNIFY_SECRET_KEY = prevSecretKey;
    if (prevBaseUrl === undefined) delete process.env.MONNIFY_BASE_URL;
    else process.env.MONNIFY_BASE_URL = prevBaseUrl;
    if (prevLegacyBase === undefined) delete process.env.BASE_URL;
    else process.env.BASE_URL = prevLegacyBase;
  }
});

test('validateBankAccount resolves non-catalog bank code on serverless cold start', async () => {
  const client = createMonnifyClient({
    apiKey: 'MK_KEY',
    secretKey: 'MK_SECRET',
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/login')) {
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: {accessToken: 'tok-cold', expiresIn: 1800},
          }),
          {status: 200}
        );
      }
      if (url.endsWith('/api/v1/banks')) {
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: [{code: '090405', name: 'Moniepoint Microfinance'}],
          }),
          {status: 200}
        );
      }
      return new Response(
        JSON.stringify({
          requestSuccessful: true,
          responseBody: {
            accountNumber: '1234567890',
            accountName: 'CHINEDU OKAFOR',
            bankCode: '090405',
            bankName: 'Moniepoint Microfinance',
          },
        }),
        {status: 200}
      );
    }) as typeof fetch,
  });

  const result = await client.validateBankAccount('1234567890', '090405');
  assert.equal(result.ok, true);
  assert.equal(result.data?.accountName, 'CHINEDU OKAFOR');
  assert.equal(result.data?.bankCode, '090405');
});

test('opayOnly dynamically discovers and caches OPay bank code from Monnify /api/v1/banks', async () => {
  let bankListCalls = 0;
  let validateUrls: string[] = [];

  const client = createMonnifyClient({
    apiKey: 'MK_KEY',
    secretKey: 'MK_SECRET',
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/login')) {
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: {accessToken: 'tok-opay-dyn', expiresIn: 1800},
          }),
          {status: 200}
        );
      }
      if (url.endsWith('/api/v1/banks')) {
        bankListCalls += 1;
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: [
              {code: '058', name: 'GTBank'},
              {code: '305', name: 'PAYCOM (OPAY)'},
              {code: '999992', name: 'OPAY 3'},
            ],
          }),
          {status: 200}
        );
      }
      validateUrls.push(url);
      return new Response(
        JSON.stringify({
          requestSuccessful: true,
          responseBody: {
            accountNumber: '8114000099',
            accountName: 'GLORY EDET EFFIONG',
            bankCode: '999992',
          },
        }),
        {status: 200}
      );
    }) as typeof fetch,
  });

  const first = await client.validateBankAccount('8114000099', '', {opayOnly: true});
  assert.equal(first.ok, true);
  assert.equal(first.data?.accountName, 'GLORY EDET EFFIONG');
  assert.equal(bankListCalls, 1);
  assert.match(validateUrls[0], /bankCode=999992/);

  // Second call reuses cached OPay bank code without re-fetching /api/v1/banks
  const second = await client.validateBankAccount('8114000099', '', {opayOnly: true});
  assert.equal(second.ok, true);
  assert.equal(bankListCalls, 1);
});


test('returns MONNIFY_API_ERROR with actual responseMessage and httpStatus for non-not-found Monnify errors', async () => {
  let validateAttempt = 0;
  const client = createMonnifyClient({
    apiKey: 'MK_KEY',
    secretKey: 'MK_SECRET',
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/login')) {
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: {accessToken: 'tok-err', expiresIn: 1800},
          }),
          {status: 200}
        );
      }
      if (url.endsWith('/api/v1/banks')) {
        return new Response(
          JSON.stringify({
            requestSuccessful: true,
            responseBody: [{code: '50515', name: 'Moniepoint Microfinance Bank'}],
          }),
          {status: 200}
        );
      }
      validateAttempt += 1;
      if (validateAttempt === 1) {
        return new Response(
          JSON.stringify({
            requestSuccessful: false,
            responseMessage: 'Unable to process request at the moment',
            responseCode: '99',
          }),
          {status: 422}
        );
      }
      if (validateAttempt === 2) {
        return new Response(
          JSON.stringify({
            requestSuccessful: false,
            responseMessage: 'Invalid bank code supplied',
            responseCode: '99',
          }),
          {status: 400}
        );
      }
      return new Response(
        JSON.stringify({
          requestSuccessful: false,
          responseMessage: 'Account number does not exist',
          responseCode: '99',
        }),
        {status: 404}
      );
    }) as typeof fetch,
  });

  const generic422 = await client.validateBankAccount('7017112627', '50515');
  assert.equal(generic422.ok, false);
  assert.equal(generic422.code, 'MONNIFY_API_ERROR');
  assert.equal(generic422.httpStatus, 422);
  assert.equal(generic422.responseMessage, 'Unable to process request at the moment');
  assert.equal(
    generic422.error,
    'Unable to process request at the moment (HTTP 422)'
  );

  const bad400 = await client.validateBankAccount('7017112627', '50515');
  assert.equal(bad400.ok, false);
  assert.equal(bad400.code, 'MONNIFY_API_ERROR');
  assert.equal(bad400.httpStatus, 400);
  assert.equal(bad400.responseMessage, 'Invalid bank code supplied');

  const explicitNotFound = await client.validateBankAccount('7017112627', '50515');
  assert.equal(explicitNotFound.ok, false);
  assert.equal(explicitNotFound.code, 'ACCOUNT_NOT_FOUND');
  assert.equal(explicitNotFound.httpStatus, 404);
  assert.equal(
    explicitNotFound.error,
    'Account not found at Moniepoint Microfinance Bank.'
  );
});

test('getBanks fails without falling back to any hardcoded bank catalog when Monnify fails', async () => {
  const client = createMonnifyClient({
    apiKey: '',
    secretKey: '',
    fetchImpl: async () => {
      throw new Error('should not fetch without creds');
    },
  });

  const res = await client.getBanks();
  assert.equal(res.ok, false);
  assert.equal(res.code, 'MONNIFY_CREDENTIALS_MISSING');
  assert.deepEqual(res.data, []);
});
