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
import type {MonnifyBank, MonnifyValidatedAccount} from '../server/monnifyService';

interface MonnifyEnquiryPageProps {
  onBack: () => void;
}

const FALLBACK_BANKS: MonnifyBank[] = [
  {code: '044', name: 'Access Bank'},
  {code: '058', name: 'Guaranty Trust Bank (GTBank)'},
  {code: '057', name: 'Zenith Bank'},
  {code: '011', name: 'First Bank of Nigeria'},
  {code: '033', name: 'United Bank For Africa (UBA)'},
  {code: '50515', name: 'Moniepoint MFB'},
  {code: '999992', name: 'OPay Digital Services (OPay)'},
  {code: '999991', name: 'PalmPay'},
  {code: '50211', name: 'Kuda Bank'},
  {code: '035', name: 'Wema Bank'},
];

export const MonnifyEnquiryPage: React.FC<MonnifyEnquiryPageProps> = ({
  onBack,
}) => {
  const [banks, setBanks] = useState<MonnifyBank[]>(FALLBACK_BANKS);
  const [bankSource, setBankSource] = useState<'monnify_sandbox' | 'catalog'>('catalog');
  const [selectedBankCode, setSelectedBankCode] = useState<string>('058');
  const [showBankPicker, setShowBankPicker] = useState(false);
  const [bankSearch, setBankSearch] = useState('');

  const [accountNumber, setAccountNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingBanks, setLoadingBanks] = useState(true);
  const [verifiedAccount, setVerifiedAccount] =
    useState<MonnifyValidatedAccount | null>(null);
  const [errorInfo, setErrorInfo] = useState<{
    code: string;
    message: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/monnify/banks');
        const json = (await res.json()) as {
          ok?: boolean;
          source?: 'monnify_sandbox' | 'catalog';
          banks?: MonnifyBank[];
        };
        if (active && json.ok && Array.isArray(json.banks) && json.banks.length > 0) {
          setBanks(json.banks);
          setBankSource(json.source ?? 'catalog');
          if (!json.banks.some((b) => b.code === '058')) {
            setSelectedBankCode(json.banks[0].code);
          }
        }
      } catch {
        // Keep curated fallback Monnify bank code list
      } finally {
        if (active) setLoadingBanks(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const selectedBank = useMemo(
    () => banks.find((b) => b.code === selectedBankCode) ?? banks[0],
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

      if (!/^\d{10}$/.test(acct)) {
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
        const res = await fetch('/api/monnify/account/validate', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({accountNumber: acct, bankCode}),
          signal: controller.signal,
        });

        const payload = (await res.json().catch(() => null)) as {
          ok?: boolean;
          code?: string;
          error?: string;
          data?: MonnifyValidatedAccount;
        } | null;

        if (controller.signal.aborted) return;

        if (res.ok && payload?.ok === true && payload.data?.accountName) {
          setVerifiedAccount(payload.data);
          setErrorInfo(null);
        } else {
          setVerifiedAccount(null);
          setErrorInfo({
            code: payload?.code ?? 'VERIFICATION_FAILED',
            message:
              payload?.error ??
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
            message:
              'Network error while contacting the account enquiry service. Please check your connection and try again.',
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
    if (accountNumber.length !== 10) {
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
    <div className="grow shrink-0 bg-[#141516] text-white flex flex-col pb-8">
      <header className="px-4 py-3 flex items-center justify-between border-b border-white/5 sticky top-0 bg-[#141516] z-20">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="p-2 -ml-2 rounded-full hover:bg-white/10"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-bold">Account Name Enquiry</h1>
        <span className="rounded-full bg-[#153528] border border-[#00D67D]/30 px-2 py-0.5 text-[10px] font-bold text-[#00D67D]">
          SANDBOX
        </span>
      </header>

      <div className="p-4 space-y-4">
        <div className="rounded-2xl bg-[#153528]/60 border border-[#00D67D]/30 p-3.5 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#00D67D] shrink-0 mt-0.5" />
          <p className="text-xs text-emerald-100 leading-relaxed">
            Live read-only bank account lookup powered by Monnify Sandbox API (
            <code className="text-[11px] text-[#00D67D]">
              /api/v2/disbursements/account/validate
            </code>
            ). No transfers or payouts are initiated.
          </p>
        </div>

        {/* Bank Selection & 10-Digit Account Input */}
        <div className="rounded-2xl bg-[#222325] p-4 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="monnify-bank-trigger"
                className="text-xs font-semibold text-zinc-300"
              >
                Select Bank (Monnify Bank Code)
              </label>
              <span className="text-[10px] text-zinc-400">
                {loadingBanks
                  ? 'Loading banks...'
                  : bankSource === 'monnify_sandbox'
                    ? `${banks.length} Sandbox banks`
                    : `${banks.length} CBN bank codes`}
              </span>
            </div>

            <button
              id="monnify-bank-trigger"
              type="button"
              onClick={() => setShowBankPicker(true)}
              className="w-full h-12 rounded-xl bg-[#2B2D30] hover:bg-[#323438] border border-white/10 px-3.5 flex items-center justify-between gap-2 text-left transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-[#153528] text-[#00D67D] flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {selectedBank?.name}
                  </p>
                  <p className="text-[11px] text-zinc-400 tabular-nums">
                    Bank Code: {selectedBank?.code}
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
                className="text-xs font-semibold text-zinc-300"
              >
                10-Digit Account Number
              </label>
              <span className="text-[11px] text-zinc-400 tabular-nums">
                {accountNumber.length}/10 digits
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[#2B2D30] border border-white/10 focus-within:border-[#00D67D] px-3.5 h-12 transition">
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
                className="w-full bg-transparent text-sm font-bold text-white placeholder:text-zinc-500 placeholder:font-normal outline-none tabular-nums tracking-wider"
              />
              {accountNumber && (
                <button
                  type="button"
                  onClick={() => setAccountNumber('')}
                  aria-label="Clear Monnify account number"
                  className="w-5 h-5 rounded-full bg-zinc-600 hover:bg-zinc-500 text-white flex items-center justify-center shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {accountNumber.length > 0 && accountNumber.length < 10 && (
              <p className="mt-1.5 text-[11px] text-zinc-400">
                Enter {10 - accountNumber.length} more{' '}
                {10 - accountNumber.length === 1 ? 'digit' : 'digits'} to verify
                automatically.
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={accountNumber.length !== 10 || loading}
            onClick={() => void runEnquiry(accountNumber, selectedBankCode)}
            className="w-full h-11 rounded-full bg-[#00D67D] disabled:bg-[#144B35] disabled:text-zinc-400 text-[#0B1711] font-extrabold text-sm flex items-center justify-center gap-2 transition"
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
            className="rounded-2xl bg-[#222325] border border-[#00D67D]/30 p-4 flex items-center gap-3"
          >
            <Loader2 className="w-5 h-5 text-[#00D67D] animate-spin shrink-0" />
            <div>
              <p className="text-xs font-bold text-white">
                Querying Monnify Sandbox...
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                Validating {accountNumber} with bank code {selectedBankCode}
              </p>
            </div>
          </div>
        )}

        {/* Verified Account Details (Only shown on genuine Monnify success) */}
        {!loading && verifiedAccount && (
          <div
            role="region"
            aria-label="Verified Monnify Account Details"
            className="rounded-2xl bg-[#153528] border border-[#00D67D]/45 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-[#00D67D]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span className="text-xs font-extrabold uppercase tracking-wider">
                Account Verified (Monnify Sandbox)
              </span>
            </div>

            <div className="rounded-xl bg-[#12271F] p-3.5 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <span className="text-zinc-400">Account Name</span>
                <span className="font-extrabold text-white text-right">
                  {verifiedAccount.accountName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-zinc-400">Account Number</span>
                <span className="font-bold text-zinc-100 tabular-nums">
                  {verifiedAccount.accountNumber}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-zinc-400">Bank Name</span>
                <span className="font-bold text-zinc-100 text-right">
                  {verifiedAccount.bankName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-zinc-400">Bank Code</span>
                <span className="font-mono font-bold text-[#00D67D]">
                  {verifiedAccount.bankCode}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Explicit Error Banner (Invalid account, unsupported bank, API failure, missing credentials, network error) */}
        {!loading && errorInfo && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-500/15 border border-rose-500/35 p-4 flex items-start gap-3"
          >
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-rose-300">
                Verification Failed ({errorInfo.code})
              </p>
              <p className="mt-1 text-xs text-rose-100/90 leading-relaxed">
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
          className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#222325] p-5 text-white max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold">Select Supported Bank</h2>
              <button
                type="button"
                aria-label="Close bank selector"
                onClick={() => setShowBankPicker(false)}
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[#2C2E31] px-3 h-10 mb-3">
              <Search className="w-4 h-4 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Search bank name or code..."
                aria-label="Search Monnify banks"
                className="w-full bg-transparent text-sm text-white outline-none"
              />
            </div>

            <div className="overflow-y-auto divide-y divide-white/5">
              {filteredBanks.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-400">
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
                    className={`w-full py-3 px-2 flex items-center justify-between text-left hover:bg-white/5 transition ${
                      bank.code === selectedBankCode ? 'text-[#00D67D]' : 'text-white'
                    }`}
                  >
                    <span className="text-sm font-semibold truncate pr-3">
                      {bank.name}
                    </span>
                    <span className="text-xs font-mono text-zinc-400 shrink-0">
                      {bank.code}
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
