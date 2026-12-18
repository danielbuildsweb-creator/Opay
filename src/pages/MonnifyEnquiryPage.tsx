import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronDown,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';

interface MonnifyBank {
  code: string;
  name: string;
  logo?: string | null;
}

interface MonnifyValidatedAccount {
  accountName: string;
  accountNumber: string;
  bankCode: string;
  bankName: string;
}

interface MonnifyEnquiryPageProps {
  onBack: () => void;
}

export const MonnifyEnquiryPage: React.FC<MonnifyEnquiryPageProps> = ({
  onBack,
}) => {
  const [banks, setBanks] = useState<MonnifyBank[]>([]);
  const [bankSource, setBankSource] = useState<
    'monnify_sandbox' | 'monnify_live' | null
  >(null);
  const [selectedBankCode, setSelectedBankCode] = useState<string>('');
  const [showBankPicker, setShowBankPicker] = useState(false);
  const [bankSearch, setBankSearch] = useState('');

  const [accountNumber, setAccountNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingBanks, setLoadingBanks] = useState(true);
  const [banksError, setBanksError] = useState<string | null>(null);
  const [verifiedAccount, setVerifiedAccount] =
    useState<MonnifyValidatedAccount | null>(null);
  const [errorInfo, setErrorInfo] = useState<{
    code: string;
    httpStatus?: number;
    responseMessage?: string;
    message: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/banks');
        const json = (await res.json()) as {
          ok?: boolean;
          source?: 'monnify_sandbox' | 'monnify_live';
          error?: string;
          banks?: MonnifyBank[];
        };
        if (!active) return;
        if (json.ok && Array.isArray(json.banks) && json.banks.length > 0) {
          setBanks(json.banks);
          setBankSource(json.source ?? 'monnify_sandbox');
          setBanksError(null);
          const defaultBank =
            json.banks.find((b) => /moniepoint\s*microfinance/i.test(b.name)) ??
            json.banks[0];
          setSelectedBankCode(defaultBank.code);
        } else {
          setBanks([]);
          setSelectedBankCode('');
          setBanksError(
            json.error || `Unable to load Monnify banks (HTTP ${res.status}).`
          );
        }
      } catch {
        if (!active) return;
        setBanks([]);
        setSelectedBankCode('');
        setBanksError('Network error while loading bank list from Monnify.');
      } finally {
        if (active) setLoadingBanks(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const selectedBank = useMemo(
    () => banks.find((b) => b.code === selectedBankCode) ?? banks[0] ?? null,
    [banks, selectedBankCode]
  );

  const filteredBanks = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    if (!q) return banks;
    return banks.filter(
      (b) =>
        b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q)
    );
  }, [banks, bankSearch]);

  const runEnquiry = useCallback(
    async (acct: string, bankCode: string) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }

      if (!/^\d{10}$/.test(acct) || !bankCode) {
        setVerifiedAccount(null);
        setErrorInfo(null);
        setLoading(false);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setVerifiedAccount(null);
      setErrorInfo(null);

      try {
        const res = await fetch('/api/resolve-account', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({accountNumber: acct, bankCode}),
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
          data?: MonnifyValidatedAccount;
        } | null = null;
        if (rawText) {
          try {
            payload = JSON.parse(rawText);
          } catch {
            payload = null;
          }
        }

        if (controller.signal.aborted) return;

        if (res.ok && payload?.ok === true && payload.data?.accountName) {
          setVerifiedAccount(payload.data);
          setErrorInfo(null);
        } else {
          setVerifiedAccount(null);
          const fallbackText =
            rawText && !rawText.trim().startsWith('<')
              ? rawText.trim().slice(0, 200)
              : '';
          setErrorInfo({
            code: payload?.code ?? `HTTP_${res.status}`,
            httpStatus: payload?.httpStatus ?? res.status,
            responseMessage: payload?.responseMessage,
            message:
              (typeof payload?.error === 'string' && payload.error.trim()) ||
              (typeof payload?.responseMessage === 'string' &&
                payload.responseMessage.trim()) ||
              (typeof payload?.message === 'string' && payload.message.trim()) ||
              fallbackText ||
              `Account enquiry failed (HTTP ${res.status}).`,
          });
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const isAbort = err instanceof Error && err.name === 'AbortError';
        if (!isAbort) {
          setVerifiedAccount(null);
          setErrorInfo({
            code: 'NETWORK_ERROR',
            message: 'Network error, try again.',
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    []
  );

  // Trigger account verification automatically when 10-digit account number is complete
  useEffect(() => {
    if (accountNumber.length !== 10 || !selectedBankCode) {
      if (abortRef.current) abortRef.current.abort();
      setLoading(false);
      setVerifiedAccount(null);
      setErrorInfo(null);
      return;
    }

    const timer = setTimeout(() => {
      void runEnquiry(accountNumber, selectedBankCode);
    }, 180);

    return () => {
      clearTimeout(timer);
    };
  }, [accountNumber, selectedBankCode, runEnquiry]);

  return (
    <div className="grow shrink-0 bg-[#F4F5F7] text-[#111827] flex flex-col pb-8">
      <header className="px-4 py-3 flex items-center justify-between border-b border-zinc-100 sticky top-0 bg-white z-20">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="p-2 -ml-2 rounded-full hover:bg-black/5"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-bold">Account Name Enquiry</h1>
        <span className="rounded-full bg-[#E7FBF2] border border-[#00B875]/30 px-2 py-0.5 text-[10px] font-bold text-[#008A54]">
          SANDBOX
        </span>
      </header>

      <div className="p-4 space-y-4">
        <div className="rounded-2xl bg-[#E7FBF2] border border-[#00B875]/25 p-3.5 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#00B875] shrink-0 mt-0.5" />
          <p className="text-xs text-[#0B5D3E] leading-relaxed">
            Live read-only bank account lookup powered by Monnify Sandbox API (
            <code className="text-[11px] text-[#008A54] font-semibold">
              /api/v2/disbursements/account/validate
            </code>
            ). No transfers or payouts are initiated.
          </p>
        </div>

        {/* Bank Selection & 10-Digit Account Input */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="monnify-bank-trigger"
                className="text-xs font-semibold text-zinc-600"
              >
                Select Bank (Monnify Bank Code)
              </label>
              <span className="text-[10px] text-zinc-400">
                {loadingBanks
                  ? 'Loading banks...'
                  : bankSource === 'monnify_live'
                    ? `${banks.length} Live banks`
                    : `${banks.length} Monnify banks`}
              </span>
            </div>

            <button
              id="monnify-bank-trigger"
              type="button"
              disabled={loadingBanks || banks.length === 0}
              onClick={() => setShowBankPicker(true)}
              className="w-full h-12 rounded-xl bg-[#F4F5F7] hover:bg-zinc-200/60 border border-zinc-200 px-3.5 flex items-center justify-between gap-2 text-left transition disabled:opacity-70"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-[#E7FBF2] text-[#00B875] flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111827] truncate">
                    {loadingBanks
                      ? 'Loading Monnify banks...'
                      : selectedBank?.name ?? 'Unavailable'}
                  </p>
                  <p className="text-[11px] text-zinc-500 tabular-nums">
                    {selectedBank ? `Bank Code: ${selectedBank.code}` : banksError ?? 'No bank selected'}
                  </p>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="monnify-account-number"
                className="text-xs font-semibold text-zinc-600"
              >
                10-Digit Account Number
              </label>
              <span className="text-[11px] text-zinc-400 tabular-nums">
                {accountNumber.length}/10 digits
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus-within:border-[#00B875] px-3.5 h-12 transition">
              <input
                id="monnify-account-number"
                type="text"
                inputMode="numeric"
                maxLength={10}
                aria-label="Monnify 10-digit account number"
                value={accountNumber}
                onChange={(e) =>
                  setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))
                }
                placeholder="Enter 10-digit account number"
                className="w-full bg-transparent text-sm font-bold text-[#111827] placeholder:text-zinc-400 placeholder:font-normal outline-none tabular-nums tracking-wider"
              />
              {accountNumber && (
                <button
                  type="button"
                  onClick={() => setAccountNumber('')}
                  aria-label="Clear Monnify account number"
                  className="w-5 h-5 rounded-full bg-zinc-300 hover:bg-zinc-400 text-white flex items-center justify-center shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {accountNumber.length > 0 && accountNumber.length < 10 && (
              <p className="mt-1.5 text-[11px] text-zinc-500">
                Enter {10 - accountNumber.length} more{' '}
                {10 - accountNumber.length === 1 ? 'digit' : 'digits'} to verify
                automatically.
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={accountNumber.length !== 10 || !selectedBankCode || loading}
            onClick={() => void runEnquiry(accountNumber, selectedBankCode)}
            className="w-full h-11 rounded-full bg-[#00B875] disabled:bg-[#A7E5CE] text-white font-extrabold text-sm flex items-center justify-center gap-2 transition"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying Account...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>Verify with Monnify Sandbox</span>
              </>
            )}
          </button>
        </div>

        {/* Loading State Indicator */}
        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl bg-white border border-[#00B875]/30 p-4 flex items-center gap-3 shadow-xs"
          >
            <Loader2 className="w-5 h-5 text-[#00B875] animate-spin shrink-0" />
            <div>
              <p className="text-xs font-bold text-[#111827]">
                Querying Monnify Sandbox...
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                Validating {accountNumber} with bank code {selectedBankCode}
              </p>
            </div>
          </div>
        )}

        {/* Verified Account Details */}
        {!loading && verifiedAccount && (
          <div
            role="region"
            aria-label="Verified Monnify Account Details"
            className="rounded-2xl bg-[#E7FBF2] border border-[#00B875]/40 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-[#008A54]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span className="text-xs font-extrabold uppercase tracking-wider">
                Account Verified (Monnify Sandbox)
              </span>
            </div>

            <div className="rounded-xl bg-white p-3.5 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <span className="text-zinc-500">Account Name</span>
                <span className="font-extrabold text-[#111827] text-right">
                  {verifiedAccount.accountName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-zinc-500">Account Number</span>
                <span className="font-bold text-[#111827] tabular-nums">
                  {verifiedAccount.accountNumber}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-zinc-500">Bank Name</span>
                <span className="font-bold text-[#111827] text-right">
                  {verifiedAccount.bankName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-zinc-500">Bank Code</span>
                <span className="font-mono font-bold text-[#00B875]">
                  {verifiedAccount.bankCode}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Explicit Error Banner */}
        {!loading && errorInfo && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3"
          >
            <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-rose-700">
                Verification Failed ({errorInfo.code}
                {errorInfo.httpStatus ? ` • HTTP ${errorInfo.httpStatus}` : ''})
              </p>
              <p className="mt-1 text-xs text-rose-600 leading-relaxed">
                {errorInfo.message}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Monnify Supported Bank Selection Modal */}
      {showBankPicker && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select Monnify Bank"
          className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 text-[#111827] max-h-[80vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold">Select Supported Bank</h2>
              <button
                type="button"
                aria-label="Close bank selector"
                onClick={() => setShowBankPicker(false)}
                className="p-1.5 rounded-full hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[#F4F5F7] px-3 h-10 mb-3">
              <Search className="w-4 h-4 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Search bank name or code..."
                aria-label="Search Monnify banks"
                className="w-full bg-transparent text-sm text-[#111827] outline-none"
              />
            </div>

            <div className="overflow-y-auto divide-y divide-zinc-100">
              {filteredBanks.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">
                  No matching supported banks found.
                </p>
              ) : (
                filteredBanks.map((bank) => (
                  <button
                    key={`${bank.code}-${bank.name}`}
                    type="button"
                    onClick={() => {
                      setSelectedBankCode(bank.code);
                      setShowBankPicker(false);
                      setBankSearch('');
                    }}
                    className={`w-full py-3 px-2 flex items-center text-left hover:bg-zinc-50 transition ${
                      bank.code === selectedBankCode ? 'text-[#00B875]' : 'text-[#111827]'
                    }`}
                  >
                    <span className="text-sm font-semibold truncate">
                      {bank.name}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
