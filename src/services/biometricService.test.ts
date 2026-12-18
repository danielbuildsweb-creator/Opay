import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canUseBiometricLogin,
  canUseBiometricPayment,
  detectBiometricPlatform,
  isBiometricEnrolled,
} from './biometricService.ts';
import {createDefaultUserState} from './mockDatabase.ts';

test('detectBiometricPlatform returns Fingerprint only for Android user agents', () => {
  const android = detectBiometricPlatform({
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36',
    platform: 'Linux armv8l',
  });
  assert.equal(android.kind, 'fingerprint');
  assert.equal(android.label, 'Fingerprint');
  assert.equal(android.enrollButtonLabel, 'Set Up Fingerprint');
  assert.equal(android.loginButtonLabel, 'Login with Fingerprint');
  assert.equal(android.paymentButtonLabel, 'Pay with Fingerprint');
  assert.equal(/Face ID/i.test(android.label), false);
});

test('detectBiometricPlatform detects Android via Chromium userAgentData.platform', () => {
  const androidHint = detectBiometricPlatform({
    userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36',
    userAgentDataPlatform: 'Android',
  });
  assert.equal(androidHint.kind, 'fingerprint');
  assert.equal(androidHint.enrollButtonLabel, 'Set Up Fingerprint');
});

test('detectBiometricPlatform returns Face ID for iPhone and iPadOS user agents', () => {
  const iphone = detectBiometricPlatform({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
    platform: 'iPhone',
  });
  assert.equal(iphone.kind, 'face');
  assert.equal(iphone.label, 'Face ID');
  assert.equal(iphone.enrollButtonLabel, 'Set Up Face ID');
  assert.equal(iphone.paymentButtonLabel, 'Pay with Face ID');
  assert.equal(/Fingerprint/i.test(iphone.label), false);

  const ipad = detectBiometricPlatform({
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
    platform: 'MacIntel',
    maxTouchPoints: 5,
  });
  assert.equal(ipad.kind, 'face');
});

test('detectBiometricPlatform falls back cleanly on desktop browsers', () => {
  const desktop = detectBiometricPlatform({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
    platform: 'Win32',
    maxTouchPoints: 0,
  });
  assert.equal(desktop.kind, 'biometric');
  assert.equal(desktop.label, 'Biometrics');
  assert.equal(desktop.enrollButtonLabel, 'Set Up Biometrics');
});

test('biometric enrollment and login/payment capability helpers check credential + flags', () => {
  const user = createDefaultUserState({
    phone: '08012345678',
    fullName: 'Daniel Test',
    password6: '123456',
    pin4: '1234',
  });

  assert.equal(isBiometricEnrolled(user), false);
  assert.equal(canUseBiometricLogin(user), false);
  assert.equal(canUseBiometricPayment(user), false);

  user.profile.faceIdEnabled = true;
  user.profile.biometricCredentialId = 'cred-abc-123';
  user.settings.biometricLogin = true;
  user.settings.biometricPayment = true;

  assert.equal(isBiometricEnrolled(user), true);
  assert.equal(canUseBiometricLogin(user), true);
  assert.equal(canUseBiometricPayment(user), true);
});
