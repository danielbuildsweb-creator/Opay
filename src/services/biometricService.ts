import {PersistedUserState} from '../types/opay';

export type BiometricKind = 'face' | 'fingerprint' | 'biometric';

export interface BiometricPlatformInfo {
  kind: BiometricKind;
  label: string;
  enrollButtonLabel: string;
  loginButtonLabel: string;
  promptSubtitle: string;
}

export function detectBiometricPlatform(): BiometricPlatformInfo {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const platform =
    typeof navigator !== 'undefined' ? navigator.platform || '' : '';
  const maxTouchPoints =
    typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;

  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(platform) && maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);

  if (isIOS) {
    return {
      kind: 'face',
      label: 'Face ID',
      enrollButtonLabel: 'Enable Face ID',
      loginButtonLabel: 'Login with Face ID',
      promptSubtitle: 'Verify with iPhone Face ID to sign in',
    };
  }

  if (isAndroid) {
    return {
      kind: 'fingerprint',
      label: 'Fingerprint',
      enrollButtonLabel: 'Enable Fingerprint',
      loginButtonLabel: 'Login with Fingerprint',
      promptSubtitle: 'Touch your Android fingerprint sensor to sign in',
    };
  }

  return {
    kind: 'biometric',
    label: 'Fingerprint / Face ID',
    enrollButtonLabel: 'Enable Biometric Login',
    loginButtonLabel: 'Login with Biometrics',
    promptSubtitle: 'Verify with your device Fingerprint or Face ID',
  };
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
        error: `${platform.label} prompt was cancelled or blocked. Make sure ${platform.label} is enabled in device settings.`,
      };
    }
    if (e?.name === 'SecurityError') {
      return {
        ok: false,
        error: `${platform.label} requires opening the app directly in HTTPS browser mode (not inside an embedded frame).`,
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
      error: `${platform.label} is not enrolled for this account yet. Sign in with your 6-digit password and enable it in Settings.`,
    };
  }

  if (
    typeof window === 'undefined' ||
    !navigator.credentials ||
    !window.PublicKeyCredential
  ) {
    return {
      ok: false,
      error: `${platform.label} is unavailable in this browser. Sign in with your 6-digit password.`,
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
        error: `${platform.label} verification cancelled or failed. Try again or use your 6-digit password.`,
      };
    }
    if (e?.name === 'SecurityError') {
      return {
        ok: false,
        error: `${platform.label} requires opening the app directly in HTTPS browser mode.`,
      };
    }
    return {
      ok: false,
      error: `${platform.label} verification failed. Use your 6-digit password.`,
    };
  }
}
