import React, {useState} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Coins,
  FileText,
  Fingerprint,
  PiggyBank,
  Plus,
  ScanFace,
  Share2,
  Sparkles,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import {PersistedUserState, TransactionRecord} from '../types/opay';
import {formatNaira, getAmountMagnitudeLabel} from '../utils/format';
import {getAvailableBalance} from '../services/simulationEngine';
import {
  canUseBiometricPayment,
  detectBiometricPlatform,
  verifyDeviceBiometrics,
} from '../services/biometricService';
import {BankAvatarBadge, OPayMark} from './OPayLogo';
import {NumericKeypad} from './NumericKeypad';

export interface PendingPaymentReview {
  title: string;
  recipientName: string;
  recipientAccount: string;
  recipientBank: string;
  recipientBankCode?: string;
  recipientBankLogo?: string | null;
  amount: number;
  fee: number;
  vat: number;
  discount?: number;
  packageName?: string;
  showReminderFirst?: boolean;
}

interface PaymentSheetProps {
  open: boolean;
  step: 'reminder' | 'confirm' | 'pin' | 'processing' | 'result';
  userState: PersistedUserState;
  review: PendingPaymentReview | null;
  completedTx: TransactionRecord | null;
  pinError: string | null;
  onClose: () => void;
  onContinueFromReminder: () => void;
  onProceedToPin: () => void;
  onSubmitPin: (pin4: string) => void;
  onForgotPin: () => void;
  onViewDetails: (tx: TransactionRecord) => void;
  onShareReceipt: (tx: TransactionRecord) => void;
  onAddMoney: () => void;
  onAddConnection: (tx: TransactionRecord) => void;
  onQuickAction: (route: 'airtime' | 'betting' | 'wealth' | 'transfer-opay') => void;
}

export const PaymentFlowModals: React.FC<PaymentSheetProps> = ({
  open,
  step,
  userState,
  review,
  completedTx,
  pinError,
  onClose,
  onContinueFromReminder,
  onProceedToPin,
  onSubmitPin,
  onForgotPin,
  onViewDetails,
  onShareReceipt,
  onAddMoney,
  onAddConnection,
  onQuickAction,
}) => {
  const [pin, setPin] = useState('');
  const [connectionSaved, setConnectionSaved] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioError, setBioError] = useState<string | null>(null);

  if (!open || !review) return null;

  const biometricPlatform = detectBiometricPlatform();
  const BiometricIcon =
    biometricPlatform.kind === 'face' ? ScanFace : Fingerprint;
  const biometricPayEnabled = canUseBiometricPayment(userState);

  const handleBiometricPay = async () => {
    setBioError(null);
    setBioBusy(true);
    const res = await verifyDeviceBiometrics(userState);
    setBioBusy(false);
    if (!res.ok) {
      setBioError(
        res.error ??
          `${biometricPlatform.label} failed. Enter your 4-digit Payment PIN.`
      );
      return;
    }
    setPin('');
    onSubmitPin(userState.profile.pin4);
  };

  const available = getAvailableBalance(userState);
  const netDebit = Math.max(
    0,
    review.amount + review.fee + review.vat - (review.discount ?? 0)
  );
  const magnitude = getAmountMagnitudeLabel(review.amount);

  const handleDigit = (d: string) => {
    if (d === '.' || pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      setTimeout(() => {
        onSubmitPin(next);
        setPin('');
      }, 120);
    }
  };

  const handleBackspace = () => {
    setPin((p) => p.slice(0, -1));
  };

  if (step === 'result' && completedTx) {
    const isSuccess = completedTx.status === 'Successful';
    return (
      <div className="fixed inset-0 z-50 bg-[#F4F5F7] text-[#111827] flex flex-col overflow-y-auto">
        <div className="max-w-md w-full mx-auto flex-1 flex flex-col px-4 pt-4 pb-8">
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => {
                setConnectionSaved(false);
                onClose();
              }}
              className="text-sm font-semibold text-[#00B875] min-h-[40px] px-3 rounded-lg hover:bg-black/5"
            >
              Done
            </button>
          </div>

          <div className="flex flex-col items-center text-center mt-2">
            <div
              className={`w-14 h-14 rounded-full flex items-center justify-center ${
                isSuccess ? 'bg-[#00B875]' : 'bg-rose-500'
              }`}
            >
              {isSuccess ? (
                <Check className="w-8 h-8 text-white stroke-[3]" />
              ) : (
                <X className="w-8 h-8 text-white stroke-[3]" />
              )}
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#111827]">
              {isSuccess
                ? completedTx.category === 'Transfer'
                  ? 'Transfer successful'
                  : `${completedTx.category} successful`
                : 'Transaction failed'}
            </h2>
            <p className="mt-1.5 text-3xl font-extrabold text-[#111827] tabular-nums">
              {completedTx.amount.toLocaleString('en-NG', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
            <p
              className={`mt-1 text-xs font-semibold ${
                isSuccess ? 'text-[#00B875]' : 'text-rose-500'
              }`}
            >
              {isSuccess ? 'Successful' : completedTx.status}
            </p>
          </div>

          <div className="mt-5 rounded-xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-4 py-3 text-center text-xs text-zinc-600 leading-relaxed">
            {isSuccess
              ? completedTx.token
                ? `Meter Token: ${completedTx.token}`
                : 'The recipient account is expected to be credited within 5 minutes, subject to notification by the bank.'
              : completedTx.failureReason ?? 'Transaction could not be completed.'}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onShareReceipt(completedTx)}
              className="flex items-center gap-3 rounded-xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-3.5 py-3 text-left transition min-h-[54px]"
            >
              <span className="w-8 h-8 rounded-lg bg-[#E7FBF2] text-[#00B875] flex items-center justify-center shrink-0">
                <Share2 className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-[#111827]">
                Share Receipt
              </span>
            </button>

            <button
              type="button"
              onClick={onAddMoney}
              className="flex items-center gap-3 rounded-xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-3.5 py-3 text-left transition min-h-[54px]"
            >
              <span className="w-8 h-8 rounded-lg bg-[#E7FBF2] text-[#00B875] flex items-center justify-center shrink-0">
                <Plus className="w-4 h-4 stroke-[2.5]" />
              </span>
              <span className="text-xs font-semibold text-[#111827]">
                Add Money
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onAddConnection(completedTx);
                setConnectionSaved(true);
              }}
              className="flex items-center gap-3 rounded-xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-3.5 py-3 text-left transition min-h-[54px]"
            >
              <span className="w-8 h-8 rounded-lg bg-[#E7FBF2] text-[#00B875] flex items-center justify-center shrink-0">
                {connectionSaved ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
              </span>
              <span className="text-xs font-semibold text-[#111827]">
                {connectionSaved ? 'Saved Favourite' : 'Add to Connections'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onViewDetails(completedTx)}
              className="flex items-center gap-3 rounded-xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-3.5 py-3 text-left transition min-h-[54px]"
            >
              <span className="w-8 h-8 rounded-lg bg-[#E7FBF2] text-[#00B875] flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-[#111827]">
                View Details
              </span>
            </button>
          </div>

          <div className="mt-5 rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
            <h3 className="text-sm font-bold text-[#111827] mb-3">
              Special Bonus For You
            </h3>
            <div className="space-y-3.5">
              {[
                {
                  title: 'Get your cashback!',
                  sub: 'Top up & enjoy bonus Now!',
                  icon: <Coins className="w-5 h-5 text-amber-500" />,
                  route: 'airtime' as const,
                },
                {
                  title: 'Bet smart, win big!',
                  sub: 'Speed Up Your Wins Today!',
                  icon: <Sparkles className="w-5 h-5 text-indigo-500" />,
                  route: 'betting' as const,
                },
                {
                  title: "Don't Miss Out",
                  sub: 'Balance with Daily Interest',
                  icon: <PiggyBank className="w-5 h-5 text-emerald-500" />,
                  route: 'wealth' as const,
                },
                {
                  title: 'Transfer to OPay',
                  sub: 'Enjoy 100% Success & Instant',
                  icon: <Wallet className="w-5 h-5 text-violet-500" />,
                  route: 'transfer-opay' as const,
                },
              ].map((b) => (
                <div
                  key={b.title}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#F4F6F8] flex items-center justify-center shrink-0">
                      {b.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#111827] truncate">
                        {b.title}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">{b.sub}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickAction(b.route)}
                    className="rounded-full bg-[#00B875] px-5 py-1.5 text-xs font-extrabold text-white shrink-0 min-h-[34px]"
                  >
                    GO
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
    >
      {step === 'reminder' && (
        <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 text-[#111827] shadow-2xl">
          <h3 className="text-center text-lg font-bold">Reminder</h3>
          <p className="mt-2.5 text-center text-xs text-zinc-500 leading-relaxed">
            Double check the transfer details before you proceed. Please note
            that successful transfers cannot be reversed.
          </p>

          <div className="mt-4 rounded-2xl bg-[#F4F6F8] p-4 space-y-3 text-sm">
            <h4 className="font-bold text-[#111827] text-sm">Transaction Details</h4>
            <div className="flex items-start justify-between gap-3">
              <span className="text-zinc-500">Name</span>
              <span className="font-semibold text-right text-[#111827]">
                {review.recipientName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500">Account No.</span>
              <span className="font-semibold tabular-nums text-[#111827]">
                {review.recipientAccount}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500">Bank</span>
              <span className="font-semibold text-[#111827]">
                {review.recipientBank}
              </span>
            </div>
            <div className="flex items-end justify-between gap-3">
              <span className="text-zinc-500">Amount</span>
              <div className="text-right">
                {magnitude && (
                  <span className="inline-block text-[10px] font-semibold bg-[#E7FBF2] text-[#008A54] px-2 py-0.5 rounded mb-1">
                    {magnitude}
                  </span>
                )}
                <div className="text-base font-extrabold tabular-nums text-[#111827]">
                  {formatNaira(review.amount)}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-full bg-[#E7FBF2] text-[#00B875] font-bold text-sm hover:bg-[#D5F5E7] transition"
            >
              Recheck
            </button>
            <button
              type="button"
              onClick={onContinueFromReminder}
              className="h-12 rounded-full bg-[#00B875] text-white font-bold text-sm hover:brightness-105 transition"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {step === 'confirm' && (
        <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 text-[#111827] shadow-2xl">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close payment sheet"
              className="p-2 -ml-2 rounded-full text-zinc-500 hover:bg-zinc-100"
            >
              <X className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onProceedToPin}
              className="text-xs font-semibold text-[#00B875] hover:underline"
            >
              Use Payment PIN
            </button>
          </div>

          <div className="text-center mt-1 mb-4">
            <div className="text-3xl font-extrabold tabular-nums text-[#111827]">
              {formatNaira(netDebit)}
            </div>
            {review.discount ? (
              <p className="text-xs text-[#00B875] mt-0.5 font-semibold">
                Voucher applied: -{formatNaira(review.discount)}
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl bg-[#F4F6F8] p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-500">Bank / Provider</span>
              <div className="flex items-center gap-2 font-semibold text-[#111827] min-w-0">
                <BankAvatarBadge
                  bankName={review.recipientBank}
                  logo={review.recipientBankLogo}
                  singleLetterFallback={Boolean(review.recipientBankLogo)}
                  size={20}
                />
                <span className="truncate">{review.recipientBank}</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-500">Account / ID</span>
              <span className="font-semibold tabular-nums text-[#111827]">
                {review.recipientAccount}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-zinc-500">Name</span>
              <span className="font-semibold text-right max-w-[65%] text-[#111827]">
                {review.recipientName}
              </span>
            </div>
            {review.packageName && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500">Package</span>
                <span className="font-semibold text-right text-[#111827]">
                  {review.packageName}
                </span>
              </div>
            )}
            <div className="flex items-end justify-between gap-2">
              <span className="text-zinc-500">Amount</span>
              <div className="text-right">
                {magnitude && (
                  <span className="inline-block text-[10px] font-semibold bg-[#E7FBF2] text-[#008A54] px-2 py-0.5 rounded mb-1">
                    {magnitude}
                  </span>
                )}
                <div className="font-bold tabular-nums text-[#111827]">
                  {formatNaira(review.amount)}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-500">Fee &amp; VAT</span>
              <span className="font-semibold tabular-nums text-[#111827]">
                {formatNaira(review.fee + review.vat)}
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs text-zinc-600 px-1">
            <span className="font-semibold text-[#111827]">Payment Method</span>
            <span className="text-zinc-400">All &gt;</span>
          </div>

          <div className="mt-2 rounded-2xl bg-[#F4F6F8] p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-dashed border-zinc-200">
              <div className="flex items-center gap-2">
                <OPayMark size={20} />
                <span className="font-semibold text-[#111827] text-sm">
                  Available Balance ({formatNaira(available)})
                </span>
              </div>
              <span className="w-5 h-5 rounded-full bg-[#00B875] text-white flex items-center justify-center">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </span>
            </div>
            <div className="flex items-center justify-between text-zinc-500">
              <span>Wallet ({formatNaira(userState.balances.wallet)})</span>
              {userState.balances.wallet > 0 && (
                <span className="tabular-nums text-[#111827] font-semibold">
                  -{formatNaira(Math.min(userState.balances.wallet, netDebit))}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between text-zinc-600">
              <span>OWealth ({formatNaira(userState.balances.owealth)})</span>
              <span className="tabular-nums font-semibold text-[#111827]">
                -
                {formatNaira(
                  Math.max(0, netDebit - userState.balances.wallet)
                )}
              </span>
            </div>
          </div>

          {netDebit > available && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                Insufficient balance. Tap Add Money or lower amount.
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={netDebit > available}
            onClick={onProceedToPin}
            className="mt-4 w-full h-12 rounded-full bg-[#00B875] disabled:opacity-40 text-white font-extrabold text-sm hover:brightness-105 active:scale-[0.99] transition"
          >
            Pay
          </button>
        </div>
      )}

      {step === 'pin' && (
        <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden text-[#111827] shadow-2xl">
          <div className="p-5 pb-4">
            <div className="relative flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setPin('');
                  onClose();
                }}
                aria-label="Close PIN prompt"
                className="absolute left-0 p-2 rounded-full text-zinc-500 hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-base font-bold">Enter Payment PIN</h3>
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              {[0, 1, 2, 3].map((idx) => {
                const filled = idx < pin.length;
                const active = idx === pin.length;
                return (
                  <div
                    key={idx}
                    className={`w-13 h-13 rounded-xl bg-[#F4F6F8] flex items-center justify-center text-xl font-bold transition ${
                      active
                        ? 'border-2 border-[#00B875]'
                        : 'border border-zinc-200'
                    }`}
                  >
                    {filled ? '●' : active ? <span className="w-0.5 h-6 bg-[#00B875] animate-pulse" /> : ''}
                  </div>
                );
              })}
            </div>

            {bioError ? (
              <p className="mt-3 text-center text-xs font-medium text-rose-600">
                {bioError}
              </p>
            ) : pinError ? (
              <p className="mt-3 text-center text-xs font-medium text-rose-600">
                {pinError}
              </p>
            ) : (
              <p className="mt-3 text-center text-[11px] text-zinc-500">
                Payment PIN: <strong className="text-[#111827]">{userState.profile.pin4}</strong>
              </p>
            )}

            {biometricPayEnabled && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  disabled={bioBusy}
                  onClick={handleBiometricPay}
                  className="inline-flex items-center gap-2 rounded-full bg-[#E7FBF2] hover:bg-[#D5F5E7] border border-[#00B875]/30 px-4 py-2 text-xs font-bold text-[#008A54] disabled:opacity-60 transition"
                >
                  <BiometricIcon className="w-4 h-4 text-[#00B875]" />
                  <span>
                    {bioBusy
                      ? `Verifying ${biometricPlatform.label}...`
                      : biometricPlatform.paymentButtonLabel}
                  </span>
                </button>
              </div>
            )}

            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={onForgotPin}
                className="text-xs font-semibold text-[#00B875] hover:underline"
              >
                Forgot Payment PIN?
              </button>
            </div>
          </div>

          <NumericKeypad
            onKey={handleDigit}
            onBackspace={handleBackspace}
            showSubLetters={false}
          />
        </div>
      )}

      {step === 'processing' && (
        <div
          role="status"
          aria-label="Loading"
          className="opay-loader-card w-28 h-28 rounded-[28px] bg-white/95 dark:bg-[#171B21]/95 backdrop-blur-md flex items-center justify-center shadow-[0_18px_48px_rgba(0,0,0,0.16)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.6)] border border-zinc-200/80 dark:border-[#272D38] my-auto"
        >
          <div className="relative w-[68px] h-[68px] flex items-center justify-center">
            {/* Soft ambient pulse halo */}
            <div className="opay-loader-pulse absolute inset-0 rounded-full bg-[#00B875]/12 dark:bg-[#00B875]/20" />

            {/* Smooth animated loading ring */}
            <svg
              viewBox="0 0 68 68"
              className="opay-loader-spin absolute inset-0 w-full h-full"
              aria-hidden="true"
            >
              <circle
                cx="34"
                cy="34"
                r="28"
                fill="none"
                strokeWidth="3.5"
                className="stroke-emerald-500/15 dark:stroke-white/10"
              />
              <circle
                cx="34"
                cy="34"
                r="28"
                fill="none"
                stroke="#00B875"
                strokeWidth="3.75"
                strokeLinecap="round"
                className="opay-loader-dash"
              />
            </svg>

            {/* Centered OPay logo */}
            <div className="opay-loader-logo relative z-10 w-11 h-11 rounded-full bg-[#F4FBF8] dark:bg-[#1E242E] flex items-center justify-center shadow-xs">
              <OPayMark size={26} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
