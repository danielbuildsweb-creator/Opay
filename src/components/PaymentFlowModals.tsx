import React, {useState} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Coins,
  PiggyBank,
  Plus,
  Share2,
  Sparkles,
  UserPlus,
  Wallet,
  X,
  FileText,
} from 'lucide-react';
import {PersistedUserState, TransactionRecord} from '../types/opay';
import {formatNaira, getAmountMagnitudeLabel} from '../utils/format';
import {getAvailableBalance} from '../services/simulationEngine';
import {BankAvatarBadge, OPayMark} from './OPayLogo';
import {NumericKeypad} from './NumericKeypad';

export interface PendingPaymentReview {
  title: string;
  recipientName: string;
  recipientAccount: string;
  recipientBank: string;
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

  if (!open || !review) return null;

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
      <div className="fixed inset-0 z-50 bg-[#141516] flex flex-col overflow-y-auto">
        <div className="max-w-md w-full mx-auto flex-1 flex flex-col px-4 pt-4 pb-8">
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => {
                setConnectionSaved(false);
                onClose();
              }}
              className="text-sm font-semibold text-[#00D67D] min-h-[40px] px-3 rounded-lg hover:bg-white/5"
            >
              Done
            </button>
          </div>

          <div className="flex flex-col items-center text-center mt-2">
            <div
              className={`w-14 h-14 rounded-full flex items-center justify-center ${
                isSuccess ? 'bg-[#00D67D]' : 'bg-rose-500'
              }`}
            >
              {isSuccess ? (
                <Check className="w-8 h-8 text-[#111814] stroke-[3]" />
              ) : (
                <X className="w-8 h-8 text-white stroke-[3]" />
              )}
            </div>
            <h2 className="mt-4 text-lg font-semibold text-white">
              {isSuccess
                ? completedTx.category === 'Transfer'
                  ? 'Transfer successful'
                  : `${completedTx.category} successful`
                : 'Transaction failed'}
            </h2>
            <p className="mt-1.5 text-3xl font-extrabold text-white tabular-nums">
              {completedTx.amount.toLocaleString('en-NG', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
            <p className="mt-1 text-[11px] font-medium text-amber-300/90">
              Educational Simulation · No real funds moved
            </p>
          </div>

          <div className="mt-5 rounded-xl bg-[#222325] px-4 py-3 text-center text-xs text-zinc-300 leading-relaxed">
            {isSuccess
              ? completedTx.token
                ? `Meter Token: ${completedTx.token}`
                : 'The recipient account is expected to be credited within 5 minutes, subject to notification by the bank.'
              : completedTx.failureReason ?? 'Simulated transaction could not be completed.'}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onShareReceipt(completedTx)}
              className="flex items-center gap-3 rounded-xl bg-[#222325] hover:bg-[#2A2C2E] px-3.5 py-3 text-left transition min-h-[54px]"
            >
              <span className="w-8 h-8 rounded-lg bg-white text-[#00B86B] flex items-center justify-center shrink-0">
                <Share2 className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-zinc-100">
                Share Receipt
              </span>
            </button>

            <button
              type="button"
              onClick={onAddMoney}
              className="flex items-center gap-3 rounded-xl bg-[#222325] hover:bg-[#2A2C2E] px-3.5 py-3 text-left transition min-h-[54px]"
            >
              <span className="w-8 h-8 rounded-lg bg-white text-[#00B86B] flex items-center justify-center shrink-0">
                <Plus className="w-4 h-4 stroke-[2.5]" />
              </span>
              <span className="text-xs font-semibold text-zinc-100">
                Add Money
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onAddConnection(completedTx);
                setConnectionSaved(true);
              }}
              className="flex items-center gap-3 rounded-xl bg-[#222325] hover:bg-[#2A2C2E] px-3.5 py-3 text-left transition min-h-[54px]"
            >
              <span className="w-8 h-8 rounded-lg bg-white text-[#00B86B] flex items-center justify-center shrink-0">
                {connectionSaved ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
              </span>
              <span className="text-xs font-semibold text-zinc-100">
                {connectionSaved ? 'Saved Favourite' : 'Add to Connections'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onViewDetails(completedTx)}
              className="flex items-center gap-3 rounded-xl bg-[#222325] hover:bg-[#2A2C2E] px-3.5 py-3 text-left transition min-h-[54px]"
            >
              <span className="w-8 h-8 rounded-lg bg-white text-[#00B86B] flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-zinc-100">
                View Details
              </span>
            </button>
          </div>

          <div className="mt-5 rounded-2xl bg-[#222325] p-4">
            <h3 className="text-sm font-bold text-white mb-3">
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
                    <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shrink-0">
                      {b.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {b.title}
                      </p>
                      <p className="text-xs text-zinc-400 truncate">{b.sub}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickAction(b.route)}
                    className="rounded-full bg-[#00D67D] px-5 py-1.5 text-xs font-extrabold text-[#0F1713] shrink-0 min-h-[34px]"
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
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
    >
      {step === 'reminder' && (
        <div className="w-full max-w-md bg-[#202224] rounded-t-3xl sm:rounded-3xl p-5 text-white shadow-2xl border-t border-white/10">
          <h3 className="text-center text-lg font-bold">Reminder</h3>
          <p className="mt-2.5 text-center text-xs text-zinc-300 leading-relaxed">
            Double check the transfer details before you proceed. Please note
            that successful transfers cannot be reversed.
          </p>

          <div className="mt-4 rounded-2xl bg-[#292B2E] p-4 space-y-3 text-sm">
            <h4 className="font-bold text-white text-sm">Transaction Details</h4>
            <div className="flex items-start justify-between gap-3">
              <span className="text-zinc-400">Name</span>
              <span className="font-semibold text-right text-white">
                {review.recipientName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-400">Account No.</span>
              <span className="font-semibold tabular-nums text-white">
                {review.recipientAccount}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-400">Bank</span>
              <span className="font-semibold text-white">
                {review.recipientBank}
              </span>
            </div>
            <div className="flex items-end justify-between gap-3">
              <span className="text-zinc-400">Amount</span>
              <div className="text-right">
                {magnitude && (
                  <span className="inline-block text-[10px] font-semibold bg-zinc-600/70 text-zinc-200 px-2 py-0.5 rounded mb-1">
                    {magnitude}
                  </span>
                )}
                <div className="text-base font-extrabold tabular-nums text-white">
                  {formatNaira(review.amount)}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-full bg-[#153528] text-[#00D67D] font-bold text-sm hover:bg-[#194030] transition"
            >
              Recheck
            </button>
            <button
              type="button"
              onClick={onContinueFromReminder}
              className="h-12 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm hover:brightness-105 transition"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {step === 'confirm' && (
        <div className="w-full max-w-md bg-[#202224] rounded-t-3xl sm:rounded-3xl p-5 text-white shadow-2xl border-t border-white/10">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close payment sheet"
              className="p-2 -ml-2 rounded-full text-zinc-300 hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onProceedToPin}
              className="text-xs font-semibold text-[#00D67D] hover:underline"
            >
              Use Payment PIN
            </button>
          </div>

          <div className="text-center mt-1 mb-4">
            <div className="text-3xl font-extrabold tabular-nums">
              {formatNaira(netDebit)}
            </div>
            {review.discount ? (
              <p className="text-xs text-[#00D67D] mt-0.5">
                Voucher applied: -{formatNaira(review.discount)}
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl bg-[#2A2C2F] p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Bank / Provider</span>
              <div className="flex items-center gap-2 font-semibold">
                <BankAvatarBadge bankName={review.recipientBank} size={20} />
                <span>{review.recipientBank}</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Account / ID</span>
              <span className="font-semibold tabular-nums">
                {review.recipientAccount}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-zinc-400">Name</span>
              <span className="font-semibold text-right max-w-[65%]">
                {review.recipientName}
              </span>
            </div>
            {review.packageName && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400">Package</span>
                <span className="font-semibold text-right">
                  {review.packageName}
                </span>
              </div>
            )}
            <div className="flex items-end justify-between gap-2">
              <span className="text-zinc-400">Amount</span>
              <div className="text-right">
                {magnitude && (
                  <span className="inline-block text-[10px] font-semibold bg-[#114232] text-[#00D67D] px-2 py-0.5 rounded mb-1">
                    {magnitude}
                  </span>
                )}
                <div className="font-bold tabular-nums">
                  {formatNaira(review.amount)}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Fee &amp; VAT</span>
              <span className="font-semibold tabular-nums">
                {formatNaira(review.fee + review.vat)}
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs text-zinc-300 px-1">
            <span className="font-semibold text-white">Payment Method</span>
            <span className="text-zinc-400">All &gt;</span>
          </div>

          <div className="mt-2 rounded-2xl bg-[#2A2C2F] p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-dashed border-white/10">
              <div className="flex items-center gap-2">
                <OPayMark size={20} />
                <span className="font-semibold text-white text-sm">
                  Available Balance ({formatNaira(available)})
                </span>
              </div>
              <span className="w-5 h-5 rounded-full bg-[#00D67D] text-[#0F1713] flex items-center justify-center">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </span>
            </div>
            <div className="flex items-center justify-between text-zinc-400">
              <span>Wallet ({formatNaira(userState.balances.wallet)})</span>
              {userState.balances.wallet > 0 && (
                <span className="tabular-nums text-zinc-200">
                  -{formatNaira(Math.min(userState.balances.wallet, netDebit))}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between text-zinc-300">
              <span>OWealth ({formatNaira(userState.balances.owealth)})</span>
              <span className="tabular-nums font-semibold">
                -
                {formatNaira(
                  Math.max(0, netDebit - userState.balances.wallet)
                )}
              </span>
            </div>
          </div>

          {netDebit > available && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                Insufficient demonstration balance. Tap Add Money or lower amount.
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={netDebit > available}
            onClick={onProceedToPin}
            className="mt-4 w-full h-12 rounded-full bg-[#00D67D] disabled:opacity-40 text-[#0B1711] font-extrabold text-sm hover:brightness-105 active:scale-[0.99] transition"
          >
            Pay
          </button>
        </div>
      )}

      {step === 'pin' && (
        <div className="w-full max-w-md bg-[#202224] rounded-t-3xl sm:rounded-3xl overflow-hidden text-white shadow-2xl border-t border-white/10">
          <div className="p-5 pb-4">
            <div className="relative flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setPin('');
                  onClose();
                }}
                aria-label="Close PIN prompt"
                className="absolute left-0 p-2 rounded-full text-zinc-300 hover:bg-white/10"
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
                    className={`w-13 h-13 rounded-xl bg-[#2E3033] flex items-center justify-center text-xl font-bold transition ${
                      active
                        ? 'border-2 border-[#00D67D]'
                        : 'border border-white/10'
                    }`}
                  >
                    {filled ? '●' : active ? <span className="w-0.5 h-6 bg-[#00D67D] animate-pulse" /> : ''}
                  </div>
                );
              })}
            </div>

            {pinError ? (
              <p className="mt-3 text-center text-xs font-medium text-rose-400">
                {pinError}
              </p>
            ) : (
              <p className="mt-3 text-center text-[11px] text-zinc-400">
                Demo Payment PIN: <strong className="text-zinc-200">{userState.profile.pin4}</strong>
              </p>
            )}

            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={onForgotPin}
                className="text-xs font-semibold text-[#00D67D] hover:underline"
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
        <div className="w-full max-w-xs rounded-3xl bg-[#222325] p-8 flex flex-col items-center justify-center text-center shadow-2xl border border-white/10 mb-auto mt-auto">
          <div className="w-12 h-12 rounded-full border-4 border-[#00D67D]/25 border-t-[#00D67D] animate-spin" />
          <p className="mt-4 text-sm font-semibold text-white">
            Processing Simulated Payment...
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Validating locally with IndexedDB
          </p>
        </div>
      )}
    </div>
  );
};
