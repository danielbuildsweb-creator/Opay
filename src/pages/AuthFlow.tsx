import React, {useEffect, useState} from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  ScanFace,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {AuthScreen, PersistedUserState} from '../types/opay';
import {maskPhoneDisplay} from '../utils/format';
import {
  createRegisteredUser,
  generateSimulatedOtp,
  resetUserPassword,
  validateRegistrationInput,
  verifyLoginPassword,
} from '../services/authService';
import {CbnNdicFooter, OPayMark, OPayWordmark} from '../components/OPayLogo';
import {NumericKeypad} from '../components/NumericKeypad';

interface AuthFlowProps {
  screen: AuthScreen;
  allUsers: PersistedUserState[];
  activeUser: PersistedUserState;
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
  // Login states
  const [loginMethod, setLoginMethod] = useState<'face' | 'password'>(
    activeUser.profile.faceIdEnabled ? 'face' : 'password'
  );
  const [passwordInput, setPasswordInput] = useState('');
  const [showKeypad, setShowKeypad] = useState(false);
  const [showPassDigits, setShowPassDigits] = useState(false);
  const [faceScanning, setFaceScanning] = useState(false);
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
  const [regOtpSent, setRegOtpSent] = useState<string | null>(null);
  const [regOtpInput, setRegOtpInput] = useState('');
  const [regError, setRegError] = useState<string | null>(null);

  // Forgot password state
  const [fpPhone, setFpPhone] = useState(activeUser.profile.phone);
  const [fpOtpSent, setFpOtpSent] = useState<string | null>(null);
  const [fpOtpInput, setFpOtpInput] = useState('');
  const [fpNewPass, setFpNewPass] = useState('');
  const [fpConfirmPass, setFpConfirmPass] = useState('');
  const [fpMessage, setFpMessage] = useState<string | null>(null);

  useEffect(() => {
    if (screen === 'splash') {
      const timer = setTimeout(() => {
        onChangeScreen('login');
      }, 1100);
      return () => clearTimeout(timer);
    }
  }, [screen, onChangeScreen]);

  const handleFaceVerify = () => {
    setAuthError(null);
    setFaceScanning(true);
    setTimeout(() => {
      setFaceScanning(false);
      onAuthenticated(activeUser);
    }, 650);
  };

  const handlePasswordLogin = (attempt = passwordInput) => {
    const res = verifyLoginPassword(activeUser, attempt);
    if (!res.ok) {
      setAuthError(res.error ?? 'Invalid password');
      return;
    }
    setAuthError(null);
    setPasswordInput('');
    onAuthenticated(activeUser);
  };

  const handleKeypadDigit = (digit: string) => {
    if (digit === '.' || passwordInput.length >= 6) return;
    const next = passwordInput + digit;
    setPasswordInput(next);
    setAuthError(null);
    if (next.length === 6) {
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
      (u) => u.profile.phone === regPhone.replace(/\D/g, '').slice(-10)
    );
    if (existing) {
      setRegError('An account with this phone number already exists locally.');
      return;
    }
    setRegError(null);
    setRegOtpSent(generateSimulatedOtp());
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regOtpSent || regOtpInput.trim() !== regOtpSent) {
      setRegError('Enter the 6-digit simulated OTP shown above.');
      return;
    }
    const newUser = createRegisteredUser({
      phone: regPhone,
      fullName: regName,
      email: regEmail,
      password6: regPass,
      pin4: regPin,
    });
    await onRegisterUser(newUser);
    onAuthenticated(newUser);
  };

  const handleSendFpOtp = () => {
    const clean = fpPhone.replace(/\D/g, '').slice(-10);
    const target = allUsers.find((u) => u.profile.phone === clean);
    if (!target) {
      setAuthError('Phone number not found in local simulator accounts.');
      return;
    }
    setAuthError(null);
    setFpOtpSent(generateSimulatedOtp());
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fpOtpSent || fpOtpInput.trim() !== fpOtpSent) {
      setAuthError('Invalid simulated OTP code.');
      return;
    }
    const clean = fpPhone.replace(/\D/g, '').slice(-10);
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
    setFpMessage('Password updated locally. You can log in now.');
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
            Educational PWA Simulator
          </span>
        </div>
      </div>
    );
  }

  if (screen === 'onboarding') {
    const slides = [
      {
        title: 'We are Beyond Banking',
        desc: 'Explore instant transfers, savings, and utility payments in a safe, local educational fintech sandbox.',
      },
      {
        title: 'Zero-Fee OPay Transfers',
        desc: 'Practice account-name enquiries, Payment PIN authorization, and downloadable receipts with no real money.',
      },
      {
        title: 'Grow Savings with OWealth',
        desc: 'Inspect daily interest calculations, SafeBox, Targets, and offline-first IndexedDB persistence.',
      },
    ];
    const current = slides[slideIdx];
    return (
      <div className="grow shrink-0 bg-[#191A1C] text-white flex flex-col justify-between p-6">
        <div className="flex items-center justify-between">
          <OPayWordmark size="sm" />
          <button
            type="button"
            onClick={() => onChangeScreen('login')}
            className="text-xs font-semibold text-[#00D67D] px-3 py-2"
          >
            Skip
          </button>
        </div>

        <div className="my-auto py-8 text-center flex flex-col items-center">
          <div className="w-24 h-24 rounded-full bg-[#00D67D]/15 border border-[#00D67D]/30 flex items-center justify-center mb-6">
            <OPayMark size={52} />
          </div>
          <h2 className="text-2xl font-extrabold text-balance">{current.title}</h2>
          <p className="mt-3 text-sm text-zinc-300 max-w-xs leading-relaxed">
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
                  idx === slideIdx ? 'w-6 bg-[#00D67D]' : 'w-2 bg-zinc-600'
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
              className="w-full h-12 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onChangeScreen('register')}
              className="w-full h-12 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
            >
              Create Sandbox Account
            </button>
          )}
          <button
            type="button"
            onClick={() => onChangeScreen('login')}
            className="w-full h-11 rounded-full bg-[#26282B] text-white font-semibold text-sm"
          >
            Log in to Demo Account
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'register') {
    return (
      <div className="min-h-full bg-[#191A1C] text-white flex flex-col p-5 overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => onChangeScreen('login')}
            aria-label="Back to login"
            className="p-2 -ml-2 rounded-full hover:bg-white/10"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold">Create Educational Account</h1>
          <div className="w-8" />
        </div>

        <div className="rounded-xl bg-[#153528]/60 border border-[#00D67D]/30 px-3.5 py-2.5 text-xs text-emerald-200 mb-4">
          Local simulation only. Your profile starts with ₦10,000.00 demo
          OWealth funds stored in IndexedDB.
        </div>

        <form onSubmit={handleCompleteRegistration} className="space-y-3.5 flex-1">
          <div>
            <label className="block text-xs text-zinc-400 mb-1" htmlFor="reg-phone">
              Phone Number (10 or 11 digits)
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="08012345678"
              className="w-full h-11 rounded-xl bg-[#26282B] px-3.5 text-sm text-white placeholder:text-zinc-500 border border-white/10 focus:border-[#00D67D] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1" htmlFor="reg-name">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="CHINONSO BRIGHT OKAFOR"
              className="w-full h-11 rounded-xl bg-[#26282B] px-3.5 text-sm text-white placeholder:text-zinc-500 border border-white/10 focus:border-[#00D67D] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1" htmlFor="reg-email">
              Email (Optional)
            </label>
            <input
              id="reg-email"
              type="email"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              placeholder="student@example.com"
              className="w-full h-11 rounded-xl bg-[#26282B] px-3.5 text-sm text-white placeholder:text-zinc-500 border border-white/10 focus:border-[#00D67D] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1" htmlFor="reg-pass">
                6-digit Password
              </label>
              <input
                id="reg-pass"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={regPass}
                onChange={(e) => setRegPass(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full h-11 rounded-xl bg-[#26282B] px-3.5 text-sm text-white border border-white/10 focus:border-[#00D67D] outline-none tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1" htmlFor="reg-confirm">
                Confirm Password
              </label>
              <input
                id="reg-confirm"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={regConfirm}
                onChange={(e) => setRegConfirm(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full h-11 rounded-xl bg-[#26282B] px-3.5 text-sm text-white border border-white/10 focus:border-[#00D67D] outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1" htmlFor="reg-pin">
              4-digit Payment PIN
            </label>
            <input
              id="reg-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={regPin}
              onChange={(e) => setRegPin(e.target.value.replace(/\D/g, ''))}
              placeholder="1234"
              className="w-full h-11 rounded-xl bg-[#26282B] px-3.5 text-sm text-white border border-white/10 focus:border-[#00D67D] outline-none tabular-nums"
            />
          </div>

          {regOtpSent && (
            <div className="rounded-xl bg-[#26282B] border border-[#00D67D]/40 p-3.5 space-y-2">
              <p className="text-xs text-[#00D67D] font-semibold">
                Simulated SMS OTP: <span className="font-mono text-sm tracking-widest">{regOtpSent}</span>
              </p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={regOtpInput}
                onChange={(e) => setRegOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                className="w-full h-10 rounded-lg bg-[#1C1D1F] px-3 text-sm text-white border border-white/10 outline-none tabular-nums"
              />
            </div>
          )}

          {regError && (
            <p className="text-xs font-medium text-rose-400">{regError}</p>
          )}

          {!regOtpSent ? (
            <button
              type="button"
              onClick={handleSendRegOtp}
              className="w-full h-12 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
            >
              Send Simulated OTP
            </button>
          ) : (
            <button
              type="submit"
              className="w-full h-12 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
            >
              Verify OTP &amp; Create Account
            </button>
          )}
        </form>
      </div>
    );
  }

  if (screen === 'forgot-password') {
    return (
      <div className="min-h-full bg-[#191A1C] text-white flex flex-col p-5">
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={() => onChangeScreen('login')}
            aria-label="Back to login"
            className="p-2 -ml-2 rounded-full hover:bg-white/10"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold">Reset 6-digit Password</h1>
          <div className="w-8" />
        </div>

        <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1" htmlFor="fp-phone">
              Registered Phone Number
            </label>
            <input
              id="fp-phone"
              type="tel"
              value={fpPhone}
              onChange={(e) => setFpPhone(e.target.value)}
              className="w-full h-11 rounded-xl bg-[#26282B] px-3.5 text-sm text-white border border-white/10 outline-none tabular-nums"
            />
          </div>

          {!fpOtpSent ? (
            <button
              type="button"
              onClick={handleSendFpOtp}
              className="w-full h-11 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
            >
              Request Simulated OTP
            </button>
          ) : (
            <>
              <div className="rounded-xl bg-[#26282B] border border-[#00D67D]/40 p-3 text-xs text-[#00D67D]">
                Simulated OTP Code: <strong className="font-mono text-sm">{fpOtpSent}</strong>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={fpOtpInput}
                onChange={(e) => setFpOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                className="w-full h-11 rounded-xl bg-[#26282B] px-3.5 text-sm text-white border border-white/10 outline-none tabular-nums"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={fpNewPass}
                onChange={(e) => setFpNewPass(e.target.value.replace(/\D/g, ''))}
                placeholder="New 6-digit Password"
                className="w-full h-11 rounded-xl bg-[#26282B] px-3.5 text-sm text-white border border-white/10 outline-none tabular-nums"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={fpConfirmPass}
                onChange={(e) => setFpConfirmPass(e.target.value.replace(/\D/g, ''))}
                placeholder="Confirm 6-digit Password"
                className="w-full h-11 rounded-xl bg-[#26282B] px-3.5 text-sm text-white border border-white/10 outline-none tabular-nums"
              />
              <button
                type="submit"
                className="w-full h-12 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
              >
                Reset Password
              </button>
            </>
          )}

          {authError && <p className="text-xs text-rose-400">{authError}</p>}
          {fpMessage && (
            <p className="text-xs text-[#00D67D] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {fpMessage}
            </p>
          )}
        </form>
      </div>
    );
  }

  // LOGIN SCREEN (IMG_2326, IMG_2362, IMG_2363)
  const initials = activeUser.profile.nickname.slice(0, 2).toUpperCase();
  return (
    <div className="grow shrink-0 bg-[#1C1D1E] text-white flex flex-col justify-between">
      <div className="px-5 pt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onChangeScreen('onboarding')}
          className="text-xs text-zinc-400 hover:text-white"
        >
          Tour
        </button>
        <button
          type="button"
          onClick={() => setShowHelpModal(true)}
          className="text-sm font-semibold text-[#00D67D] hover:underline min-h-[36px] px-2"
        >
          Help
        </button>
      </div>

      <div className="px-6 flex-1 flex flex-col items-center justify-center -mt-6">
        <OPayWordmark size="md" />

        <div className="mt-7 w-16 h-16 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 border-2 border-white/20 flex items-center justify-center text-xl font-extrabold text-white shadow-lg overflow-hidden">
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

        <p className="mt-3 text-base font-bold text-white tracking-tight">
          {activeUser.profile.nickname}({maskPhoneDisplay(activeUser.profile.phone)})
        </p>

        {loginMethod === 'face' ? (
          <div className="w-full max-w-xs mt-10 flex flex-col items-center">
            <button
              type="button"
              onClick={handleFaceVerify}
              aria-label="Verify Face ID"
              className={`w-20 h-20 rounded-2xl flex items-center justify-center transition ${
                faceScanning
                  ? 'bg-[#00D67D]/20 scale-105'
                  : 'bg-white/[0.03] hover:bg-white/[0.06]'
              }`}
            >
              <ScanFace
                className={`w-14 h-14 ${
                  faceScanning ? 'text-[#00D67D] animate-pulse' : 'text-zinc-400'
                }`}
              />
            </button>
            <p className="mt-4 text-xs text-zinc-400">
              {faceScanning ? 'Verifying Face ID...' : 'Click to log in with Face'}
            </p>
            <button
              type="button"
              onClick={handleFaceVerify}
              className="mt-5 w-48 h-11 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm hover:brightness-105 active:scale-[0.98] transition"
            >
              {faceScanning ? 'Verifying...' : 'Verify Face'}
            </button>
          </div>
        ) : (
          <div className="w-full max-w-sm mt-7">
            <div
              onClick={() => setShowKeypad(true)}
              className={`flex items-center justify-between h-12 rounded-xl bg-[#27282A] px-4 border transition cursor-text ${
                showKeypad ? 'border-[#00D67D]' : 'border-white/10'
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
                className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none tabular-nums"
              />
              <button
                type="button"
                aria-label={showPassDigits ? 'Hide password' : 'Show password'}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowPassDigits((s) => !s);
                }}
                className="text-zinc-400 hover:text-white p-1"
              >
                {showPassDigits ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>

            <div className="mt-2 flex items-center justify-between">
              <span className="text-[11px] text-zinc-500">
                Demo PIN/Pass: <strong className="text-zinc-300">{activeUser.profile.password6}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  onChangeScreen('forgot-password');
                }}
                className="text-xs font-medium text-[#00D67D] hover:underline"
              >
                Forgot Password?
              </button>
            </div>

            {authError && (
              <p className="mt-2 text-xs text-rose-400 text-center">{authError}</p>
            )}

            <button
              type="button"
              onClick={() => handlePasswordLogin()}
              disabled={passwordInput.length !== 6}
              className="mt-5 w-full h-12 rounded-full bg-[#00D67D] disabled:bg-[#134D37] disabled:text-zinc-400 text-[#0B1711] font-bold text-sm transition"
            >
              Log in
            </button>
          </div>
        )}

        <div className="mt-7 flex items-center justify-center gap-4 text-xs font-semibold text-[#00D67D]">
          <button
            type="button"
            onClick={() => setShowSwitchModal(true)}
            className="hover:underline py-1"
          >
            Switch Account
          </button>
          <span className="text-zinc-600">|</span>
          <button
            type="button"
            onClick={() => {
              setAuthError(null);
              setShowKeypad(false);
              setLoginMethod((m) => (m === 'face' ? 'password' : 'face'));
            }}
            className="hover:underline py-1"
          >
            {loginMethod === 'face' ? 'Login with Password' : 'Login with Face ID'}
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
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#222325] border border-white/10 p-5 text-white">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00D67D]" />
                <h3 className="text-base font-bold">Switch Local Account</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSwitchModal(false)}
                className="text-xs text-zinc-400 hover:text-white px-2 py-1"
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
                      ? 'bg-[#153528] border border-[#00D67D]/40'
                      : 'bg-[#2B2D30] hover:bg-[#333539]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold">{u.profile.fullName}</p>
                    <p className="text-xs text-zinc-400 tabular-nums">
                      +234 {u.profile.phone} · Pass: {u.profile.password6}
                    </p>
                  </div>
                  {u.profile.phone === activeUser.profile.phone && (
                    <span className="text-xs font-bold text-[#00D67D]">Active</span>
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
              className="mt-4 w-full h-11 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>Register New Account</span>
            </button>
          </div>
        </div>
      )}

      {showHelpModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#222325] border border-white/10 p-5 text-white">
            <div className="flex items-center gap-2 mb-2">
              <HelpCircle className="w-5 h-5 text-[#00D67D]" />
              <h3 className="text-base font-bold">Educational Simulator Help</h3>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              This OPay interface is an interactive educational simulation stored
              locally in your browser&apos;s IndexedDB. No real bank accounts or
              money transfers are connected.
            </p>
            <div className="mt-3 rounded-xl bg-[#2B2D30] p-3 text-xs space-y-1 text-zinc-300">
              <p>
                <strong className="text-white">Default Demo Phone:</strong> 7017112627
              </p>
              <p>
                <strong className="text-white">6-Digit Login Password:</strong> 123456
              </p>
              <p>
                <strong className="text-white">4-Digit Payment PIN:</strong> 1234
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowHelpModal(false)}
              className="mt-4 w-full h-11 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm flex items-center justify-center gap-2"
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
