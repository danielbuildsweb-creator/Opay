import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPaystackClient,
  extractPaystackAccountDetails,
  isExplicitAccountNotFoundMessage,
  validateEnquiryInput,
} from './paystackService.ts';
import {mergeBankLogos} from './bankLogos.ts';

test('validateEnquiryInput rejects malformed account numbers and bank codes', () => {
  assert.equal(validateEnquiryInput('12345', '058').ok, false);
  assert.equal(validateEnquiryInput('012345678a', '058').ok, false);
  assert.equal(validateEnquiryInput('0123456789', '').ok, false);

  const valid = validateEnquiryInput('0123456789', '058');
  assert.deepEqual(valid, {
    ok: true,
    accountNumber: '0123456789',
    bankCode: '058',
  });

  const validAlphaCode = validateEnquiryInput('0123456789', '035A');
  assert.equal(validAlphaCode.ok, true);
});

test('extractPaystackAccountDetails extracts account_name from Paystack data object', () => {
  const extracted = extractPaystackAccountDetails(
    {
      status: true,
      message: 'Account number resolved',
      data: {
        account_number: '0123456789',
        account_name: 'JANE DOE',
        bank_id: 9,
      },
    },
    '058',
    'Guaranty Trust Bank'
  );

  assert.deepEqual(extracted, {
    accountName: 'JANE DOE',
    accountNumber: '0123456789',
    bankCode: '058',
    bankName: 'Guaranty Trust Bank',
  });
  assert.equal(extractPaystackAccountDetails({status: false}, '058'), null);
});

test('isExplicitAccountNotFoundMessage only flags unresolvable account messages', () => {
  assert.equal(
    isExplicitAccountNotFoundMessage(
      'Could not resolve account name. Check parameters or try again.'
    ),
    true
  );
  assert.equal(isExplicitAccountNotFoundMessage('Invalid account number'), true);
  assert.equal(
    isExplicitAccountNotFoundMessage('Account number could not be resolved'),
    true
  );
  assert.equal(isExplicitAccountNotFoundMessage('Invalid key'), false);
  assert.equal(
    isExplicitAccountNotFoundMessage('Daily limit of NIBSS calls exceeded'),
    false
  );
  assert.equal(isExplicitAccountNotFoundMessage('Invalid bank code'), false);
});

test('getBanks fetches Nigeria bank list from Paystack and merges logos without hardcoding codes', async () => {
  let seenAuthHeader = '';
  let seenUrl = '';

  const client = createPaystackClient({
    secretKey: 'sk_test_mock_key',
    fetchImpl: async (input, init) => {
      seenUrl = String(input);
      seenAuthHeader = String(
        (init?.headers as Record<string, string>)?.Authorization ?? ''
      );
      return new Response(
        JSON.stringify({
          status: true,
          message: 'Banks retrieved',
          data: [
            {code: '50515', name: 'Moniepoint MFB', active: true, is_deleted: false},
            {code: '058', name: 'Guaranty Trust Bank', active: true, is_deleted: false},
            {code: '999', name: 'Deleted Bank', active: false, is_deleted: true},
          ],
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}}
      );
    },
    logoFetchImpl: async () =>
      new Response(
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
      ),
  });

  const result = await client.getBanks();
  assert.equal(result.ok, true);
  assert.equal(
    seenUrl,
    'https://api.paystack.co/bank?country=nigeria&perPage=200'
  );
  assert.equal(seenAuthHeader, 'Bearer sk_test_mock_key');
  assert.equal(result.data?.length, 2);

  const moniepoint = result.data?.find((b) => b.code === '50515');
  assert.equal(
    moniepoint?.logo,
    'https://nigerianbanks.xyz/logo/moniepoint-mfb-ng.png'
  );
});

test('mergeBankLogos matches by bank code first, falls back to normalized name, and ignores default-image.png', () => {
  const merged = mergeBankLogos(
    [
      {code: '044', name: 'Access Bank'},
      {code: '058', name: 'Guaranty Trust Bank Plc'},
      {code: '999', name: 'Unknown Microfinance Bank'},
    ],
    [
      {
        code: '044',
        name: 'Access Bank',
        logo: 'https://nigerianbanks.xyz/logo/access-bank.png',
      },
      {
        code: '888',
        name: 'GTBank',
        logo: 'https://nigerianbanks.xyz/logo/guaranty-trust-bank.png',
      },
      {
        code: '999',
        name: 'Unknown Microfinance Bank',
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
});

test('validateBankAccount resolves account_name from Paystack GET /bank/resolve', async () => {
  const seenUrls: string[] = [];

  const client = createPaystackClient({
    secretKey: 'sk_live_mock_key',
    logoFetchImpl: async () => new Response('[]', {status: 200}),
    fetchImpl: async (input) => {
      const url = String(input);
      seenUrls.push(url);
      if (url.includes('/bank?country=nigeria')) {
        return new Response(
          JSON.stringify({
            status: true,
            message: 'Banks retrieved',
            data: [{code: '058', name: 'Guaranty Trust Bank'}],
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}}
        );
      }
      if (url.includes('/bank/resolve')) {
        return new Response(
          JSON.stringify({
            status: true,
            message: 'Account number resolved',
            data: {
              account_number: '0123456789',
              account_name: 'DANIEL TEST ACCOUNT',
              bank_id: 9,
            },
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}}
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  const res = await client.validateBankAccount('0123456789', '058');
  assert.equal(res.ok, true);
  assert.equal(res.provider, 'paystack');
  assert.equal(res.source, 'paystack_live');
  assert.equal(
    seenUrls[1],
    'https://api.paystack.co/bank/resolve?account_number=0123456789&bank_code=058'
  );
  assert.deepEqual(res.data, {
    accountName: 'DANIEL TEST ACCOUNT',
    accountNumber: '0123456789',
    bankCode: '058',
    bankName: 'Guaranty Trust Bank',
  });
});

test('validateBankAccount reads PAYSTACK_SECRET_KEY from process.env and reports missing secret cleanly', async () => {
  const prevSecret = process.env.PAYSTACK_SECRET_KEY;
  try {
    delete process.env.PAYSTACK_SECRET_KEY;
    const missingClient = createPaystackClient({
      fetchImpl: async () => new Response('{}', {status: 200}),
    });
    const missingRes = await missingClient.validateBankAccount('0123456789', '058');
    assert.equal(missingRes.ok, false);
    assert.equal(missingRes.code, 'PAYSTACK_CREDENTIALS_MISSING');
    assert.equal(missingRes.status, 503);

    process.env.PAYSTACK_SECRET_KEY = 'sk_test_from_env';
    let seenAuth = '';
    const envClient = createPaystackClient({
      logoFetchImpl: async () => new Response('[]', {status: 200}),
      fetchImpl: async (input, init) => {
        seenAuth = String(
          (init?.headers as Record<string, string>)?.Authorization ?? ''
        );
        const url = String(input);
        if (url.includes('/bank?country=nigeria')) {
          return new Response(
            JSON.stringify({
              status: true,
              data: [{code: '058', name: 'Guaranty Trust Bank'}],
            }),
            {status: 200, headers: {'Content-Type': 'application/json'}}
          );
        }
        return new Response(
          JSON.stringify({
            status: true,
            data: {account_number: '0123456789', account_name: 'ENV USER'},
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}}
        );
      },
    });
    const envRes = await envClient.validateBankAccount('0123456789', '058');
    assert.equal(envRes.ok, true);
    assert.equal(seenAuth, 'Bearer sk_test_from_env');
  } finally {
    if (prevSecret === undefined) delete process.env.PAYSTACK_SECRET_KEY;
    else process.env.PAYSTACK_SECRET_KEY = prevSecret;
  }
});

test('validateBankAccount only returns ACCOUNT_NOT_FOUND when Paystack says account cannot be resolved, returning real message for other errors', async () => {
  let scenario: 'not_found' | 'rate_limit' | 'invalid_key' | 'bad_bank' = 'not_found';

  const client = createPaystackClient({
    secretKey: 'sk_live_mock_key',
    logoFetchImpl: async () => new Response('[]', {status: 200}),
    fetchImpl: async (input) => {
      const url = String(input);
      if (url.includes('/bank?country=nigeria')) {
        return new Response(
          JSON.stringify({
            status: true,
            data: [{code: '50515', name: 'Moniepoint MFB'}],
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}}
        );
      }

      if (scenario === 'not_found') {
        return new Response(
          JSON.stringify({
            status: false,
            message: 'Could not resolve account name. Check parameters or try again.',
          }),
          {status: 422, headers: {'Content-Type': 'application/json'}}
        );
      }
      if (scenario === 'rate_limit') {
        return new Response(
          JSON.stringify({
            status: false,
            message: 'Daily limit of NIBSS calls exceeded',
          }),
          {status: 429, headers: {'Content-Type': 'application/json'}}
        );
      }
      if (scenario === 'invalid_key') {
        return new Response(
          JSON.stringify({
            status: false,
            message: 'Invalid key',
          }),
          {status: 401, headers: {'Content-Type': 'application/json'}}
        );
      }
      return new Response(
        JSON.stringify({
          status: false,
          message: 'Unknown bank code supplied',
        }),
        {status: 400, headers: {'Content-Type': 'application/json'}}
      );
    },
  });

  scenario = 'not_found';
  const notFoundRes = await client.validateBankAccount('7017112627', '50515');
  assert.equal(notFoundRes.ok, false);
  assert.equal(notFoundRes.code, 'ACCOUNT_NOT_FOUND');
  assert.equal(notFoundRes.error, 'Account not found at Moniepoint MFB.');

  scenario = 'rate_limit';
  const rateLimitRes = await client.validateBankAccount('7017112627', '50515');
  assert.equal(rateLimitRes.ok, false);
  assert.equal(rateLimitRes.code, 'PAYSTACK_RATE_LIMITED');
  assert.equal(rateLimitRes.httpStatus, 429);
  assert.equal(
    rateLimitRes.error,
    'Daily limit of NIBSS calls exceeded (HTTP 429)'
  );

  scenario = 'invalid_key';
  const invalidKeyRes = await client.validateBankAccount('7017112627', '50515');
  assert.equal(invalidKeyRes.ok, false);
  assert.equal(invalidKeyRes.code, 'PAYSTACK_INVALID_CREDENTIALS');
  assert.equal(invalidKeyRes.httpStatus, 401);
  assert.equal(invalidKeyRes.error, 'Invalid key (HTTP 401)');

  scenario = 'bad_bank';
  const badBankRes = await client.validateBankAccount('7017112627', '50515');
  assert.equal(badBankRes.ok, false);
  assert.equal(badBankRes.code, 'PAYSTACK_API_ERROR');
  assert.equal(badBankRes.httpStatus, 400);
  assert.equal(badBankRes.error, 'Unknown bank code supplied (HTTP 400)');
});

test('opayOnly dynamically discovers OPay bank code from Paystack GET /bank', async () => {
  const seenUrls: string[] = [];

  const client = createPaystackClient({
    secretKey: 'sk_test_mock_key',
    logoFetchImpl: async () => new Response('[]', {status: 200}),
    fetchImpl: async (input) => {
      const url = String(input);
      seenUrls.push(url);
      if (url.includes('/bank?country=nigeria')) {
        return new Response(
          JSON.stringify({
            status: true,
            data: [
              {code: '058', name: 'Guaranty Trust Bank'},
              {code: '999992', name: 'OPay Digital Services Limited (OPay)'},
            ],
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}}
        );
      }
      return new Response(
        JSON.stringify({
          status: true,
          data: {
            account_number: '8012345678',
            account_name: 'OPAY TEST USER',
          },
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}}
      );
    },
  });

  const res = await client.validateBankAccount('8012345678', '', {opayOnly: true});
  assert.equal(res.ok, true);
  assert.equal(res.data?.bankCode, '999992');
  assert.equal(res.data?.accountName, 'OPAY TEST USER');
  assert.match(seenUrls[1], /bank_code=999992/);
});

test('retries transient 503 during Paystack GET /bank and handles persistent HTML 503 cleanly', async () => {
  let bankCalls = 0;
  const recoveringClient = createPaystackClient({
    secretKey: 'sk_test_mock_key',
    logoFetchImpl: async () => new Response('[]', {status: 200}),
    fetchImpl: async () => {
      bankCalls += 1;
      if (bankCalls === 1) {
        return new Response('<html><title>503 Service Unavailable</title></html>', {
          status: 503,
        });
      }
      return new Response(
        JSON.stringify({
          status: true,
          data: [{code: '058', name: 'Guaranty Trust Bank'}],
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}}
      );
    },
  });

  const recovered = await recoveringClient.getBanks();
  assert.equal(recovered.ok, true);
  assert.equal(bankCalls, 2);

  const downClient = createPaystackClient({
    secretKey: 'sk_test_mock_key',
    logoFetchImpl: async () => new Response('[]', {status: 200}),
    fetchImpl: async () =>
      new Response('<html><title>503 Service Unavailable</title></html>', {
        status: 503,
      }),
  });
  const downRes = await downClient.getBanks();
  assert.equal(downRes.ok, false);
  assert.equal(downRes.code, 'PAYSTACK_SERVICE_UNAVAILABLE');
});
