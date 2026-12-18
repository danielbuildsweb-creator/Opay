import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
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
import {OPayMark} from '../components/OPayLogo';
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

  const [opayBankCode, setOpayBankCode] = useState<string | null>(null);
  const [lookupStatus, setLookupStatus] = useState<
    'idle' | 'loading' | 'success' | 'error'
  >('idle');
  const [resolvedLookup, setResolvedLookup] = useState<{
    accountNumber: string;
    accountName: string;
  } | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const lookupAbortRef = useRef<AbortController | null>(null);

  // Amount step state
  const [amountStr, setAmountStr] = useState('');
  const [remark, setRemark] = useState('');
  const [showKeypad, setShowKeypad] = useState(true);
  const [amountError, setAmountError] = useState<string | null>(null);

  // Fetch OPay bank code dynamically discovered from Monnify GET /api/v1/banks
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/banks');
        const payload = (await res.json().catch(() => null)) as {
          ok?: boolean;
          source?: string;
          opayBankCode?: string;
          banks?: Array<{code: string; name: string}>;
        } | null;
        if (!active || !payload?.ok) return;

        if (payload.opayBankCode) {
          setOpayBankCode(payload.opayBankCode);
          return;
        }

        if (Array.isArray(payload.banks)) {
          const match = payload.banks.find(
            (b) => typeof b.name === 'string' && b.name.toLowerCase().includes('opay')
          );
          if (match?.code) {
            setOpayBankCode(match.code);
          }
        }
      } catch {
        // /api/resolve-account can still resolve & cache OPay bank code directly on the backend
      }
    })();
    return () => {
      active = false;
    };
  }, []);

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
  const isAccountLookupReady =
    cleanDigits.length === 10 && /^[\d+\s-]+$/.test(query.trim());

  useEffect(() => {
    if (lookupAbortRef.current) {
      lookupAbortRef.current.abort();
    }

    if (!isAccountLookupReady) {
      setLookupStatus('idle');
      setResolvedLookup(null);
      setLookupError(null);
      return;
    }

    const controller = new AbortController();
    lookupAbortRef.current = controller;

    setLookupStatus('loading');
    setResolvedLookup(null);
    setLookupError(null);

    (async () => {
      try {
        const params = new URLSearchParams({accountNumber: cleanDigits});
        if (opayBankCode) {
          params.set('bankCode', opayBankCode);
        } else {
          params.set('opay', 'true');
        }

        const res = await fetch(`/api/resolve-account?${params.toString()}`, {
          signal: controller.signal,
        });
        const rawText = await res.text().catch(() => '');
        let payload: {
          ok?: boolean;
          code?: string;
          httpStatus?: number;
          responseMessage?: string;
          error?: string;
          message?: string;
          accountName?: string;
          accountNumber?: string;
          bankCode?: string;
          data?: {
            accountName: string;
            accountNumber: string;
            bankCode: string;
          };
        } | null = null;
        if (rawText) {
          try {
            payload = JSON.parse(rawText);
          } catch {
            payload = null;
          }
        }

        if (controller.signal.aborted) return;

        const accountName = payload?.accountName ?? payload?.data?.accountName;
        const resolvedCode = payload?.bankCode ?? payload?.data?.bankCode;
        if (resolvedCode && !opayBankCode) {
          setOpayBankCode(resolvedCode);
        }

        if (res.ok && payload?.ok && accountName) {
          setResolvedLookup({
            accountNumber:
              payload.accountNumber ?? payload.data?.accountNumber ?? cleanDigits,
            accountName,
          });
          setLookupStatus('success');
          setLookupError(null);
        } else {
          setResolvedLookup(null);
          setLookupStatus('error');
          if (payload?.code === 'ACCOUNT_NOT_FOUND') {
            setLookupError('Account not found. This is not a valid OPay account.');
          } else {
            const fallbackText =
              rawText && !rawText.trim().startsWith('<')
                ? rawText.trim().slice(0, 200)
                : '';
            setLookupError(
              (typeof payload?.error === 'string' && payload.error.trim()) ||
                (typeof payload?.responseMessage === 'string' &&
                  payload.responseMessage.trim()) ||
                (typeof payload?.message === 'string' && payload.message.trim()) ||
                fallbackText ||
                `Account lookup failed (HTTP ${payload?.httpStatus ?? res.status}).`
            );
          }
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const isAbort = err instanceof Error && err.name === 'AbortError';
        if (!isAbort) {
          setResolvedLookup(null);
          setLookupStatus('error');
          setLookupError('Network error, try again.');
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [cleanDigits, isAccountLookupReady, opayBankCode]);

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
        recipientBankCode: opayBankCode ?? undefined,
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
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] flex flex-col justify-between">
        <div>
          <header className="px-4 py-3 flex items-center justify-between bg-white border-b border-zinc-100">
            <button
              type="button"
              onClick={() => setStep('recipient')}
              aria-label="Back to recipient selection"
              className="p-2 -ml-2 rounded-full hover:bg-black/5"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-base font-bold">Transfer To OPay Account</h1>
            <button
              type="button"
              onClick={onOpenHistory}
              className="text-sm font-semibold text-[#00B875]"
            >
              Records
            </button>
          </header>

          <div className="px-4 space-y-3.5 pb-4 pt-3">
            <div className="flex items-center gap-3 pt-1">
              <div className="keep-light w-11 h-11 rounded-full bg-white border border-zinc-200/80 flex items-center justify-center shrink-0 shadow-xs">
                <OPayMark size={28} />
              </div>
              <div>
                <p className="text-sm font-bold text-[#111827]">
                  {selectedRecipient.accountName}
                </p>
                <p className="text-xs text-zinc-500 tabular-nums">
                  {formatSpacedAccount(selectedRecipient.accountNumber)}
                </p>
              </div>
            </div>

            <div className="relative rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
              <span className="absolute top-0 right-0 rounded-bl-xl rounded-tr-2xl bg-[#E7FBF2] text-[#008A54] text-[10px] font-semibold px-2.5 py-1">
                No Transaction Fees
              </span>

              <label className="block text-xs text-zinc-500 font-medium">
                Amount
              </label>

              {magnitude && (
                <span className="mt-2 inline-block rounded bg-[#E7FBF2] px-2 py-0.5 text-[10px] font-semibold text-[#008A54]">
                  {magnitude}
                </span>
              )}

              <div
                onClick={() => setShowKeypad(true)}
                className="mt-2 pb-2 border-b border-[#00B875] flex items-baseline gap-1.5 cursor-text"
              >
                <span className="text-2xl font-extrabold text-[#111827]">₦</span>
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
                  className="w-full bg-transparent text-2xl font-extrabold text-[#111827] placeholder:text-zinc-400 placeholder:text-lg outline-none tabular-nums"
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
                        ? 'bg-[#E7FBF2] text-[#008A54] border border-[#00B875]/40'
                        : 'bg-[#F4F5F7] text-[#111827] hover:bg-zinc-200/70'
                    }`}
                  >
                    ₦{preset.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
              <label
                htmlFor="opay-remark"
                className="block text-xs text-zinc-500 font-medium mb-2"
              >
                Remark
              </label>
              <input
                id="opay-remark"
                type="text"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="What's this for? (Optional)"
                className="w-full bg-transparent border-b border-zinc-200 pb-2 text-sm text-[#111827] placeholder:text-zinc-400 outline-none focus:border-[#00B875]"
              />
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {['Purchase', 'Personal'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRemark(preset)}
                    className={`h-9 rounded-xl text-xs font-semibold transition ${
                      remark === preset
                        ? 'bg-[#E7FBF2] text-[#008A54]'
                        : 'bg-[#F4F5F7] text-zinc-600 hover:bg-zinc-200/70'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {amountError && (
              <p className="text-xs text-rose-600 px-1">{amountError}</p>
            )}

            <button
              type="button"
              onClick={handleConfirm}
              disabled={numericAmount < 10}
              className="w-full h-12 rounded-full bg-[#00B875] disabled:bg-[#A7E5CE] text-white font-extrabold text-sm transition"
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

  // RECIPIENT SELECTION STEP
  return (
    <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-6">
      <header className="px-4 py-3 flex items-center justify-between bg-white border-b border-zinc-100">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to dashboard"
          className="p-2 -ml-2 rounded-full hover:bg-black/5"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-bold">Transfer To OPay Account</h1>
        <button
          type="button"
          onClick={onOpenHistory}
          className="text-sm font-semibold text-[#00B875]"
        >
          History
        </button>
      </header>

      <div className="px-3.5 pt-3 space-y-3.5">
        {/* Promo Ad Card */}
        <button
          type="button"
          onClick={onOpenBetting}
          className="w-full rounded-2xl bg-gradient-to-r from-[#E6F6F0] to-[#F3FBF8] border border-emerald-100 p-3.5 text-left text-[#111827] flex items-center justify-between"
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
        <div className="rounded-xl bg-[#E7FBF2] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#008A54]">
          <span className="w-5 h-5 rounded-full bg-[#00B875] text-white flex items-center justify-center font-extrabold text-[11px]">
            ₦
          </span>
          <span>Instant, Zero Issues, Free</span>
        </div>

        {/* Recipient Account Input */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#111827]">Recipient Account</h2>
          <div className="flex items-center gap-2 rounded-xl bg-[#F4F5F7] px-3.5 h-12 border border-zinc-200 focus-within:border-[#00B875]">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Phone No./OPay Account No./Name"
              aria-label="Phone No. or OPay Account No. or Name"
              className="w-full bg-transparent text-sm text-[#111827] placeholder:text-zinc-400 outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="text-zinc-400 hover:text-[#111827]"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenQr}
                aria-label="Scan OPay QR"
                className="text-zinc-400 hover:text-[#111827]"
              >
                <QrCode className="w-5 h-5" />
              </button>
            )}
          </div>

          {lookupStatus === 'loading' && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold bg-[#F4F5F7] text-zinc-700"
            >
              <Loader2 className="w-4 h-4 animate-spin text-[#00B875] shrink-0" />
              <span>Verifying OPay account...</span>
            </div>
          )}

          {lookupStatus === 'success' && resolvedLookup && (
            <div className="rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2.5 bg-[#E7FBF2] text-[#008A54]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="keep-light w-6 h-6 rounded-full bg-white border border-emerald-200 flex items-center justify-center shrink-0">
                  <OPayMark size={16} />
                </span>
                <span className="font-bold truncate">
                  {resolvedLookup.accountName}
                </span>
              </div>
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#00B875]" />
            </div>
          )}

          {lookupStatus === 'error' && lookupError && (
            <div
              role="alert"
              className="rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2 bg-rose-50 text-rose-700 font-bold"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{lookupError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={lookupStatus !== 'success' || !resolvedLookup?.accountName}
            onClick={() => {
              if (!resolvedLookup) return;
              setSelectedRecipient({
                accountNumber: resolvedLookup.accountNumber,
                accountName: resolvedLookup.accountName,
              });
              setAmountStr('');
              setRemark('');
              setAmountError(null);
              setStep('amount');
            }}
            className="w-full h-11 rounded-full bg-[#00B875] disabled:bg-[#A7E5CE] text-white font-extrabold text-sm transition"
          >
            Next
          </button>
        </div>

        {/* Suggested Recipient */}
        {frequentRecipient && (
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
            <div className="flex items-center gap-2 mb-3">
              <h3 className="text-sm font-bold text-[#111827]">
                Suggested Recipient
              </h3>
              <span className="rounded-full bg-[#F4F5F7] text-zinc-600 text-[10px] font-semibold px-2.5 py-0.5">
                Frequent
              </span>
            </div>
            <button
              type="button"
              onClick={() => selectBeneficiary(frequentRecipient)}
              className="w-full rounded-xl bg-[#EFFBF6] hover:bg-[#E2F7EE] px-3.5 py-3 flex items-center gap-3 text-left transition"
            >
              <div className="w-10 h-10 rounded-full bg-white text-[#00B875] flex items-center justify-center shrink-0 shadow-xs">
                <User className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#111827]">
                  {frequentRecipient.accountName}
                </p>
                <p className="text-xs text-zinc-500 tabular-nums">
                  {formatSpacedAccount(frequentRecipient.accountNumber)}
                </p>
              </div>
            </button>
          </div>
        )}

        {/* Recents & Favourites */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
          <div className="grid grid-cols-2 border-b border-zinc-100 pb-2.5 text-sm font-semibold">
            <button
              type="button"
              onClick={() => setTab('recents')}
              className={`relative text-center pb-1 ${
                tab === 'recents' ? 'text-[#00B875]' : 'text-zinc-400'
              }`}
            >
              Recents
              {tab === 'recents' && (
                <span className="block w-8 h-1 bg-[#00B875] rounded-full mx-auto mt-1" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('favourites')}
              className={`relative text-center pb-1 ${
                tab === 'favourites' ? 'text-[#00B875]' : 'text-zinc-400'
              }`}
            >
              Favourites
              {tab === 'favourites' && (
                <span className="block w-8 h-1 bg-[#00B875] rounded-full mx-auto mt-1" />
              )}
            </button>
          </div>

          <div className="divide-y divide-zinc-100">
            {(showAllSheet ? listRecipients : listRecipients.slice(0, 3)).map(
              (b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => selectBeneficiary(b)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#F4F5F7] text-zinc-600 flex items-center justify-center shrink-0">
                      <User className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#111827] truncate">
                        {b.accountName}
                      </p>
                      <p className="text-xs text-zinc-500 tabular-nums">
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
              <div className="py-6 text-center text-xs text-zinc-500 flex flex-col items-center gap-1.5">
                <Search className="w-5 h-5 text-zinc-400" />
                <span>No matching OPay contacts found.</span>
              </div>
            )}
          </div>

          {listRecipients.length > 3 && (
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAllSheet((s) => !s)}
                className="rounded-full bg-[#F4F5F7] px-4 py-1.5 text-xs font-semibold text-[#111827]"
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
          className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 flex items-center justify-between transition"
        >
          <div className="flex items-center gap-3 text-left">
            <span className="w-10 h-10 rounded-full bg-[#E7FBF2] text-[#00B875] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#111827]">
                See who else is using OPay
              </p>
              <p className="text-xs text-zinc-500">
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
