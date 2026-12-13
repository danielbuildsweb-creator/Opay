import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  QrCode,
  Search,
  Sparkles,
  Star,
  User,
  Users,
  X,
} from 'lucide-react';
import {Beneficiary, PersistedUserState} from '../types/opay';
import {formatSpacedAccount, getAmountMagnitudeLabel, normalizeAccountDigits} from '../utils/format';
import {lookupDemonstrationAccount} from '../services/simulationEngine';
import {NumericKeypad} from '../components/NumericKeypad';
import {PendingPaymentReview} from '../components/PaymentFlowModals';

interface TransferOPayPageProps {
  userState: PersistedUserState;
  onBack: () => void;
  onOpenHistory: () => void;
  onOpenQr: () => void;
  onOpenBetting: () => void;
  onConfirmPayment: (review: PendingPaymentReview, remark: string) => void;
}

export const TransferOPayPage: React.FC<TransferOPayPageProps> = ({
  userState,
  onBack,
  onOpenHistory,
  onOpenQr,
  onOpenBetting,
  onConfirmPayment,
}) => {
  const [step, setStep] = useState<'recipient' | 'amount'>('recipient');
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'recents' | 'favourites'>('recents');
  const [showAllSheet, setShowAllSheet] = useState(false);

  const [selectedRecipient, setSelectedRecipient] = useState<{
    accountNumber: string;
    accountName: string;
  } | null>(null);

  // Amount step state
  const [amountStr, setAmountStr] = useState('');
  const [remark, setRemark] = useState('');
  const [showKeypad, setShowKeypad] = useState(true);
  const [amountError, setAmountError] = useState<string | null>(null);

  const opayBeneficiaries = useMemo(
    () => userState.beneficiaries.filter((b) => b.type === 'opay'),
    [userState.beneficiaries]
  );

  const frequentRecipient =
    opayBeneficiaries.find((b) => b.isFrequent) ?? opayBeneficiaries[0];

  const listRecipients = useMemo(() => {
    const base =
      tab === 'favourites'
        ? opayBeneficiaries.filter((b) => b.isFavourite)
        : opayBeneficiaries;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (b) =>
        b.accountName.toLowerCase().includes(q) ||
        b.accountNumber.includes(q)
    );
  }, [opayBeneficiaries, tab, query]);

  const cleanDigits = normalizeAccountDigits(query);
  const lookup = useMemo(() => {
    if (cleanDigits.length === 10 && /^\d+$/.test(query.replace(/[\s+]/g, ''))) {
      return lookupDemonstrationAccount(cleanDigits, 'OPay', userState.beneficiaries);
    }
    return null;
  }, [cleanDigits, query, userState.beneficiaries]);

  const selectBeneficiary = (b: Beneficiary) => {
    setSelectedRecipient({
      accountNumber: b.accountNumber,
      accountName: b.accountName,
    });
    setAmountStr('');
    setRemark('');
    setAmountError(null);
    setStep('amount');
  };

  const handleDigit = (d: string) => {
    setAmountError(null);
    if (d === '.') {
      if (!amountStr.includes('.')) {
        setAmountStr((prev) => (prev === '' ? '0.' : `${prev}.`));
      }
      return;
    }
    if (amountStr.includes('.')) {
      const [, dec] = amountStr.split('.');
      if ((dec ?? '').length >= 2) return;
    }
    if (amountStr === '0') {
      setAmountStr(d);
    } else if (amountStr.length < 10) {
      setAmountStr((prev) => prev + d);
    }
  };

  const numericAmount = Number(amountStr || '0');
  const magnitude = getAmountMagnitudeLabel(numericAmount);

  const handleConfirm = () => {
    if (!selectedRecipient) return;
    if (!Number.isFinite(numericAmount) || numericAmount < 10) {
      setAmountError('Minimum OPay transfer amount is ₦10.00.');
      return;
    }
    onConfirmPayment(
      {
        title: `Transfer to ${selectedRecipient.accountName}`,
        recipientName: selectedRecipient.accountName,
        recipientAccount: selectedRecipient.accountNumber,
        recipientBank: 'OPay',
        amount: numericAmount,
        fee: 0,
        vat: 0,
        showReminderFirst: true,
      },
      remark || 'Personal'
    );
  };

  if (step === 'amount' && selectedRecipient) {
    return (
      <div className="min-h-full bg-[#141516] text-white flex flex-col justify-between">
        <div>
          <header className="px-4 py-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep('recipient')}
              aria-label="Back to recipient selection"
              className="p-2 -ml-2 rounded-full hover:bg-white/10"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-base font-bold">Transfer To OPay Account</h1>
            <button
              type="button"
              onClick={onOpenHistory}
              className="text-sm font-semibold text-[#00D67D]"
            >
              Records
            </button>
          </header>

          <div className="px-4 space-y-3.5 pb-4">
            <div className="flex items-center gap-3 pt-1">
              <div className="w-11 h-11 rounded-full bg-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
                <User className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">
                  {selectedRecipient.accountName}
                </p>
                <p className="text-xs text-zinc-400 tabular-nums">
                  {formatSpacedAccount(selectedRecipient.accountNumber)}
                </p>
              </div>
            </div>

            <div className="relative rounded-2xl bg-[#222325] p-4">
              <span className="absolute top-0 right-0 rounded-bl-xl rounded-tr-2xl bg-[#153528] text-[#00D67D] text-[10px] font-semibold px-2.5 py-1">
                No Transaction Fees
              </span>

              <label className="block text-xs text-zinc-300 font-medium">
                Amount
              </label>

              {magnitude && (
                <span className="mt-2 inline-block rounded bg-zinc-600/70 px-2 py-0.5 text-[10px] font-semibold text-zinc-100">
                  {magnitude}
                </span>
              )}

              <div
                onClick={() => setShowKeypad(true)}
                className="mt-2 pb-2 border-b border-[#00D67D]/70 flex items-baseline gap-1.5 cursor-text"
              >
                <span className="text-2xl font-extrabold text-white">₦</span>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="Transfer amount"
                  value={amountStr}
                  onFocus={() => setShowKeypad(true)}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^\d.]/g, '');
                    setAmountStr(cleaned);
                    setAmountError(null);
                  }}
                  placeholder="10.00-5,000,000.00"
                  className="w-full bg-transparent text-2xl font-extrabold text-white placeholder:text-zinc-500 placeholder:text-lg outline-none tabular-nums"
                />
              </div>

              <div className="mt-3.5 grid grid-cols-3 gap-2">
                {[500, 1000, 2000, 5000, 10000, 9999].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setAmountStr(String(preset));
                      setAmountError(null);
                    }}
                    className={`h-10 rounded-xl text-xs font-bold tabular-nums transition ${
                      numericAmount === preset
                        ? 'bg-[#153528] text-[#00D67D] border border-[#00D67D]/40'
                        : 'bg-[#2C2E31] text-zinc-200 hover:bg-[#34363A]'
                    }`}
                  >
                    ₦{preset.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#222325] p-4">
              <label
                htmlFor="opay-remark"
                className="block text-xs text-zinc-300 font-medium mb-2"
              >
                Remark
              </label>
              <input
                id="opay-remark"
                type="text"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="What's this for? (Optional)"
                className="w-full bg-transparent border-b border-white/10 pb-2 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-[#00D67D]"
              />
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {['Purchase', 'Personal'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRemark(preset)}
                    className={`h-9 rounded-xl text-xs font-semibold transition ${
                      remark === preset
                        ? 'bg-[#153528] text-[#00D67D]'
                        : 'bg-[#2C2E31] text-zinc-300 hover:bg-[#35373B]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {amountError && (
              <p className="text-xs text-rose-400 px-1">{amountError}</p>
            )}

            <button
              type="button"
              onClick={handleConfirm}
              disabled={numericAmount < 10}
              className="w-full h-12 rounded-full bg-[#00D67D] disabled:bg-[#144B35] disabled:text-zinc-400 text-[#0B1711] font-extrabold text-sm transition"
            >
              Confirm
            </button>
          </div>
        </div>

        {showKeypad && (
          <NumericKeypad
            onKey={handleDigit}
            onBackspace={() => setAmountStr((p) => p.slice(0, -1))}
            onDone={() => setShowKeypad(false)}
            showDecimal
          />
        )}
      </div>
    );
  }

  // RECIPIENT SELECTION STEP (IMG_2345, IMG_2346)
  return (
    <div className="min-h-full bg-[#141516] text-white pb-6">
      <header className="px-4 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to dashboard"
          className="p-2 -ml-2 rounded-full hover:bg-white/10"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-bold">Transfer To OPay Account</h1>
        <button
          type="button"
          onClick={onOpenHistory}
          className="text-sm font-semibold text-[#00D67D]"
        >
          History
        </button>
      </header>

      <div className="px-3.5 space-y-3.5">
        {/* Promo Ad Card */}
        <button
          type="button"
          onClick={onOpenBetting}
          className="w-full rounded-2xl bg-gradient-to-r from-[#DCE7E4] to-[#E9F2EF] p-3.5 text-left text-[#111827] flex items-center justify-between"
        >
          <div>
            <span className="text-[10px] font-extrabold tracking-wider text-emerald-700">
              iLOTBET
            </span>
            <p className="text-sm font-extrabold">Deposit and Claim</p>
            <p className="text-[11px] font-medium text-zinc-600">
              Up to 100% Coupon
            </p>
            <span className="mt-1.5 inline-block rounded-full bg-[#111827] text-white text-[10px] font-bold px-3 py-0.5">
              Claim Now
            </span>
          </div>
          <Sparkles className="w-9 h-9 text-amber-500 shrink-0" />
        </button>

        {/* Instant Banner */}
        <div className="rounded-xl bg-[#153D2C] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#00D67D]">
          <span className="w-5 h-5 rounded-full bg-[#00D67D] text-[#0B1711] flex items-center justify-center font-extrabold text-[11px]">
            ₦
          </span>
          <span>Instant, Zero Issues, Free</span>
        </div>

        {/* Recipient Account Input */}
        <div className="rounded-2xl bg-[#222325] p-4 space-y-3">
          <h2 className="text-sm font-bold text-white">Recipient Account</h2>
          <div className="flex items-center gap-2 rounded-xl bg-[#2B2D30] px-3.5 h-12 border border-white/5 focus-within:border-[#00D67D]">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Phone No./OPay Account No./Name"
              aria-label="Phone No. or OPay Account No. or Name"
              className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenQr}
                aria-label="Scan OPay QR"
                className="text-zinc-400 hover:text-white"
              >
                <QrCode className="w-5 h-5" />
              </button>
            )}
          </div>

          {lookup && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${
                lookup.found
                  ? 'bg-[#153528] text-[#00D67D]'
                  : 'bg-rose-500/15 text-rose-300'
              }`}
            >
              <div className="flex items-center gap-2">
                {lookup.found && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span className="font-bold">
                  {lookup.found ? lookup.accountName : lookup.error}
                </span>
              </div>
              {lookup.found && lookup.accountName && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRecipient({
                      accountNumber: lookup.accountNumber,
                      accountName: lookup.accountName!,
                    });
                    setStep('amount');
                  }}
                  className="rounded-full bg-[#00D67D] text-[#0B1711] font-extrabold px-3 py-1 text-xs shrink-0"
                >
                  Next
                </button>
              )}
            </div>
          )}

          <p className="text-xs text-zinc-400">
            Don&apos;t know the recipient&apos;s OPay account number?{' '}
            <button
              type="button"
              onClick={() => setQuery('6104740690')}
              className="text-[#00D67D] font-semibold hover:underline"
            >
              Try demo 6104740690
            </button>
            {' · '}
            <button
              type="button"
              onClick={() => setQuery('7049824929')}
              className="text-[#00D67D] font-semibold hover:underline"
            >
              7049824929 &gt;
            </button>
          </p>
        </div>

        {/* Suggested Recipient */}
        {frequentRecipient && (
          <div className="rounded-2xl bg-[#222325] p-4">
            <div className="flex items-center gap-2 mb-3">
              <h3 className="text-sm font-bold text-white">
                Suggested Recipient
              </h3>
              <span className="rounded-full bg-[#2E3033] text-zinc-300 text-[10px] font-semibold px-2.5 py-0.5">
                Frequent
              </span>
            </div>
            <button
              type="button"
              onClick={() => selectBeneficiary(frequentRecipient)}
              className="w-full rounded-xl bg-[#1A3127] hover:bg-[#1F3A2E] px-3.5 py-3 flex items-center gap-3 text-left transition"
            >
              <div className="w-10 h-10 rounded-full bg-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">
                  {frequentRecipient.accountName}
                </p>
                <p className="text-xs text-zinc-300 tabular-nums">
                  {formatSpacedAccount(frequentRecipient.accountNumber)}
                </p>
              </div>
            </button>
          </div>
        )}

        {/* Recents & Favourites */}
        <div className="rounded-2xl bg-[#222325] p-4">
          <div className="grid grid-cols-2 border-b border-white/5 pb-2.5 text-sm font-semibold">
            <button
              type="button"
              onClick={() => setTab('recents')}
              className={`relative text-center pb-1 ${
                tab === 'recents' ? 'text-[#00D67D]' : 'text-zinc-400'
              }`}
            >
              Recents
              {tab === 'recents' && (
                <span className="block w-8 h-1 bg-[#00D67D] rounded-full mx-auto mt-1" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('favourites')}
              className={`relative text-center pb-1 ${
                tab === 'favourites' ? 'text-[#00D67D]' : 'text-zinc-400'
              }`}
            >
              Favourites
              {tab === 'favourites' && (
                <span className="block w-8 h-1 bg-[#00D67D] rounded-full mx-auto mt-1" />
              )}
            </button>
          </div>

          <div className="divide-y divide-white/5">
            {(showAllSheet ? listRecipients : listRecipients.slice(0, 3)).map(
              (b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => selectBeneficiary(b)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
                      <User className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {b.accountName}
                      </p>
                      <p className="text-xs text-zinc-400 tabular-nums">
                        {formatSpacedAccount(b.accountNumber)}
                      </p>
                    </div>
                  </div>
                  {b.isFavourite && (
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0" />
                  )}
                </button>
              )
            )}
            {listRecipients.length === 0 && (
              <div className="py-6 text-center text-xs text-zinc-400 flex flex-col items-center gap-1.5">
                <Search className="w-5 h-5 text-zinc-500" />
                <span>No matching OPay contacts found.</span>
              </div>
            )}
          </div>

          {listRecipients.length > 3 && (
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAllSheet((s) => !s)}
                className="rounded-full bg-[#2E3033] px-4 py-1.5 text-xs font-semibold text-zinc-200"
              >
                {showAllSheet ? 'Show Less' : 'View All >'}
              </button>
            </div>
          )}
        </div>

        {/* See who else is using OPay */}
        <button
          type="button"
          onClick={() => setShowAllSheet(true)}
          className="w-full rounded-2xl bg-[#222325] hover:bg-[#292B2E] p-4 flex items-center justify-between transition"
        >
          <div className="flex items-center gap-3 text-left">
            <span className="w-10 h-10 rounded-full bg-[#E8F8F0] text-[#00B86B] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-white">
                See who else is using OPay
              </p>
              <p className="text-xs text-zinc-400">
                Send money to your contacts for free
              </p>
            </div>
          </div>
          <span className="text-zinc-400">&gt;</span>
        </button>
      </div>
    </div>
  );
};
