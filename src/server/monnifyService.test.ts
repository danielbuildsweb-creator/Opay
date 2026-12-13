import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMonnifyClient,
  extractMonnifyAccountDetails,
  MONNIFY_SANDBOX_BASE_URL,
  validateEnquiryInput,
} from './monnifyService';

test('validateEnquiryInput rejects non-10-digit account numbers and unsupported banks', () => {
  const shortRes = validateEnquiryInput('012345', '058');
  assert.equal(shortRes.ok, false);
  if (!shortRes.ok) {
    assert.equal(shortRes.code, 'INVALID_ACCOUNT_FORMAT');
  }

  const badBankRes = validateEnquiryInput('0123456789', '999888');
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
  assert.deepEqual(result.data, {
    accountName: 'ADEOLA FIKAYO OGUNLEYE',
    accountNumber: '0123456789',
    bankCode: '058',
    bankName: 'Guaranty Trust Bank',
  });

  assert.equal(calls.length, 2);
  assert.equal(
    calls[0].authHeader,
    `Basic ${Buffer.from('MK_TEST_KEY:MK_TEST_SECRET').toString('base64')}`
  );
  assert.equal(calls[1].authHeader, 'Bearer sandbox-jwt-token-123');

  // Second call reuses cached token without hitting /api/v1/auth/login again
  await client.validateBankAccount('0123456789', '058');
  assert.equal(calls.length, 3);
});

test('validateBankAccount handles invalid account responses and network errors accurately', async () => {
  const clientWithApiFail = createMonnifyClient({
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
  assert.match(apiFailRes.error ?? '', /Could not resolve account name/i);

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
