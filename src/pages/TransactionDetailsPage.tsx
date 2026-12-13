import React, {useState} from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Copy,
  Headphones,
  X,
} from 'lucide-react';
import {TransactionRecord} from '../types/opay';
import {
  formatNaira,
  formatReceiptDateTime,
  formatShortTimelineTime,
} from '../utils/format';
import {BankAvatarBadge} from '../components/OPayLogo';

interface TransactionDetailsPageProps {
  transaction: TransactionRecord;
  onBack: () => void;
  onShareReceipt: (tx: TransactionRecord) => void;
}

export const TransactionDetailsPage: React.FC<TransactionDetailsPageProps> = ({
  transaction,
  onBack,
  onShareReceipt,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [issueSubmitted, setIssueSubmitted] = useState(false);

  const isSuccess = transaction.status === 'Successful';
  const timelineTime = formatShortTimelineTime(transaction.createdAt);

  const copyValue = (label: string, val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1800);
  };

  return (
    <div className="min-h-full bg-[#141516] text-white flex flex-col justify-between pb-6">
      <div>
        <header className="px-4 py-3 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="p-2 -ml-2 rounded-full hover:bg-white/10"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold">Transaction Details</h1>
          <button
            type="button"
            onClick={() => setShowIssueModal(true)}
            aria-label="Support"
            className="p-2 -mr-2 rounded-full text-[#00D67D] hover:bg-white/10"
          >
            <Headphones className="w-5 h-5" />
          </button>
        </header>

        <div className="px-3.5 space-y-3.5 mt-4">
          {/* Primary Status & 3-step Timeline Card (IMG_2360) */}
          <section className="relative rounded-2xl bg-[#222325] pt-8 pb-4 px-4 text-center">
            <div className="absolute -top-5 left-1/2 -translate-x-1/2">
              <BankAvatarBadge
                bankName={
                  transaction.direction === 'in'
                    ? transaction.senderBank
                    : transaction.recipientBank
                }
                size={42}
              />
            </div>

            <p className="text-sm font-medium text-zinc-200 max-w-xs mx-auto leading-snug">
              {transaction.title}
            </p>
            <p className="mt-2 text-3xl font-extrabold text-white tabular-nums">
              {formatNaira(transaction.amount)}
            </p>
            <p
              className={`mt-1 text-xs font-semibold ${
                isSuccess ? 'text-[#00D67D]' : 'text-rose-400'
              }`}
            >
              {transaction.status}
            </p>

            {/* 3-Step Settlement Timeline */}
            <div className="mt-5 grid grid-cols-3 items-start relative text-center">
              <div className="absolute top-2.5 left-[18%] right-[18%] h-0.5 bg-[#00D67D]" />
              {[
                {label: 'Payment\nsuccessful', time: timelineTime},
                {label: 'Processing\nby bank', time: timelineTime},
                {
                  label: isSuccess ? 'Received\nby bank' : 'Failed\nat bank',
                  time: timelineTime,
                },
              ].map((step, i) => (
                <div key={i} className="relative flex flex-col items-center z-10">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center ${
                      !isSuccess && i === 2
                        ? 'bg-rose-500 text-white'
                        : 'bg-[#00D67D] text-[#0B1711]'
                    }`}
                  >
                    {!isSuccess && i === 2 ? (
                      <X className="w-3 h-3 stroke-[3]" />
                    ) : (
                      <Check className="w-3 h-3 stroke-[3]" />
                    )}
                  </span>
                  <span className="mt-1.5 text-[11px] font-medium text-zinc-200 whitespace-pre-line leading-tight">
                    {step.label}
                  </span>
                  <span className="mt-1 text-[10px] text-zinc-500 tabular-nums">
                    {step.time}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl bg-[#2B2D30] px-3 py-2.5 text-[11px] text-zinc-300 leading-relaxed">
              {isSuccess
                ? transaction.token
                  ? `Prepaid Meter Token: ${transaction.token}`
                  : 'The recipient account is expected to be credited within 5 minutes, subject to notification by the bank.'
                : transaction.failureReason ?? 'Simulated transaction failed.'}
            </div>
          </section>

          {/* Details Card */}
          <section className="rounded-2xl bg-[#222325] p-4 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Transaction Details</h2>

            <div className="flex items-start justify-between gap-3">
              <span className="text-zinc-400">
                {transaction.direction === 'in'
                  ? 'Sender Details'
                  : 'Recipient Details'}
              </span>
              <div className="text-right font-semibold text-white">
                <p>
                  {transaction.direction === 'in'
                    ? transaction.senderName
                    : transaction.recipientName}
                </p>
                <p className="text-zinc-300 mt-0.5 tabular-nums">
                  {transaction.direction === 'in'
                    ? `${transaction.senderBank} | ${transaction.senderAccount}`
                    : `${transaction.recipientBank} | ${transaction.recipientAccount}`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Transaction No.</span>
              <button
                type="button"
                onClick={() => copyValue('Transaction No.', transaction.reference)}
                className="inline-flex items-center gap-1.5 font-semibold text-white tabular-nums"
              >
                <span>{transaction.reference}</span>
                <Copy className="w-3.5 h-3.5 text-zinc-400" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Payment Method</span>
              <span className="font-semibold text-white inline-flex items-center gap-1">
                <span>{transaction.paymentMethod}</span>
                <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Charges &amp; VAT</span>
              <span className="font-semibold text-white tabular-nums">
                {formatNaira(transaction.fee + transaction.vat)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Transaction Date</span>
              <span className="font-semibold text-white tabular-nums">
                {formatReceiptDateTime(transaction.createdAt)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Session ID</span>
              <button
                type="button"
                onClick={() => copyValue('Session ID', transaction.sessionId)}
                className="inline-flex items-center gap-1.5 font-semibold text-white tabular-nums max-w-[65%] truncate"
              >
                <span className="truncate">{transaction.sessionId}</span>
                <Copy className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              </button>
            </div>

            {transaction.token && (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5">
                <span className="text-zinc-400">Meter Token</span>
                <button
                  type="button"
                  onClick={() => copyValue('Token', transaction.token!)}
                  className="inline-flex items-center gap-1.5 font-mono font-bold text-[#00D67D]"
                >
                  <span>{transaction.token}</span>
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {copiedField && (
              <p className="text-[11px] text-[#00D67D] text-right">
                {copiedField} copied to clipboard
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Bottom CTAs */}
      <div className="px-4 pt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setShowIssueModal(true)}
          className="h-12 rounded-full bg-[#153528] text-[#00D67D] font-bold text-sm hover:bg-[#194030] transition"
        >
          Report Issue
        </button>
        <button
          type="button"
          onClick={() => onShareReceipt(transaction)}
          className="h-12 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm hover:brightness-105 transition"
        >
          Share Receipt
        </button>
      </div>

      {showIssueModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#222325] border border-white/10 p-5 text-white">
            <h3 className="text-base font-bold">Report Issue (Simulated)</h3>
            {issueSubmitted ? (
              <p className="mt-2 text-xs text-[#00D67D]">
                Simulated dispute ticket logged for reference {transaction.reference.slice(-8)}.
              </p>
            ) : (
              <p className="mt-2 text-xs text-zinc-300 leading-relaxed">
                This is an educational simulation. No real bank dispute is
                filed, but you can log a practice ticket for reference{' '}
                <strong className="text-white">{transaction.reference.slice(-8)}</strong>.
              </p>
            )}
            <div className="mt-4 flex gap-2">
              {!issueSubmitted && (
                <button
                  type="button"
                  onClick={() => setIssueSubmitted(true)}
                  className="flex-1 h-10 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-xs"
                >
                  Submit Log
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowIssueModal(false);
                  setIssueSubmitted(false);
                }}
                className="flex-1 h-10 rounded-full bg-[#2E3033] text-white font-semibold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
