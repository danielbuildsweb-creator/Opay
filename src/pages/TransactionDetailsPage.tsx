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
import {resolveKnownBankLogo} from '../utils/bankLogos';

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
    <div className="min-h-full bg-[#F4F5F7] text-[#111827] flex flex-col justify-between pb-6">
      <div>
        <header className="px-4 py-3 flex items-center justify-between bg-white border-b border-zinc-100 sticky top-0 z-20">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="p-2 -ml-2 rounded-full hover:bg-zinc-100 text-[#111827]"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold text-[#111827]">Transaction Details</h1>
          <button
            type="button"
            onClick={() => setShowIssueModal(true)}
            aria-label="Support"
            className="p-2 -mr-2 rounded-full text-[#00A86B] hover:bg-zinc-100"
          >
            <Headphones className="w-5 h-5" />
          </button>
        </header>

        <div className="px-3.5 space-y-3.5 mt-7">
          {/* Primary Status & 3-step Timeline Card */}
          <section className="relative rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] pt-8 pb-4 px-4 text-center">
            <div className="absolute -top-5 left-1/2 -translate-x-1/2 rounded-full ring-4 ring-[#F4F5F7]">
              <BankAvatarBadge
                bankName={
                  transaction.direction === 'in'
                    ? transaction.senderBank
                    : transaction.recipientBank
                }
                logo={
                  transaction.direction === 'in'
                    ? resolveKnownBankLogo(transaction.senderBank)
                    : (transaction.recipientBankLogo ??
                      resolveKnownBankLogo(transaction.recipientBank))
                }
                singleLetterFallback
                size={42}
              />
            </div>

            <p className="text-sm font-medium text-zinc-700 max-w-xs mx-auto leading-snug">
              {transaction.title}
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#111827] tabular-nums">
              {formatNaira(transaction.amount)}
            </p>
            <p
              className={`mt-1 text-xs font-semibold ${
                isSuccess ? 'text-[#00A86B]' : 'text-rose-500'
              }`}
            >
              {transaction.status}
            </p>

            {/* 3-Step Settlement Timeline */}
            <div className="mt-5 grid grid-cols-3 items-start relative text-center">
              <div className="absolute top-2.5 left-[18%] right-[18%] h-0.5 bg-[#00B875]" />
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
                        : 'bg-[#00B875] text-white'
                    }`}
                  >
                    {!isSuccess && i === 2 ? (
                      <X className="w-3 h-3 stroke-[3]" />
                    ) : (
                      <Check className="w-3 h-3 stroke-[3]" />
                    )}
                  </span>
                  <span className="mt-1.5 text-[11px] font-medium text-zinc-700 whitespace-pre-line leading-tight">
                    {step.label}
                  </span>
                  <span className="mt-1 text-[10px] text-zinc-400 tabular-nums">
                    {step.time}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl bg-[#F4F5F7] px-3 py-2.5 text-[11px] text-zinc-600 leading-relaxed">
              {isSuccess
                ? transaction.token
                  ? `Prepaid Meter Token: ${transaction.token}`
                  : 'The recipient account is expected to be credited within 5 minutes, subject to notification by the bank.'
                : transaction.failureReason ?? 'Transaction failed.'}
            </div>
          </section>

          {/* Details Card */}
          <section className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-[#111827]">Transaction Details</h2>

            <div className="flex items-start justify-between gap-3">
              <span className="text-zinc-500">
                {transaction.direction === 'in'
                  ? 'Sender Details'
                  : 'Recipient Details'}
              </span>
              <div className="text-right font-semibold text-[#111827]">
                <p>
                  {transaction.direction === 'in'
                    ? transaction.senderName
                    : transaction.recipientName}
                </p>
                <p className="text-zinc-600 mt-0.5 tabular-nums font-medium">
                  {transaction.direction === 'in'
                    ? `${transaction.senderBank} | ${transaction.senderAccount}`
                    : `${transaction.recipientBank} | ${transaction.recipientAccount}`}
                </p>
              </div>
            </div>

            <div className="flex items-start justify-between gap-3">
              <span className="text-zinc-500 shrink-0">Transaction No.</span>
              <button
                type="button"
                onClick={() => copyValue('Transaction No.', transaction.reference)}
                className="inline-flex items-center justify-end gap-1.5 font-semibold text-[#111827] tabular-nums text-right"
              >
                <span className="break-all">{transaction.reference}</span>
                <Copy className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-500">Payment Method</span>
              <span className="font-semibold text-[#111827] inline-flex items-center gap-1">
                <span>{transaction.paymentMethod}</span>
                <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-500">Charges &amp; VAT</span>
              <span className="font-semibold text-[#111827] tabular-nums">
                {formatNaira(transaction.fee + transaction.vat)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-500">Transaction Date</span>
              <span className="font-semibold text-[#111827] tabular-nums">
                {formatReceiptDateTime(transaction.createdAt)}
              </span>
            </div>

            <div className="flex items-start justify-between gap-3">
              <span className="text-zinc-500 shrink-0">Session ID</span>
              <button
                type="button"
                onClick={() => copyValue('Session ID', transaction.sessionId)}
                className="inline-flex items-center justify-end gap-1.5 font-semibold text-[#111827] tabular-nums text-right"
              >
                <span className="break-all">{transaction.sessionId}</span>
                <Copy className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              </button>
            </div>

            {transaction.token && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                <span className="text-zinc-500">Meter Token</span>
                <button
                  type="button"
                  onClick={() => copyValue('Token', transaction.token!)}
                  className="inline-flex items-center gap-1.5 font-mono font-bold text-[#00A86B]"
                >
                  <span>{transaction.token}</span>
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {copiedField && (
              <p className="text-[11px] text-[#00A86B] font-medium text-right">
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
          className="h-12 rounded-full bg-[#E7FBF2] text-[#00A86B] font-bold text-sm hover:bg-[#D4F6E6] transition"
        >
          Report Issue
        </button>
        <button
          type="button"
          onClick={() => onShareReceipt(transaction)}
          className="h-12 rounded-full bg-[#00B875] text-white font-bold text-sm hover:brightness-95 transition"
        >
          Share Receipt
        </button>
      </div>

      {showIssueModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border border-zinc-100 p-5 text-[#111827] shadow-xl">
            <h3 className="text-base font-bold">Report Issue</h3>
            {issueSubmitted ? (
              <p className="mt-2 text-xs text-[#00A86B] font-medium">
                Support ticket logged for reference {transaction.reference.slice(-8)}.
              </p>
            ) : (
              <p className="mt-2 text-xs text-zinc-600 leading-relaxed">
                You can log a support ticket for reference{' '}
                <strong className="text-[#111827]">{transaction.reference.slice(-8)}</strong>.
              </p>
            )}
            <div className="mt-4 flex gap-2">
              {!issueSubmitted && (
                <button
                  type="button"
                  onClick={() => setIssueSubmitted(true)}
                  className="flex-1 h-10 rounded-full bg-[#00B875] text-white font-bold text-xs"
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
                className="flex-1 h-10 rounded-full bg-[#F4F5F7] text-[#111827] font-semibold text-xs hover:bg-zinc-200"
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
