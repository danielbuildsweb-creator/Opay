import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBankLogoProxyUrl, resolveKnownBankLogo} from './bankLogos';

test('resolveKnownBankLogo resolves logos by bank code and common name variants', () => {
  assert.equal(
    resolveKnownBankLogo('MONIE POINT', '50515'),
    'https://nigerianbanks.xyz/logo/moniepoint-mfb-ng.png'
  );
  assert.equal(
    resolveKnownBankLogo('PALMPAY'),
    'https://nigerianbanks.xyz/logo/palmpay.png'
  );
  assert.equal(
    resolveKnownBankLogo('OPAY 3', '999992'),
    'https://nigerianbanks.xyz/logo/paycom.png'
  );
  assert.equal(
    resolveKnownBankLogo('GTBank'),
    'https://nigerianbanks.xyz/logo/guaranty-trust-bank.png'
  );
  assert.equal(
    resolveKnownBankLogo('UBA'),
    'https://nigerianbanks.xyz/logo/united-bank-for-africa.png'
  );
  assert.equal(resolveKnownBankLogo('Unknown Microfinance'), null);
});

test('buildBankLogoProxyUrl only proxies https://nigerianbanks.xyz URLs', () => {
  assert.equal(
    buildBankLogoProxyUrl('https://nigerianbanks.xyz/logo/palmpay.png'),
    '/api/bank-logo?url=https%3A%2F%2Fnigerianbanks.xyz%2Flogo%2Fpalmpay.png'
  );
  assert.equal(buildBankLogoProxyUrl('https://evil.example.com/x.png'), null);
  assert.equal(buildBankLogoProxyUrl('http://nigerianbanks.xyz/logo/palmpay.png'), null);
});
