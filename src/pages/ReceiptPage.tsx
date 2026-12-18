import React, {useState} from 'react';
import {ArrowLeft, FileText, Image as ImageIcon, Share2} from 'lucide-react';
import {TransactionRecord} from '../types/opay';
import {
  formatNaira,
  formatReceiptDateTime,
  maskPhoneDisplay,
} from '../utils/format';
import {
  downloadReceiptAsPdf,
  downloadReceiptAsPng,
} from '../utils/receiptExport';
import {OPayWordmark} from '../components/OPayLogo';

interface ReceiptPageProps {
  transaction: TransactionRecord;
  onBack: () => void;
}

export const ReceiptPage: React.FC<ReceiptPageProps> = ({
  transaction,
  onBack,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const isSuccess = transaction.status === 'Successful';

  const handleDownloadImage = () => {
    downloadReceiptAsPng(transaction);
    setFeedback('Receipt PNG downloaded.');
    setTimeout(() => setFeedback(null), 2500);
  };

  const handleDownloadPdf = () => {
    const ok = downloadReceiptAsPdf(transaction);
    if (ok) {
      setFeedback('Receipt PDF downloaded.');
      setTimeout(() => setFeedback(null), 2500);
    } else {
      window.print();
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `OPay Transaction Receipt · ${formatNaira(transaction.amount)}`,
          text: `OPay Transaction Receipt: ${transaction.title} (${formatNaira(
            transaction.amount
          )}) - Ref: ${transaction.reference}`,
        });
        return;
      } catch {
        // Fallback to image download
      }
    }
    handleDownloadImage();
  };

  return (
    <div className="grow shrink-0 bg-[#F4F5F7] text-[#111827] flex flex-col justify-between">
      <div>
        <header className="px-4 py-3 flex items-center justify-between bg-white border-b border-zinc-100">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to details"
            className="p-2 -ml-2 rounded-full hover:bg-black/5"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold">Share Receipt</h1>
          <button
            type="button"
            onClick={handleNativeShare}
            aria-label="Share receipt"
            className="p-2 -mr-2 rounded-full text-[#00B875] hover:bg-black/5"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </header>

        {feedback && (
          <div className="mx-4 mt-2 rounded-xl bg-[#E7FBF2] border border-[#00B875]/30 px-3 py-2 text-xs text-center font-semibold text-[#008A54]">
            {feedback}
          </div>
        )}

        {/* Scalloped Receipt Ticket */}
        <div className="px-4 py-3">
          <div
            id="printable-receipt"
            className="relative bg-white text-[#111827] overflow-hidden shadow-md"
          >
            {/* Top scalloped cutout */}
            <div className="h-3 w-full receipt-scallop-top" />

            {/* Subtle diagonal OPay watermark pattern */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.04] select-none flex flex-wrap gap-10 -rotate-12 scale-125 items-center justify-center text-[#1B1464]"
            >
              {Array.from({length: 18}).map((_, idx) => (
                <span key={idx} className="text-xl font-extrabold tracking-tight">
                  OPay
                </span>
              ))}
            </div>

            <div className="relative z-10 px-5 pt-4 pb-6">
              {/* Top Brand Row */}
              <div className="flex items-center justify-between">
                <OPayWordmark size="sm" />
                <span className="text-xs font-semibold text-zinc-600">
                  Transaction Receipt
                </span>
              </div>

              {/* Amount & Status */}
              <div className="mt-5 text-center">
                <p
                  className={`text-3xl font-extrabold tabular-nums ${
                    isSuccess ? 'text-[#00B875]' : 'text-rose-500'
                  }`}
                >
                  {formatNaira(transaction.amount)}
                </p>
                <p className="mt-1 text-base font-bold text-[#111827]">
                  {transaction.status}
                </p>
                <p className="mt-1 text-xs text-zinc-500 tabular-nums">
                  {formatReceiptDateTime(transaction.createdAt)}
                </p>
              </div>

              <div className="my-5 border-t border-dashed border-zinc-200" />

              {/* Receipt Key-Value Rows */}
              <div className="space-y-3.5 text-xs">
                <div className="flex items-start justify-between gap-4">
                  <span className="text-zinc-500 shrink-0">Recipient Details</span>
                  <div className="text-right font-semibold text-[#111827]">
                    <p>{transaction.recipientName}</p>
                    <p className="text-zinc-500 mt-0.5 tabular-nums">
                      {transaction.recipientBank} | {transaction.recipientAccount}
                    </p>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <span className="text-zinc-500 shrink-0">Sender Details</span>
                  <div className="text-right font-semibold text-[#111827]">
                    <p>{transaction.senderName}</p>
                    <p className="text-zinc-500 mt-0.5 tabular-nums">
                      {transaction.senderBank} |{' '}
                      {maskPhoneDisplay(transaction.senderAccount)}
                    </p>
                  </div>
                </div>

                {transaction.token && (
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-zinc-500 shrink-0">Meter Token</span>
                    <span className="font-mono font-bold text-[#00B875]">
                      {transaction.token}
                    </span>
                  </div>
                )}

                <div className="flex items-start justify-between gap-4">
                  <span className="text-zinc-500 shrink-0">Transaction No.</span>
                  <span className="font-semibold text-[#111827] tabular-nums text-right break-all">
                    {transaction.reference}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-500 shrink-0">Session ID</span>
                  <span className="font-semibold text-[#111827] tabular-nums text-right break-all">
                    {transaction.sessionId}
                  </span>
                </div>
              </div>

              <div className="my-5 border-t border-dashed border-zinc-200" />

              <p className="text-[11px] text-zinc-500 leading-relaxed">
                Enjoy a better life with OPay. Get free transfers, withdrawals,
                bill payments, instant loans, and good annual interest On your
                savings. OPay is licensed by the Central Bank of Nigeria and
                insured by the NDIC.
              </p>
            </div>

            {/* Bottom scalloped cutout */}
            <div className="h-3 w-full receipt-scallop-bottom" />
          </div>
        </div>
      </div>

      {/* Share as Image / Share as PDF Footer */}
      <footer className="border-t border-zinc-200 bg-white px-4 py-3.5 grid grid-cols-2 divide-x divide-zinc-200">
        <button
          type="button"
          onClick={handleDownloadImage}
          className="flex items-center justify-center gap-2 text-xs font-semibold text-[#00B875] min-h-[40px]"
        >
          <ImageIcon className="w-4 h-4" />
          <span>Share as image</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadPdf}
          className="flex items-center justify-center gap-2 text-xs font-semibold text-[#00B875] min-h-[40px]"
        >
          <FileText className="w-4 h-4" />
          <span>Share as PDF</span>
        </button>
      </footer>
    </div>
  );
};
