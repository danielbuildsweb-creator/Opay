import {PersistedUserState} from '../types/opay';

export type BiometricKind = 'face' | 'fingerprint' | 'biometric';

export interface BiometricPlatformInfo {
  kind: BiometricKind;
  label: string;
  enrollButtonLabel: string;
  loginButtonLabel: string;
  paymentButtonLabel: string;
  promptSubtitle: string;
  setupDescription: string;
}

export interface BiometricDetectInput {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  userAgentDataPlatform?: string;
}

export function detectBiometricPlatform(
  overrides?: BiometricDetectInput
): BiometricPlatformInfo {
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & {userAgentData?: {platform?: string}})
      : undefined;

  const ua = overrides?.userAgent ?? nav?.userAgent ?? '';
  const platform = overrides?.platform ?? nav?.platform ?? '';
  const maxTouchPoints = overrides?.maxTouchPoints ?? nav?.maxTouchPoints ?? 0;
  const uaDataPlatform =
    overrides?.userAgentDataPlatform ?? nav?.userAgentData?.platform ?? '';

  const isAndroid =
    /Android/i.test(ua) || /Android/i.test(uaDataPlatform);
  const isIOS =
    !isAndroid &&
    (/iPhone|iPad|iPod/i.test(ua) ||
      /iOS/i.test(uaDataPlatform) ||
      (/Macintosh|MacIntel/i.test(platform) && maxTouchPoints > 1));

  if (isIOS) {
    return {
      kind: 'face',
      label: 'Face ID',
      enrollButtonLabel: 'Set Up Face ID',
      loginButtonLabel: 'Login with Face ID',
      paymentButtonLabel: 'Pay with Face ID',
      promptSubtitle: 'Verify with Face ID to sign in',
      setupDescription:
        'Use your iPhone Face ID to unlock OPay and confirm transfers without typing your password or PIN.',
    };
  }

  if (isAndroid) {
    return {
      kind: 'fingerprint',
      label: 'Fingerprint',
      enrollButtonLabel: 'Set Up Fingerprint',
      loginButtonLabel: 'Login with Fingerprint',
      paymentButtonLabel: 'Pay with Fingerprint',
      promptSubtitle: 'Touch your fingerprint sensor to sign in',
      setupDescription:
        'Use your Android fingerprint sensor to unlock OPay and confirm transfers without typing your password or PIN.',
    };
  }

  return {
    kind: 'biometric',
    label: 'Biometrics',
    enrollButtonLabel: 'Set Up Biometrics',
    loginButtonLabel: 'Login with Biometrics',
    paymentButtonLabel: 'Pay with Biometrics',
    promptSubtitle: 'Verify with your device biometrics to sign in',
    setupDescription:
      'Use your device biometric sensor to unlock OPay and confirm transfers faster.',
  };
}

export function isBiometricEnrolled(
  user: PersistedUserState | null | undefined
): boolean {
  return Boolean(
    user?.profile.faceIdEnabled && user?.profile.biometricCredentialId
  );
}

export function canUseBiometricLogin(
  user: PersistedUserState | null | undefined
): boolean {
  return Boolean(isBiometricEnrolled(user) && user?.settings.biometricLogin);
}

export function canUseBiometricPayment(
  user: PersistedUserState | null | undefined
): boolean {
  return Boolean(isBiometricEnrolled(user) && user?.settings.biometricPayment);
}

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
  const binary = atob(padded);
  const buf = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function randomChallenge(): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(32);
  const arr = new Uint8Array(buf);
  crypto.getRandomValues(arr);
  return arr;
}

export async function isPlatformBiometricsSupported(): Promise<boolean> {
  try {
    if (
      typeof window === 'undefined' ||
      !window.PublicKeyCredential ||
      typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !==
        'function'
    ) {
      return false;
    }
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function enrollDeviceBiometrics(user: PersistedUserState): Promise<{
  ok: boolean;
  credentialId?: string;
  kind?: BiometricKind;
  error?: string;
}> {
  const platform = detectBiometricPlatform();

  if (
    typeof window === 'undefined' ||
    !navigator.credentials ||
    !window.PublicKeyCredential
  ) {
    return {
      ok: false,
      error: `${platform.label} requires a modern mobile browser over HTTPS.`,
    };
  }

  try {
    const available = await isPlatformBiometricsSupported();
    if (!available) {
      return {
        ok: false,
        error: `${platform.label} is not set up or available on this device.`,
      };
    }

    const userBytes = new TextEncoder().encode(user.profile.phone);
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: randomChallenge(),
        rp: {
          name: 'OPay',
          id: window.location.hostname,
        },
        user: {
          id: userBytes,
          name: user.profile.phone,
          displayName: user.profile.fullName,
        },
        pubKeyCredParams: [
          {type: 'public-key', alg: -7},
          {type: 'public-key', alg: -257},
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return {ok: false, error: `${platform.label} setup was cancelled.`};
    }

    return {
      ok: true,
      credentialId: bufferToBase64Url(credential.rawId),
      kind: platform.kind,
    };
  } catch (err) {
    const e = err as DOMException | undefined;
    if (e?.name === 'NotAllowedError') {
      return {
        ok: false,
        error: `${platform.label} prompt was cancelled or blocked. Make sure ${platform.label} is enabled in your phone settings.`,
      };
    }
    if (e?.name === 'SecurityError') {
      return {
        ok: false,
        error: `${platform.label} requires opening the installed PWA or direct HTTPS browser tab (not inside an embedded frame).`,
      };
    }
    return {
      ok: false,
      error: e?.message || `Unable to set up ${platform.label} on this device.`,
    };
  }
}

export async function verifyDeviceBiometrics(user: PersistedUserState): Promise<{
  ok: boolean;
  error?: string;
}> {
  const platform = detectBiometricPlatform();

  if (!user.profile.biometricCredentialId) {
    return {
      ok: false,
      error: `${platform.label} is not set up for this account yet. Sign in with your 6-digit password and enable it in Settings.`,
    };
  }

  if (
    typeof window === 'undefined' ||
    !navigator.credentials ||
    !window.PublicKeyCredential
  ) {
    return {
      ok: false,
      error: `${platform.label} is unavailable in this browser. Use your 6-digit password or PIN.`,
    };
  }

  try {
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: randomChallenge(),
        allowCredentials: [
          {
            id: base64UrlToUint8Array(user.profile.biometricCredentialId),
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return {
        ok: false,
        error: `${platform.label} verification was cancelled.`,
      };
    }

    return {ok: true};
  } catch (err) {
    const e = err as DOMException | undefined;
    if (e?.name === 'NotAllowedError') {
      return {
        ok: false,
        error: `${platform.label} verification cancelled or failed. Try again or enter your password/PIN.`,
      };
    }
    if (e?.name === 'SecurityError') {
      return {
        ok: false,
        error: `${platform.label} requires opening the installed PWA or direct HTTPS browser tab.`,
      };
    }
    return {
      ok: false,
      error: `${platform.label} verification failed. Use your password or PIN.`,
    };
  }
}
