import React, {useEffect, useState} from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  HelpCircle,
  ScanFace,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {AuthScreen, PersistedUserState} from '../types/opay';
import {maskPhoneDisplay, normalizeAccountDigits} from '../utils/format';
import {
  createRegisteredUser,
  generateSimulatedOtp,
  resetUserPassword,
  validateRegistrationInput,
  verifyLoginPassword,
} from '../services/authService';
import {
  canUseBiometricLogin,
  detectBiometricPlatform,
  enrollDeviceBiometrics,
  isBiometricEnrolled,
  isPlatformBiometricsSupported,
  verifyDeviceBiometrics,
} from '../services/biometricService';
import {CbnNdicFooter, OPayMark, OPayWordmark} from '../components/OPayLogo';
import {NumericKeypad} from '../components/NumericKeypad';

interface AuthFlowProps {
  screen: AuthScreen;
  allUsers: PersistedUserState[];
  activeUser: PersistedUserState | null;
  onChangeScreen: (screen: AuthScreen) => void;
  onAuthenticated: (user: PersistedUserState) => void;
  onRegisterUser: (user: PersistedUserState) => Promise<void>;
  onUpdateUser: (user: PersistedUserState) => Promise<void>;
  onSelectUser: (user: PersistedUserState) => void;
}

export const AuthFlow: React.FC<AuthFlowProps> = ({
  screen,
  allUsers,
  activeUser,
  onChangeScreen,
  onAuthenticated,
  onRegisterUser,
  onUpdateUser,
  onSelectUser,
}) => {
  const biometricPlatform = detectBiometricPlatform();
  const [biometricsSupported, setBiometricsSupported] = useState(false);

  // Login states
  const hasEnrolledBiometrics = isBiometricEnrolled(activeUser);
  const biometricLoginEnabled = canUseBiometricLogin(activeUser);
  const [loginMethod, setLoginMethod] = useState<'biometric' | 'password'>(
    biometricLoginEnabled ? 'biometric' : 'password'
  );
  const [loginPhoneInput, setLoginPhoneInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showKeypad, setShowKeypad] = useState(false);
  const [showPassDigits, setShowPassDigits] = useState(false);
  const [biometricScanning, setBiometricScanning] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  // Onboarding slide
  const [slideIdx, setSlideIdx] = useState(0);

  // Registration state
  const [regPhone, setRegPhone] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regPin, setRegPin] = useState('');
  const [enableBiometricOnReg, setEnableBiometricOnReg] = useState(true);
  const [regOtpSent, setRegOtpSent] = useState<string | null>(null);
  const [regOtpInput, setRegOtpInput] = useState('');
  const [regError, setRegError] = useState<string | null>(null);
  const [regSubmitting, setRegSubmitting] = useState(false);

  // Forgot password state
  const [fpPhone, setFpPhone] = useState(activeUser?.profile.phone ?? '');
  const [fpOtpSent, setFpOtpSent] = useState<string | null>(null);
  const [fpOtpInput, setFpOtpInput] = useState('');
  const [fpNewPass, setFpNewPass] = useState('');
  const [fpConfirmPass, setFpConfirmPass] = useState('');
  const [fpMessage, setFpMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    isPlatformBiometricsSupported().then((supported) => {
      if (active) setBiometricsSupported(supported);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setLoginMethod(canUseBiometricLogin(activeUser) ? 'biometric' : 'password');
    if (activeUser?.profile.phone) {
      setFpPhone(activeUser.profile.phone);
    }
  }, [
    activeUser,
    activeUser?.profile.phone,
    activeUser?.profile.faceIdEnabled,
    activeUser?.profile.biometricCredentialId,
    activeUser?.settings.biometricLogin,
  ]);

  useEffect(() => {
    if (screen === 'splash') {
      const timer = setTimeout(() => {
        onChangeScreen(allUsers.length > 0 ? 'login' : 'onboarding');
      }, 1100);
      return () => clearTimeout(timer);
    }
  }, [screen, allUsers.length, onChangeScreen]);

  const handleBiometricVerify = async () => {
    if (!activeUser) {
      setAuthError('Create or select an account first.');
      return;
    }
    setAuthError(null);
    setBiometricScanning(true);
    const res = await verifyDeviceBiometrics(activeUser);
    setBiometricScanning(false);
    if (res.ok) {
      onAuthenticated(activeUser);
    } else {
      setAuthError(
        res.error ??
          `${biometricPlatform.label} verification failed. Use your 6-digit password.`
      );
    }
  };

  const handlePasswordLogin = (attempt = passwordInput) => {
    let targetUser = activeUser;

    if (!targetUser) {
      const cleanDigits = normalizeAccountDigits(loginPhoneInput);
      if (cleanDigits.length !== 10) {
        setAuthError('Enter your registered 10 or 11 digit phone number.');
        return;
      }
      targetUser =
        allUsers.find((u) => u.profile.phone === cleanDigits) ?? null;
      if (!targetUser) {
        setAuthError('No account found for this phone number. Create an account first.');
        return;
      }
    }

    const res = verifyLoginPassword(targetUser, attempt);
    if (!res.ok) {
      setAuthError(res.error ?? 'Invalid password');
      return;
    }
    setAuthError(null);
    setPasswordInput('');
    onSelectUser(targetUser);
    onAuthenticated(targetUser);
  };

  const handleKeypadDigit = (digit: string) => {
    if (digit === '.' || passwordInput.length >= 6) return;
    const next = passwordInput + digit;
    setPasswordInput(next);
    setAuthError(null);
    if (next.length === 6 && activeUser) {
      setTimeout(() => {
        const res = verifyLoginPassword(activeUser, next);
        if (res.ok) {
          setPasswordInput('');
          onAuthenticated(activeUser);
        } else {
          setAuthError(res.error ?? 'Incorrect 6-digit password.');
        }
      }, 160);
    }
  };

  const handleSendRegOtp = () => {
    const check = validateRegistrationInput({
      phone: regPhone,
      fullName: regName,
      password6: regPass,
      confirmPassword6: regConfirm,
      pin4: regPin,
    });
    if (!check.ok) {
      setRegError(check.error ?? 'Check your inputs.');
      return;
    }
    const existing = allUsers.find(
      (u) => u.profile.phone === normalizeAccountDigits(regPhone)
    );
    if (existing) {
      setRegError('An account with this phone number already exists on this device.');
      return;
    }
    setRegError(null);
    setRegOtpSent(generateSimulatedOtp());
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regOtpSent || regOtpInput.trim() !== regOtpSent) {
      setRegError('Enter the 6-digit OTP shown above.');
      return;
    }
    setRegSubmitting(true);
    let newUser = createRegisteredUser({
      phone: regPhone,
      fullName: regName,
      email: regEmail,
      password6: regPass,
      pin4: regPin,
    });

    if (enableBiometricOnReg && biometricsSupported) {
      const bio = await enrollDeviceBiometrics(newUser);
      if (bio.ok && bio.credentialId) {
        newUser = {
          ...newUser,
          profile: {
            ...newUser.profile,
            faceIdEnabled: true,
            biometricCredentialId: bio.credentialId,
            biometricType: bio.kind ?? biometricPlatform.kind,
          },
          settings: {
            ...newUser.settings,
            biometricLogin: true,
            biometricPayment: true,
          },
        };
      }
    }

    await onRegisterUser(newUser);
    setRegSubmitting(false);
    onSelectUser(newUser);
    onAuthenticated(newUser);
  };

  const handleSendFpOtp = () => {
    const clean = normalizeAccountDigits(fpPhone);
    const target = allUsers.find((u) => u.profile.phone === clean);
    if (!target) {
      setAuthError('Phone number not found.');
      return;
    }
    setAuthError(null);
    setFpOtpSent(generateSimulatedOtp());
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fpOtpSent || fpOtpInput.trim() !== fpOtpSent) {
      setAuthError('Invalid OTP code.');
      return;
    }
    const clean = normalizeAccountDigits(fpPhone);
    const target = allUsers.find((u) => u.profile.phone === clean);
    if (!target) {
      setAuthError('Account not found.');
      return;
    }
    const res = resetUserPassword(target, fpNewPass, fpConfirmPass);
    if (!res.ok) {
      setAuthError(res.error ?? 'Could not reset password.');
      return;
    }
    await onUpdateUser(res.nextUser);
    onSelectUser(res.nextUser);
    setFpMessage('Password updated. You can log in now.');
    setTimeout(() => {
      setFpOtpSent(null);
      setFpOtpInput('');
      setFpNewPass('');
      setFpConfirmPass('');
      setFpMessage(null);
      setLoginMethod('password');
      onChangeScreen('login');
    }, 900);
  };

  const BiometricIcon =
    biometricPlatform.kind === 'face' ? ScanFace : Fingerprint;

  if (screen === 'splash') {
    return (
      <div
        className="grow shrink-0 w-full flex flex-col items-center justify-between px-6 py-12 select-none"
        style={{backgroundColor: '#4CBE78'}}
      >
        <div className="h-6" />
        <div className="flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center shadow-lg">
            <OPayMark size={48} inverted />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#1B1464]">
            We are Beyond Banking
          </h1>
          <div className="mt-5">
            <CbnNdicFooter darkOnGreen />
          </div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="w-6 h-6 rounded-full border-2 border-[#1B1464]/30 border-t-[#1B1464] animate-spin" />
          <span className="text-[11px] font-semibold text-[#1B1464]/80">
            OPay Mobile Banking
          </span>
        </div>
      </div>
    );
  }

  if (screen === 'onboarding') {
    const slides = [
      {
        title: 'We are Beyond Banking',
        desc: 'Explore instant transfers, savings, loans, and utility payments with OPay.',
      },
      {
        title: 'Fast & Secure Sign In',
        desc: `Sign in securely with your 6-digit password, Android Fingerprint, or iPhone Face ID.`,
      },
      {
        title: 'Grow Savings with OWealth',
        desc: 'Manage daily interest, SafeBox, Targets, and offline-ready account persistence.',
      },
    ];
    const current = slides[slideIdx];
    return (
      <div className="grow shrink-0 bg-white text-[#111827] flex flex-col justify-between p-6">
        <div className="flex items-center justify-between">
          <OPayWordmark size="sm" />
          <button
            type="button"
            onClick={() => onChangeScreen('login')}
            className="text-xs font-semibold text-[#00B875] px-3 py-2"
          >
            Skip
          </button>
        </div>

        <div className="my-auto py-8 text-center flex flex-col items-center">
          <div className="w-24 h-24 rounded-full bg-[#E7FBF2] border border-[#00B875]/25 flex items-center justify-center mb-6">
            <OPayMark size={52} />
          </div>
          <h2 className="text-2xl font-extrabold text-balance">{current.title}</h2>
          <p className="mt-3 text-sm text-zinc-500 max-w-xs leading-relaxed">
            {current.desc}
          </p>
          <div className="mt-6 flex items-center gap-2">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === slideIdx ? 'w-6 bg-[#00B875]' : 'w-2 bg-zinc-300'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {slideIdx < slides.length - 1 ? (
            <button
              type="button"
              onClick={() => setSlideIdx((i) => i + 1)}
              className="w-full h-12 rounded-full bg-[#00B875] text-white font-bold text-sm"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onChangeScreen('register')}
              className="w-full h-12 rounded-full bg-[#00B875] text-white font-bold text-sm"
            >
              Create Account
            </button>
          )}
          <button
            type="button"
            onClick={() => onChangeScreen('login')}
            className="w-full h-11 rounded-full bg-[#F4F5F7] text-[#111827] font-semibold text-sm"
          >
            Log in to Account
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'register') {
    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] flex flex-col p-5 overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => onChangeScreen('login')}
            aria-label="Back to login"
            className="p-2 -ml-2 rounded-full hover:bg-black/5"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold">Create Account</h1>
          <div className="w-8" />
        </div>

        <div className="rounded-xl bg-[#E7FBF2] border border-[#00B875]/30 px-3.5 py-2.5 text-xs text-[#008A54] mb-4">
          Your profile starts with ₦10,000.00 OWealth balance stored securely on your device.
        </div>

        <form onSubmit={handleCompleteRegistration} className="space-y-3.5 flex-1">
          <div>
            <label className="block text-xs text-zinc-600 mb-1" htmlFor="reg-phone">
              Phone Number (10 or 11 digits)
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="08012345678"
              className="w-full h-11 rounded-xl bg-white px-3.5 text-sm text-[#111827] placeholder:text-zinc-400 border border-zinc-200 focus:border-[#00B875] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-600 mb-1" htmlFor="reg-name">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Enter your full name"
              className="w-full h-11 rounded-xl bg-white px-3.5 text-sm text-[#111827] placeholder:text-zinc-400 border border-zinc-200 focus:border-[#00B875] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-600 mb-1" htmlFor="reg-email">
              Email (Optional)
            </label>
            <input
              id="reg-email"
              type="email"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 rounded-xl bg-white px-3.5 text-sm text-[#111827] placeholder:text-zinc-400 border border-zinc-200 focus:border-[#00B875] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-600 mb-1" htmlFor="reg-pass">
                6-digit Password
              </label>
              <input
                id="reg-pass"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={regPass}
                onChange={(e) => setRegPass(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                className="w-full h-11 rounded-xl bg-white px-3.5 text-sm text-[#111827] border border-zinc-200 focus:border-[#00B875] outline-none tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-600 mb-1" htmlFor="reg-confirm">
                Confirm Password
              </label>
              <input
                id="reg-confirm"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={regConfirm}
                onChange={(e) => setRegConfirm(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                className="w-full h-11 rounded-xl bg-white px-3.5 text-sm text-[#111827] border border-zinc-200 focus:border-[#00B875] outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-600 mb-1" htmlFor="reg-pin">
              4-digit Payment PIN
            </label>
            <input
              id="reg-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={regPin}
              onChange={(e) => setRegPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-full h-11 rounded-xl bg-white px-3.5 text-sm text-[#111827] border border-zinc-200 focus:border-[#00B875] outline-none tabular-nums"
            />
          </div>

          {biometricsSupported && (
            <label className="flex items-center justify-between rounded-xl bg-white border border-zinc-200 px-3.5 py-2.5 text-xs cursor-pointer">
              <span className="flex items-center gap-2 font-medium text-[#111827]">
                <BiometricIcon className="w-4 h-4 text-[#00B875]" />
                <span>{biometricPlatform.enrollButtonLabel} on this device</span>
              </span>
              <input
                type="checkbox"
                checked={enableBiometricOnReg}
                onChange={(e) => setEnableBiometricOnReg(e.target.checked)}
                className="accent-[#00B875] w-4 h-4"
              />
            </label>
          )}

          {regOtpSent && (
            <div className="rounded-xl bg-white border border-[#00B875]/40 p-3.5 space-y-2">
              <p className="text-xs text-[#008A54] font-semibold">
                SMS OTP: <span className="font-mono text-sm tracking-widest">{regOtpSent}</span>
              </p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={regOtpInput}
                onChange={(e) => setRegOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                className="w-full h-10 rounded-lg bg-[#F4F5F7] px-3 text-sm text-[#111827] border border-zinc-200 outline-none tabular-nums"
              />
            </div>
          )}

          {regError && (
            <p className="text-xs font-medium text-rose-600">{regError}</p>
          )}

          {!regOtpSent ? (
            <button
              type="button"
              onClick={handleSendRegOtp}
              className="w-full h-12 rounded-full bg-[#00B875] text-white font-bold text-sm"
            >
              Send OTP
            </button>
          ) : (
            <button
              type="submit"
              disabled={regSubmitting}
              className="w-full h-12 rounded-full bg-[#00B875] disabled:bg-[#A7E5CE] text-white font-bold text-sm"
            >
              {regSubmitting ? 'Creating Account...' : 'Verify OTP & Create Account'}
            </button>
          )}
        </form>
      </div>
    );
  }

  if (screen === 'forgot-password') {
    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] flex flex-col p-5">
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={() => onChangeScreen('login')}
            aria-label="Back to login"
            className="p-2 -ml-2 rounded-full hover:bg-black/5"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold">Reset 6-digit Password</h1>
          <div className="w-8" />
        </div>

        <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-zinc-600 mb-1" htmlFor="fp-phone">
              Registered Phone Number
            </label>
            <input
              id="fp-phone"
              type="tel"
              value={fpPhone}
              onChange={(e) => setFpPhone(e.target.value)}
              placeholder="08012345678"
              className="w-full h-11 rounded-xl bg-white px-3.5 text-sm text-[#111827] border border-zinc-200 outline-none tabular-nums"
            />
          </div>

          {!fpOtpSent ? (
            <button
              type="button"
              onClick={handleSendFpOtp}
              className="w-full h-11 rounded-full bg-[#00B875] text-white font-bold text-sm"
            >
              Request OTP
            </button>
          ) : (
            <>
              <div className="rounded-xl bg-white border border-[#00B875]/40 p-3 text-xs text-[#008A54]">
                OTP Code: <strong className="font-mono text-sm">{fpOtpSent}</strong>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={fpOtpInput}
                onChange={(e) => setFpOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                className="w-full h-11 rounded-xl bg-white px-3.5 text-sm text-[#111827] border border-zinc-200 outline-none tabular-nums"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={fpNewPass}
                onChange={(e) => setFpNewPass(e.target.value.replace(/\D/g, ''))}
                placeholder="New 6-digit Password"
                className="w-full h-11 rounded-xl bg-white px-3.5 text-sm text-[#111827] border border-zinc-200 outline-none tabular-nums"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={fpConfirmPass}
                onChange={(e) => setFpConfirmPass(e.target.value.replace(/\D/g, ''))}
                placeholder="Confirm 6-digit Password"
                className="w-full h-11 rounded-xl bg-white px-3.5 text-sm text-[#111827] border border-zinc-200 outline-none tabular-nums"
              />
              <button
                type="submit"
                className="w-full h-12 rounded-full bg-[#00B875] text-white font-bold text-sm"
              >
                Reset Password
              </button>
            </>
          )}

          {authError && <p className="text-xs text-rose-600">{authError}</p>}
          {fpMessage && (
            <p className="text-xs text-[#00B875] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {fpMessage}
            </p>
          )}
        </form>
      </div>
    );
  }

  // LOGIN SCREEN (handles both fresh visitor with no account and returning user)
  if (!activeUser) {
    return (
      <div className="grow shrink-0 bg-white text-[#111827] flex flex-col justify-between">
        <div className="px-5 pt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onChangeScreen('onboarding')}
            className="text-xs text-zinc-500 hover:text-[#111827]"
          >
            Tour
          </button>
          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="text-sm font-semibold text-[#00B875] hover:underline min-h-[36px] px-2"
          >
            Help
          </button>
        </div>

        <div className="px-6 flex-1 flex flex-col items-center justify-center -mt-4">
          <OPayWordmark size="md" />
          <h1 className="mt-5 text-lg font-extrabold text-[#111827]">
            Sign In to Your Account
          </h1>
          <p className="mt-1 text-xs text-zinc-500 text-center max-w-xs">
            Enter your phone number and 6-digit password, or create a new OPay account.
          </p>

          <div className="w-full max-w-sm mt-6 space-y-3">
            <input
              type="tel"
              inputMode="tel"
              aria-label="Phone Number"
              value={loginPhoneInput}
              onChange={(e) => {
                setLoginPhoneInput(e.target.value);
                setAuthError(null);
              }}
              placeholder="Phone Number (e.g. 08012345678)"
              className="w-full h-12 rounded-xl bg-[#F4F5F7] px-4 text-sm text-[#111827] placeholder:text-zinc-400 border border-zinc-200 focus:border-[#00B875] outline-none tabular-nums"
            />

            <div className="flex items-center justify-between h-12 rounded-xl bg-[#F4F5F7] px-4 border border-zinc-200 focus-within:border-[#00B875]">
              <input
                type={showPassDigits ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                aria-label="Enter 6-digit Password"
                value={passwordInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setPasswordInput(val);
                  setAuthError(null);
                }}
                placeholder="Enter 6-digit Password"
                className="w-full bg-transparent text-sm text-[#111827] placeholder:text-zinc-400 outline-none tabular-nums"
              />
              <button
                type="button"
                aria-label={showPassDigits ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassDigits((s) => !s)}
                className="text-zinc-400 hover:text-[#111827] p-1"
              >
                {showPassDigits ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>

            {authError && (
              <p className="text-xs text-rose-600 text-center">{authError}</p>
            )}

            <button
              type="button"
              onClick={() => handlePasswordLogin()}
              disabled={passwordInput.length !== 6 || !loginPhoneInput.trim()}
              className="w-full h-12 rounded-full bg-[#00B875] disabled:bg-[#A7E5CE] text-white font-bold text-sm transition"
            >
              Sign In
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                onChangeScreen('register');
              }}
              className="w-full h-11 rounded-full bg-[#E7FBF2] text-[#008A54] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#D5F5E7] transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create Account</span>
            </button>
          </div>
        </div>

        <div className="pb-6 pt-3 flex justify-center">
          <CbnNdicFooter />
        </div>

        {showHelpModal && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white border border-zinc-200 p-5 text-[#111827] shadow-2xl">
              <div className="flex items-center gap-2 mb-2">
                <HelpCircle className="w-5 h-5 text-[#00B875]" />
                <h3 className="text-base font-bold">Help &amp; Account Info</h3>
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Create a new account to get started. Once registered, you can sign in using your 6-digit password or {biometricPlatform.label}.
              </p>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="mt-4 w-full h-11 rounded-full bg-[#00B875] text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Understood</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const initials = activeUser.profile.nickname.slice(0, 2).toUpperCase();
  return (
    <div className="grow shrink-0 bg-white text-[#111827] flex flex-col justify-between">
      <div className="px-5 pt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onChangeScreen('onboarding')}
          className="text-xs text-zinc-500 hover:text-[#111827]"
        >
          Tour
        </button>
        <button
          type="button"
          onClick={() => setShowHelpModal(true)}
          className="text-sm font-semibold text-[#00B875] hover:underline min-h-[36px] px-2"
        >
          Help
        </button>
      </div>

      <div className="px-6 flex-1 flex flex-col items-center justify-center -mt-6">
        <OPayWordmark size="md" />

        <div className="mt-7 w-16 h-16 rounded-full bg-gradient-to-br from-[#00B875] to-emerald-700 border-2 border-emerald-100 flex items-center justify-center text-xl font-extrabold text-white shadow-md overflow-hidden">
          {activeUser.profile.avatarUrl ? (
            <img
              src={activeUser.profile.avatarUrl}
              alt={activeUser.profile.nickname}
              className="w-full h-full object-cover"
            />
          ) : (
            initials
          )}
        </div>

        <p className="mt-3 text-base font-bold text-[#111827] tracking-tight">
          {activeUser.profile.nickname}({maskPhoneDisplay(activeUser.profile.phone)})
        </p>

        {loginMethod === 'biometric' ? (
          <div className="w-full max-w-xs mt-10 flex flex-col items-center">
            {hasEnrolledBiometrics ? (
              <>
                <button
                  type="button"
                  onClick={handleBiometricVerify}
                  aria-label={biometricPlatform.loginButtonLabel}
                  className={`w-20 h-20 rounded-2xl flex items-center justify-center transition ${
                    biometricScanning
                      ? 'bg-[#E7FBF2] scale-105'
                      : 'bg-[#F4F5F7] hover:bg-[#E7FBF2]'
                  }`}
                >
                  <BiometricIcon
                    className={`w-14 h-14 ${
                      biometricScanning
                        ? 'text-[#00B875] animate-pulse'
                        : 'text-zinc-500'
                    }`}
                  />
                </button>
                <p className="mt-4 text-xs text-zinc-500 text-center">
                  {biometricScanning
                    ? `Verifying ${biometricPlatform.label}...`
                    : biometricPlatform.promptSubtitle}
                </p>
                {authError && (
                  <p className="mt-2.5 text-xs text-rose-600 text-center">
                    {authError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleBiometricVerify}
                  disabled={biometricScanning}
                  className="mt-5 w-52 h-11 rounded-full bg-[#00B875] text-white font-bold text-sm hover:brightness-105 active:scale-[0.98] transition"
                >
                  {biometricScanning
                    ? 'Verifying...'
                    : `Verify ${biometricPlatform.label}`}
                </button>
              </>
            ) : (
              <>
                <div className="w-20 h-20 rounded-2xl bg-[#F4F5F7] flex items-center justify-center">
                  <BiometricIcon className="w-12 h-12 text-zinc-400" />
                </div>
                <p className="mt-4 text-xs text-zinc-600 text-center leading-relaxed">
                  {biometricPlatform.label} is not set up for this account yet. Sign in with your 6-digit password, then tap{' '}
                  <strong>{biometricPlatform.enrollButtonLabel}</strong> in Settings.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setLoginMethod('password');
                  }}
                  className="mt-5 w-56 h-11 rounded-full bg-[#00B875] text-white font-bold text-sm hover:brightness-105 transition"
                >
                  Use 6-Digit Password
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="w-full max-w-sm mt-7">
            <div
              onClick={() => setShowKeypad(true)}
              className={`flex items-center justify-between h-12 rounded-xl bg-[#F4F5F7] px-4 border transition cursor-text ${
                showKeypad ? 'border-[#00B875]' : 'border-zinc-200'
              }`}
            >
              <input
                type={showPassDigits ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                aria-label="Enter 6-digit Password"
                value={passwordInput}
                onFocus={() => setShowKeypad(true)}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setPasswordInput(val);
                  setAuthError(null);
                }}
                placeholder="Enter 6-digit Password"
                className="w-full bg-transparent text-sm text-[#111827] placeholder:text-zinc-400 outline-none tabular-nums"
              />
              <button
                type="button"
                aria-label={showPassDigits ? 'Hide password' : 'Show password'}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowPassDigits((s) => !s);
                }}
                className="text-zinc-400 hover:text-[#111827] p-1"
              >
                {showPassDigits ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>

            <div className="mt-2 flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  onChangeScreen('forgot-password');
                }}
                className="text-xs font-medium text-[#00B875] hover:underline"
              >
                Forgot Password?
              </button>
            </div>

            {authError && (
              <p className="mt-2 text-xs text-rose-600 text-center">{authError}</p>
            )}

            <button
              type="button"
              onClick={() => handlePasswordLogin()}
              disabled={passwordInput.length !== 6}
              className="mt-5 w-full h-12 rounded-full bg-[#00B875] disabled:bg-[#A7E5CE] text-white font-bold text-sm transition"
            >
              Log in
            </button>
          </div>
        )}

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-[#00B875]">
          <button
            type="button"
            onClick={() => setShowSwitchModal(true)}
            className="hover:underline py-1"
          >
            Switch Account
          </button>
          <span className="text-zinc-300">|</span>
          <button
            type="button"
            onClick={() => {
              setAuthError(null);
              setShowKeypad(false);
              setLoginMethod((m) => (m === 'biometric' ? 'password' : 'biometric'));
            }}
            className="hover:underline py-1"
          >
            {loginMethod === 'biometric'
              ? 'Login with Password'
              : biometricPlatform.loginButtonLabel}
          </button>
          <span className="text-zinc-300">|</span>
          <button
            type="button"
            onClick={() => {
              setAuthError(null);
              onChangeScreen('register');
            }}
            className="hover:underline py-1"
          >
            Create Account
          </button>
        </div>
      </div>

      {showKeypad && loginMethod === 'password' ? (
        <NumericKeypad
          onKey={handleKeypadDigit}
          onBackspace={() => setPasswordInput((p) => p.slice(0, -1))}
          onDone={() => setShowKeypad(false)}
          showSubLetters={false}
        />
      ) : (
        <div className="pb-6 pt-3 flex justify-center">
          <CbnNdicFooter />
        </div>
      )}

      {showSwitchModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-zinc-200 p-5 text-[#111827] shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00B875]" />
                <h3 className="text-base font-bold">Switch Account</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSwitchModal(false)}
                className="text-xs text-zinc-500 hover:text-[#111827] px-2 py-1"
              >
                Close
              </button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {allUsers.map((u) => (
                <button
                  key={u.profile.phone}
                  type="button"
                  onClick={() => {
                    onSelectUser(u);
                    setShowSwitchModal(false);
                    setPasswordInput('');
                    setAuthError(null);
                  }}
                  className={`w-full flex items-center justify-between rounded-xl px-3.5 py-3 text-left transition ${
                    u.profile.phone === activeUser.profile.phone
                      ? 'bg-[#E7FBF2] border border-[#00B875]/40'
                      : 'bg-[#F4F5F7] hover:bg-zinc-200/70'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold">{u.profile.fullName}</p>
                    <p className="text-xs text-zinc-500 tabular-nums">
                      +234 {maskPhoneDisplay(u.profile.phone)}
                    </p>
                  </div>
                  {u.profile.phone === activeUser.profile.phone && (
                    <span className="text-xs font-bold text-[#00B875]">Active</span>
                  )}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowSwitchModal(false);
                onChangeScreen('register');
              }}
              className="mt-4 w-full h-11 rounded-full bg-[#00B875] text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create New Account</span>
            </button>
          </div>
        </div>
      )}

      {showHelpModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border border-zinc-200 p-5 text-[#111827] shadow-2xl">
            <div className="flex items-center gap-2 mb-2">
              <HelpCircle className="w-5 h-5 text-[#00B875]" />
              <h3 className="text-base font-bold">Help &amp; Account Info</h3>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Sign in with your 6-digit password or {biometricPlatform.label}. You can set up or manage your {biometricPlatform.label} biometrics anytime in Settings.
            </p>
            <button
              type="button"
              onClick={() => setShowHelpModal(false)}
              className="mt-4 w-full h-11 rounded-full bg-[#00B875] text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Understood</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
