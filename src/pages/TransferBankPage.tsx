import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {BankDirectoryItem, Beneficiary, PersistedUserState} from '../types/opay';
import {calculateBankTransferFees} from '../services/simulationEngine';
import {formatNaira, getAmountMagnitudeLabel, normalizeAccountDigits} from '../utils/format';
import {BankAvatarBadge} from '../components/OPayLogo';
import {resolveKnownBankLogo} from '../utils/bankLogos';
import {NumericKeypad} from '../components/NumericKeypad';
import {PendingPaymentReview} from '../components/PaymentFlowModals';

interface TransferBankPageProps {
  userState: PersistedUserState;
  onBack: () => void;
  onOpenHistory: () => void;
  onOpenBetting: () => void;
  onConfirmPayment: (
    review: PendingPaymentReview,
    remark: string,
    simulateFailure?: boolean
  ) => void;
}

export const TransferBankPage: React.FC<TransferBankPageProps> = ({
  userState,
  onBack,
  onOpenHistory,
  onOpenBetting,
  onConfirmPayment,
}) => {
  const [step, setStep] = useState<'recipient' | 'amount'>('recipient');
  const [banks, setBanks] = useState<BankDirectoryItem[]>([]);
  const [banksLoading, setBanksLoading] = useState(true);
  const [banksError, setBanksError] = useState<string | null>(null);
  const [accountInput, setAccountInput] = useState('');
  const [selectedBank, setSelectedBank] = useState<BankDirectoryItem | null>(
    null
  );
  const [showBankPicker, setShowBankPicker] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [showRateMonitor, setShowRateMonitor] = useState(false);

  const [lookupStatus, setLookupStatus] = useState<
    'idle' | 'loading' | 'success' | 'error'
  >('idle');
  const [resolvedLookup, setResolvedLookup] = useState<{
    accountNumber: string;
    accountName: string;
    bankCode: string;
    bankName: string;
  } | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupErrorMeta, setLookupErrorMeta] = useState<{
    code?: string;
    httpStatus?: number;
    responseMessage?: string;
  } | null>(null);
  const lookupAbortRef = useRef<AbortController | null>(null);

  const [tab, setTab] = useState<'recents' | 'favourites'>('recents');
  const [benSearch, setBenSearch] = useState('');
  const [showBenSearch, setShowBenSearch] = useState(false);
  const [showAllRecents, setShowAllRecents] = useState(false);

  const [verifiedRecipient, setVerifiedRecipient] = useState<{
    accountNumber: string;
    accountName: string;
    bankName: string;
    bankCode?: string;
  } | null>(null);

  // Amount step
  const [amountStr, setAmountStr] = useState('');
  const [remark, setRemark] = useState('');
  const [showKeypad, setShowKeypad] = useState(true);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [amountError, setAmountError] = useState<string | null>(null);

  // Load bank list strictly from /api/banks (Monnify /api/v1/banks) — never use hardcoded bank lists
  const loadBanks = useCallback(async () => {
    setBanksLoading(true);
    setBanksError(null);
    try {
      const res = await fetch('/api/banks');
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        banks?: Array<{code: string; name: string; logo?: string | null}>;
      } | null;

      if (!res.ok || !payload?.ok || !Array.isArray(payload.banks) || payload.banks.length === 0) {
        setBanks([]);
        setSelectedBank(null);
        setBanksError(
          payload?.error || `Unable to load bank list from Monnify (HTTP ${res.status}).`
        );
        return;
      }

      const palette = [
        '#0357F2',
        '#E86100',
        '#DD4F05',
        '#E30613',
        '#002E5D',
        '#00B86B',
        '#6E2DFA',
        '#40196D',
      ];

      const merged: BankDirectoryItem[] = payload.banks.map((b, idx) => {
        const initials = b.name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() ?? '')
          .join('');
        return {
          code: b.code,
          name: b.name,
          shortName: b.name,
          color: palette[idx % palette.length],
          initials: initials || 'BK',
          successRate: 98.5,
          logo: b.logo ?? resolveKnownBankLogo(b.name, b.code) ?? null,
        };
      });

      setBanks(merged);
      setSelectedBank((prev) => {
        if (prev) {
          const match = merged.find((m) => m.code === prev.code);
          if (match) return match;
        }
        return (
          merged.find((m) => /moniepoint\s*microfinance/i.test(m.name)) ??
          merged[0]
        );
      });
    } catch {
      setBanks([]);
      setSelectedBank(null);
      setBanksError('Network error while loading bank list from Monnify.');
    } finally {
      setBanksLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBanks();
  }, [loadBanks]);

  const cleanAccount = normalizeAccountDigits(accountInput);

  // Auto-trigger /api/resolve-account as soon as 10 digits and a bank are selected
  useEffect(() => {
    if (lookupAbortRef.current) {
      lookupAbortRef.current.abort();
    }

    if (cleanAccount.length !== 10 || !selectedBank?.code) {
      setLookupStatus('idle');
      setResolvedLookup(null);
      setLookupError(null);
      setLookupErrorMeta(null);
      return;
    }

    const controller = new AbortController();
    lookupAbortRef.current = controller;

    setLookupStatus('loading');
    setResolvedLookup(null);
    setLookupError(null);
    setLookupErrorMeta(null);

    (async () => {
      try {
        const params = new URLSearchParams({
          accountNumber: cleanAccount,
          bankCode: selectedBank.code,
        });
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
          bankName?: string;
          data?: {
            accountName: string;
            accountNumber: string;
            bankCode: string;
            bankName: string;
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
        if (res.ok && payload?.ok && accountName) {
          const resolvedCode =
            payload.bankCode ?? payload.data?.bankCode ?? selectedBank.code;
          const rawName = (
            payload.bankName ??
            payload.data?.bankName ??
            ''
          ).trim();
          const matchedBank = banks.find((b) => b.code === resolvedCode);
          const cleanBankName =
            rawName && rawName.toLowerCase() !== 'verified bank'
              ? rawName
              : matchedBank?.name || selectedBank.name;

          setResolvedLookup({
            accountNumber:
              payload.accountNumber ??
              payload.data?.accountNumber ??
              cleanAccount,
            accountName,
            bankCode: resolvedCode,
            bankName: cleanBankName,
          });
          setLookupStatus('success');
          setLookupError(null);
          setLookupErrorMeta(null);
        } else {
          setResolvedLookup(null);
          setLookupStatus('error');
          const fallbackText =
            rawText && !rawText.trim().startsWith('<')
              ? rawText.trim().slice(0, 200)
              : '';
          const realError =
            (typeof payload?.error === 'string' && payload.error.trim()) ||
            (typeof payload?.responseMessage === 'string' &&
              payload.responseMessage.trim()) ||
            (typeof payload?.message === 'string' && payload.message.trim()) ||
            fallbackText ||
            `Account lookup failed (HTTP ${res.status}).`;
          setLookupError(realError);
          setLookupErrorMeta({
            code: payload?.code,
            httpStatus: payload?.httpStatus ?? res.status,
            responseMessage: payload?.responseMessage,
          });
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const isAbort = err instanceof Error && err.name === 'AbortError';
        if (!isAbort) {
          setResolvedLookup(null);
          setLookupStatus('error');
          setLookupError('Network error, try again.');
          setLookupErrorMeta({code: 'MONNIFY_NETWORK_ERROR'});
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [cleanAccount, selectedBank?.code, selectedBank?.name, banks]);

  const bankBeneficiaries = useMemo(
    () => userState.beneficiaries.filter((b) => b.type === 'bank'),
    [userState.beneficiaries]
  );

  const frequentBankBen =
    bankBeneficiaries.find((b) => b.isFrequent) ?? bankBeneficiaries[0];

  const filteredBeneficiaries = useMemo(() => {
    const base =
      tab === 'favourites'
        ? bankBeneficiaries.filter((b) => b.isFavourite)
        : bankBeneficiaries;
    const q = benSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (b) =>
        b.accountName.toLowerCase().includes(q) ||
        b.accountNumber.includes(q) ||
        b.bankName.toLowerCase().includes(q)
    );
  }, [bankBeneficiaries, tab, benSearch]);

  const findBankMatch = (bankCode?: string, bankName?: string) => {
    const cleanCode = bankCode?.trim();
    const cleanName = bankName?.trim().toLowerCase();
    return banks.find(
      (item) =>
        (cleanCode && item.code === cleanCode) ||
        (cleanName &&
          (item.name.toLowerCase() === cleanName ||
            item.shortName.toLowerCase() === cleanName))
    );
  };

  const selectBeneficiary = (b: Beneficiary) => {
    const bankMatch = findBankMatch(b.bankCode, b.bankName) ?? banks[0] ?? null;
    if (bankMatch) {
      setSelectedBank(bankMatch);
    }
    setVerifiedRecipient({
      accountNumber: b.accountNumber,
      accountName: b.accountName,
      bankName: b.bankName,
      bankCode: bankMatch?.code ?? b.bankCode,
    });
    setAmountStr('');
    setRemark('');
    setAmountError(null);
    setStep('amount');
  };

  const handleNextFromLookup = () => {
    if (lookupStatus !== 'success' || !resolvedLookup?.accountName) return;
    const rawBank = resolvedLookup.bankName?.trim() ?? '';
    const resolvedBankName =
      rawBank && rawBank.toLowerCase() !== 'verified bank'
        ? rawBank
        : selectedBank?.name ?? 'Verified Bank';
    setVerifiedRecipient({
      accountNumber: resolvedLookup.accountNumber,
      accountName: resolvedLookup.accountName,
      bankName: resolvedBankName,
      bankCode: resolvedLookup.bankCode,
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
  const feeBreakdown = calculateBankTransferFees(
    false,
    userState.balances.freeBankTransfersLeft,
    numericAmount
  );

  const handleConfirm = () => {
    if (!verifiedRecipient) return;
    if (!Number.isFinite(numericAmount) || numericAmount < 100) {
      setAmountError('Minimum bank transfer amount is ₦100.00.');
      return;
    }
    const matchedBankLogo =
      findBankMatch(verifiedRecipient.bankCode ?? selectedBank?.code, verifiedRecipient.bankName)?.logo ??
      selectedBank?.logo ??
      null;
    onConfirmPayment(
      {
        title: `Transfer to ${verifiedRecipient.accountName}`,
        recipientName: verifiedRecipient.accountName,
        recipientAccount: verifiedRecipient.accountNumber,
        recipientBank: verifiedRecipient.bankName,
        recipientBankCode: verifiedRecipient.bankCode ?? selectedBank?.code,
        recipientBankLogo: matchedBankLogo,
        amount: numericAmount,
        fee: feeBreakdown.fee,
        vat: feeBreakdown.vat,
        showReminderFirst: true,
      },
      remark || 'Personal',
      simulateFailure
    );
  };

  if (step === 'amount' && verifiedRecipient) {
    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] flex flex-col justify-between">
        <div>
          <header className="px-4 py-3 flex items-center justify-between bg-white border-b border-zinc-100">
            <button
              type="button"
              onClick={() => setStep('recipient')}
              aria-label="Back to bank recipient"
              className="p-2 -ml-2 rounded-full hover:bg-black/5"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-base font-bold">Transfer To Bank Account</h1>
            <div className="w-8" />
          </header>

          <div className="px-4 pt-3 space-y-3.5 pb-4">
            <div className="flex items-center gap-3 pt-1">
              <BankAvatarBadge
                bankName={verifiedRecipient.bankName}
                logo={
                  findBankMatch(verifiedRecipient.bankCode ?? selectedBank?.code, verifiedRecipient.bankName)
                    ?.logo ?? selectedBank?.logo
                }
                singleLetterFallback
                size={42}
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#111827] truncate">
                  {verifiedRecipient.accountName}
                </p>
                <p className="text-xs text-zinc-500 tabular-nums">
                  {verifiedRecipient.accountNumber} {verifiedRecipient.bankName}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
              <div className="flex items-center justify-between">
                <label className="text-xs text-zinc-500 font-medium">
                  Amount
                </label>
                <span className="text-[11px] font-semibold text-[#00B875]">
                  {feeBreakdown.fee === 0
                    ? `Free (${userState.balances.freeBankTransfersLeft} left)`
                    : `Fee + VAT: ${formatNaira(feeBreakdown.fee + feeBreakdown.vat)}`}
                </span>
              </div>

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
                  aria-label="Bank transfer amount"
                  value={amountStr}
                  onFocus={() => setShowKeypad(true)}
                  onChange={(e) => {
                    setAmountStr(e.target.value.replace(/[^\d.]/g, ''));
                    setAmountError(null);
                  }}
                  placeholder="100.00-5,000,000.00"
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
                htmlFor="bank-remark"
                className="block text-xs text-zinc-500 font-medium mb-2"
              >
                Remark
              </label>
              <input
                id="bank-remark"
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
                        : 'bg-[#F4F5F7] text-zinc-600'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between rounded-xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-3.5 py-2.5 text-xs text-zinc-600 cursor-pointer">
              <span>Network Delay</span>
              <input
                type="checkbox"
                checked={simulateFailure}
                onChange={(e) => setSimulateFailure(e.target.checked)}
                className="accent-[#00B875] w-4 h-4"
              />
            </label>

            {amountError && (
              <p className="text-xs text-rose-600 px-1">{amountError}</p>
            )}

            <button
              type="button"
              onClick={handleConfirm}
              disabled={numericAmount < 100}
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

  // BANK RECIPIENT STEP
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
        <h1 className="text-base font-bold">Transfer To Bank Account</h1>
        <button
          type="button"
          onClick={onOpenHistory}
          className="text-sm font-semibold text-[#00B875]"
        >
          History
        </button>
      </header>

      <div className="px-3.5 pt-3 space-y-3.5">
        {/* Free Transfers Purple Banner */}
        <div className="rounded-xl bg-[#EFEAFE] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#5B3CE8]">
          <span className="w-5 h-5 rounded-full bg-[#6E4AFF] text-white flex items-center justify-center font-extrabold text-[10px]">
            ₦
          </span>
          <span>
            Free transfers for the day:{' '}
            <strong className="text-[#3C22B8] tabular-nums">
              {userState.balances.freeBankTransfersLeft}
            </strong>
          </span>
        </div>

        {/* Recipient Account Card */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#111827]">Recipient Account</h2>

          <div className="flex items-center gap-2 border-b border-zinc-100 pb-2.5">
            <input
              type="text"
              inputMode="numeric"
              maxLength={10}
              value={accountInput}
              onChange={(e) =>
                setAccountInput(e.target.value.replace(/\D/g, '').slice(0, 10))
              }
              placeholder="Enter 10 digits Account Number"
              aria-label="Bank account number"
              className="w-full bg-transparent text-sm text-[#111827] placeholder:text-zinc-400 outline-none tabular-nums"
            />
            {accountInput && (
              <button
                type="button"
                onClick={() => setAccountInput('')}
                aria-label="Clear account number"
                className="w-5 h-5 rounded-full bg-zinc-300 text-white flex items-center justify-center shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            aria-label="Select Bank"
            aria-expanded={showBankPicker}
            onClick={() => {
              if (banks.length > 0) {
                setShowBankPicker(true);
              } else {
                void loadBanks();
              }
            }}
            className="w-full flex items-center justify-between py-2 border-b border-zinc-100 text-left"
          >
            {banksLoading ? (
              <div className="flex items-center gap-2.5 text-zinc-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#00B875]" />
                <span className="text-sm font-medium">
                  Loading banks from Monnify...
                </span>
              </div>
            ) : selectedBank ? (
              <div className="flex items-center gap-2.5">
                <BankAvatarBadge
                  bankName={selectedBank.name}
                  logo={selectedBank.logo}
                  color={selectedBank.color}
                  singleLetterFallback
                  size={28}
                />
                <span className="text-sm font-semibold text-[#111827]">
                  {selectedBank.name}
                </span>
              </div>
            ) : (
              <span className="text-sm font-semibold text-zinc-500">
                Select Bank
              </span>
            )}
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </button>

          {banksError && (
            <div
              role="alert"
              className="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold bg-rose-50 text-rose-700"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span className="truncate">{banksError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadBanks()}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 border border-rose-200"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            </div>
          )}

          {lookupStatus === 'loading' && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold bg-[#F4F5F7] text-zinc-700"
            >
              <Loader2 className="w-4 h-4 animate-spin text-[#00B875] shrink-0" />
              <span>Verifying...</span>
            </div>
          )}

          {lookupStatus === 'success' && resolvedLookup && (() => {
            const matchedResolvedBank = findBankMatch(
              resolvedLookup.bankCode,
              resolvedLookup.bankName || selectedBank?.name
            );
            const resolvedBankDisplay =
              resolvedLookup.bankName || selectedBank?.name || 'Verified Bank';
            return (
              <div className="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs font-bold bg-[#E7FBF2] text-[#008A54]">
                <div className="flex items-center gap-2 min-w-0">
                  <BankAvatarBadge
                    bankName={resolvedBankDisplay}
                    logo={matchedResolvedBank?.logo ?? selectedBank?.logo}
                    color={matchedResolvedBank?.color ?? selectedBank?.color}
                    singleLetterFallback
                    size={24}
                  />
                  <span className="truncate">
                    {resolvedLookup.accountName} - {resolvedBankDisplay}
                  </span>
                </div>
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#00B875]" />
              </div>
            );
          })()}

          {lookupStatus === 'error' && lookupError && (
            <div
              role="alert"
              className="rounded-xl px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold bg-rose-50 text-rose-700"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p>{lookupError}</p>
                {lookupErrorMeta?.code && lookupErrorMeta.code !== 'ACCOUNT_NOT_FOUND' && (
                  <p className="mt-0.5 text-[10px] font-semibold text-rose-600/90">
                    {lookupErrorMeta.code}
                    {lookupErrorMeta.httpStatus ? ` • HTTP ${lookupErrorMeta.httpStatus}` : ''}
                  </p>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={lookupStatus !== 'success' || !resolvedLookup?.accountName}
            onClick={handleNextFromLookup}
            className="w-full h-11 rounded-full bg-[#00B875] disabled:bg-[#A7E5CE] text-white font-extrabold text-sm transition"
          >
            Next
          </button>
        </div>

        {/* Success Rate Monitor */}
        <button
          type="button"
          onClick={() => setShowRateMonitor(true)}
          className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-4 py-3 flex items-center justify-between transition"
        >
          <span className="flex items-center gap-2.5 text-sm font-medium text-[#111827]">
            <span className="w-7 h-7 rounded-full bg-[#E7FBF2] text-[#00B875] flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </span>
            <span>Bank Transfer Success Rate Monitor</span>
          </span>
          <ChevronRight className="w-4 h-4 text-zinc-400" />
        </button>

        {/* Suggested Recipient */}
        {frequentBankBen && (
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
              onClick={() => selectBeneficiary(frequentBankBen)}
              className="w-full rounded-xl bg-[#EFFBF6] hover:bg-[#E2F7EE] px-3.5 py-3 flex items-center justify-between gap-3 text-left transition"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#111827] truncate">
                  {frequentBankBen.accountName}
                </p>
                <p className="text-xs text-zinc-500 tabular-nums mt-0.5">
                  {frequentBankBen.accountNumber} {frequentBankBen.bankName}
                </p>
              </div>
              <BankAvatarBadge
                bankName={frequentBankBen.bankName}
                logo={
                  findBankMatch(
                    frequentBankBen.bankCode,
                    frequentBankBen.bankName
                  )?.logo
                }
                singleLetterFallback
                size={34}
              />
            </button>
          </div>
        )}

        {/* Recents & Favourites */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
            <div className="flex items-center gap-6 text-sm font-semibold">
              <button
                type="button"
                onClick={() => setTab('recents')}
                className={
                  tab === 'recents' ? 'text-[#00B875]' : 'text-zinc-400'
                }
              >
                Recents
              </button>
              <button
                type="button"
                onClick={() => setTab('favourites')}
                className={
                  tab === 'favourites' ? 'text-[#00B875]' : 'text-zinc-400'
                }
              >
                Favourites
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowBenSearch((s) => !s)}
              aria-label="Search bank beneficiaries"
              className="p-1 text-[#00B875]"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>

          {showBenSearch && (
            <input
              type="text"
              value={benSearch}
              onChange={(e) => setBenSearch(e.target.value)}
              placeholder="Search beneficiary or bank..."
              className="mt-3 w-full h-9 rounded-lg bg-[#F4F5F7] px-3 text-xs text-[#111827] outline-none"
            />
          )}

          <div className="divide-y divide-zinc-100">
            {(showAllRecents
              ? filteredBeneficiaries
              : filteredBeneficiaries.slice(0, 3)
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => selectBeneficiary(b)}
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 transition"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#111827] truncate">
                    {b.accountName}
                  </p>
                  <p className="text-xs text-zinc-500 tabular-nums mt-0.5">
                    {b.accountNumber} {b.bankName}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {b.isFavourite && (
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  )}
                  <BankAvatarBadge
                    bankName={b.bankName}
                    logo={findBankMatch(b.bankCode, b.bankName)?.logo}
                    singleLetterFallback
                    size={32}
                  />
                </div>
              </button>
            ))}
          </div>

          {filteredBeneficiaries.length > 3 && (
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAllRecents((s) => !s)}
                className="rounded-full bg-[#F4F5F7] px-4 py-1.5 text-xs font-semibold text-[#111827]"
              >
                {showAllRecents ? 'Show Less' : 'View All >'}
              </button>
            </div>
          )}
        </div>

        {/* More Events */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
          <h3 className="text-sm font-bold text-[#111827] mb-2.5">More Events</h3>
          <button
            type="button"
            onClick={onOpenBetting}
            className="w-full flex items-center gap-3 text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-[#111827] text-[#00B875] flex items-center justify-center font-extrabold text-[9px] shrink-0">
              iLOTBET
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#111827] truncate">
                Deposit &amp; Claim up to 100% Coupon
              </p>
              <p className="text-xs text-zinc-500 truncate">
                Sign up, deposit, and enjoy up to 100% Bo...
              </p>
            </div>
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
          </button>
        </div>
      </div>

      {/* Bank Directory Picker Modal */}
      {showBankPicker && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select Destination Bank"
          className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 text-[#111827] max-h-[80vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold">Select Destination Bank</h3>
              <button
                type="button"
                aria-label="Close bank selector"
                onClick={() => setShowBankPicker(false)}
                className="p-1.5 rounded-full hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={bankSearch}
              onChange={(e) => setBankSearch(e.target.value)}
              placeholder="Search Nigerian banks..."
              aria-label="Search Nigerian banks"
              className="w-full h-10 rounded-xl bg-[#F4F5F7] px-3.5 text-sm text-[#111827] outline-none mb-3"
            />
            <div className="overflow-y-auto divide-y divide-zinc-100">
              {banks
                .filter(
                  (b) =>
                    b.name.toLowerCase().includes(bankSearch.toLowerCase()) ||
                    b.code.toLowerCase().includes(bankSearch.toLowerCase())
                )
                .map((bank) => (
                  <button
                    key={`${bank.code}-${bank.name}`}
                    type="button"
                    onClick={() => {
                      setSelectedBank(bank);
                      setShowBankPicker(false);
                      setBankSearch('');
                    }}
                    className="w-full py-3 flex items-center text-left hover:bg-zinc-50 px-1"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <BankAvatarBadge
                        bankName={bank.name}
                        logo={bank.logo}
                        color={bank.color}
                        singleLetterFallback
                        size={32}
                      />
                      <span className="text-sm font-semibold truncate">
                        {bank.name}
                      </span>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Bank Transfer Success Rate Monitor Modal */}
      {showRateMonitor && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 text-[#111827] max-h-[75vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold">
                Bank Network Monitor
              </h3>
              <button
                type="button"
                onClick={() => setShowRateMonitor(false)}
                className="p-1.5 rounded-full hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-zinc-100">
              {banks.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">
                  {banksLoading ? 'Loading Monnify banks...' : 'Bank list unavailable.'}
                </p>
              ) : (
                banks.map((bank) => (
                  <div
                    key={`${bank.code}-${bank.name}`}
                    className="py-2.5 flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <BankAvatarBadge
                        bankName={bank.name}
                        logo={bank.logo}
                        color={bank.color}
                        singleLetterFallback
                        size={28}
                      />
                      <span>{bank.name}</span>
                    </div>
                    <span className="text-xs font-bold text-[#00B875] tabular-nums">
                      {bank.successRate}% Stable
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
