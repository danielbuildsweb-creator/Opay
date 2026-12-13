import React, {useMemo, useState} from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {BankDirectoryItem, Beneficiary, PersistedUserState} from '../types/opay';
import {NIGERIAN_BANKS} from '../services/mockDatabase';
import {
  calculateBankTransferFees,
  lookupDemonstrationAccount,
} from '../services/simulationEngine';
import {formatNaira, getAmountMagnitudeLabel, normalizeAccountDigits} from '../utils/format';
import {BankAvatarBadge} from '../components/OPayLogo';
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
  const [accountInput, setAccountInput] = useState('');
  const [selectedBank, setSelectedBank] = useState<BankDirectoryItem>(
    NIGERIAN_BANKS[0]
  );
  const [showBankPicker, setShowBankPicker] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [showRateMonitor, setShowRateMonitor] = useState(false);

  const [tab, setTab] = useState<'recents' | 'favourites'>('recents');
  const [benSearch, setBenSearch] = useState('');
  const [showBenSearch, setShowBenSearch] = useState(false);
  const [showAllRecents, setShowAllRecents] = useState(false);

  const [verifiedRecipient, setVerifiedRecipient] = useState<{
    accountNumber: string;
    accountName: string;
    bankName: string;
  } | null>(null);

  // Amount step
  const [amountStr, setAmountStr] = useState('');
  const [remark, setRemark] = useState('');
  const [showKeypad, setShowKeypad] = useState(true);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [amountError, setAmountError] = useState<string | null>(null);

  const cleanAccount = normalizeAccountDigits(accountInput);
  const accountLookup = useMemo(() => {
    if (cleanAccount.length === 10) {
      return lookupDemonstrationAccount(
        cleanAccount,
        selectedBank.name,
        userState.beneficiaries
      );
    }
    return null;
  }, [cleanAccount, selectedBank.name, userState.beneficiaries]);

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

  const selectBeneficiary = (b: Beneficiary) => {
    const bankMatch =
      NIGERIAN_BANKS.find(
        (item) => item.name.toLowerCase() === b.bankName.toLowerCase()
      ) ?? NIGERIAN_BANKS[0];
    setSelectedBank(bankMatch);
    setVerifiedRecipient({
      accountNumber: b.accountNumber,
      accountName: b.accountName,
      bankName: b.bankName,
    });
    setAmountStr('');
    setRemark('');
    setAmountError(null);
    setStep('amount');
  };

  const handleNextFromLookup = () => {
    if (!accountLookup?.found || !accountLookup.accountName) return;
    setVerifiedRecipient({
      accountNumber: accountLookup.accountNumber,
      accountName: accountLookup.accountName,
      bankName: selectedBank.name,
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
    onConfirmPayment(
      {
        title: `Transfer to ${verifiedRecipient.accountName}`,
        recipientName: verifiedRecipient.accountName,
        recipientAccount: verifiedRecipient.accountNumber,
        recipientBank: verifiedRecipient.bankName,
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
      <div className="min-h-full bg-[#141516] text-white flex flex-col justify-between">
        <div>
          <header className="px-4 py-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep('recipient')}
              aria-label="Back to bank recipient"
              className="p-2 -ml-2 rounded-full hover:bg-white/10"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-base font-bold">Transfer To Bank Account</h1>
            <div className="w-8" />
          </header>

          <div className="px-4 space-y-3.5 pb-4">
            <div className="flex items-center gap-3 pt-1">
              <BankAvatarBadge bankName={verifiedRecipient.bankName} size={42} />
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {verifiedRecipient.accountName}
                </p>
                <p className="text-xs text-zinc-400 tabular-nums">
                  {verifiedRecipient.accountNumber} {verifiedRecipient.bankName}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#222325] p-4">
              <div className="flex items-center justify-between">
                <label className="text-xs text-zinc-300 font-medium">
                  Amount
                </label>
                <span className="text-[11px] font-semibold text-[#00D67D]">
                  {feeBreakdown.fee === 0
                    ? `Free (${userState.balances.freeBankTransfersLeft} left)`
                    : `Fee + VAT: ${formatNaira(feeBreakdown.fee + feeBreakdown.vat)}`}
                </span>
              </div>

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
                  aria-label="Bank transfer amount"
                  value={amountStr}
                  onFocus={() => setShowKeypad(true)}
                  onChange={(e) => {
                    setAmountStr(e.target.value.replace(/[^\d.]/g, ''));
                    setAmountError(null);
                  }}
                  placeholder="100.00-5,000,000.00"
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
                htmlFor="bank-remark"
                className="block text-xs text-zinc-300 font-medium mb-2"
              >
                Remark
              </label>
              <input
                id="bank-remark"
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
                        : 'bg-[#2C2E31] text-zinc-300'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between rounded-xl bg-[#222325] px-3.5 py-2.5 text-xs text-zinc-300 cursor-pointer">
              <span>Simulate Bank Network Failure (Educational Test)</span>
              <input
                type="checkbox"
                checked={simulateFailure}
                onChange={(e) => setSimulateFailure(e.target.checked)}
                className="accent-[#00D67D] w-4 h-4"
              />
            </label>

            {amountError && (
              <p className="text-xs text-rose-400 px-1">{amountError}</p>
            )}

            <button
              type="button"
              onClick={handleConfirm}
              disabled={numericAmount < 100}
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

  // BANK RECIPIENT STEP (IMG_2352, IMG_2353)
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
        <h1 className="text-base font-bold">Transfer To Bank Account</h1>
        <button
          type="button"
          onClick={onOpenHistory}
          className="text-sm font-semibold text-[#00D67D]"
        >
          History
        </button>
      </header>

      <div className="px-3.5 space-y-3.5">
        {/* Free Transfers Purple Banner */}
        <div className="rounded-xl bg-[#2B2542] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#B9A4FF]">
          <span className="w-5 h-5 rounded-full bg-[#6E4AFF] text-white flex items-center justify-center font-extrabold text-[10px]">
            ₦
          </span>
          <span>
            Free transfers for the day:{' '}
            <strong className="text-white tabular-nums">
              {userState.balances.freeBankTransfersLeft}
            </strong>
          </span>
        </div>

        {/* Recipient Account Card */}
        <div className="rounded-2xl bg-[#222325] p-4 space-y-3">
          <h2 className="text-sm font-bold text-white">Recipient Account</h2>

          <div className="flex items-center gap-2 border-b border-white/10 pb-2.5">
            <input
              type="text"
              inputMode="numeric"
              maxLength={11}
              value={accountInput}
              onChange={(e) =>
                setAccountInput(e.target.value.replace(/\D/g, '').slice(0, 11))
              }
              placeholder="Enter 10 digits Account Number"
              aria-label="Bank account number"
              className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none tabular-nums"
            />
            {accountInput && (
              <button
                type="button"
                onClick={() => setAccountInput('')}
                aria-label="Clear account number"
                className="w-5 h-5 rounded-full bg-zinc-600 text-white flex items-center justify-center shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowBankPicker(true)}
            className="w-full flex items-center justify-between py-2 border-b border-white/10 text-left"
          >
            <div className="flex items-center gap-2.5">
              <BankAvatarBadge
                bankName={selectedBank.name}
                color={selectedBank.color}
                initials={selectedBank.initials}
                size={28}
              />
              <span className="text-sm font-semibold text-white">
                {selectedBank.name}
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </button>

          {accountLookup && (
            <div
              className={`rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold ${
                accountLookup.found
                  ? 'bg-[#153528] text-[#00D67D]'
                  : 'bg-rose-500/15 text-rose-300'
              }`}
            >
              {accountLookup.found ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>
                {accountLookup.found
                  ? accountLookup.accountName
                  : accountLookup.error}
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={!accountLookup?.found}
            onClick={handleNextFromLookup}
            className="w-full h-11 rounded-full bg-[#00D67D] disabled:bg-[#144B35] disabled:text-zinc-400 text-[#0B1711] font-extrabold text-sm transition"
          >
            Next
          </button>

          <p className="text-[11px] text-zinc-400">
            Demo test:{' '}
            <button
              type="button"
              onClick={() => {
                setSelectedBank(NIGERIAN_BANKS[0]);
                setAccountInput('7017112627');
              }}
              className="text-[#00D67D] underline"
            >
              7017112627 (Moniepoint)
            </button>{' '}
            or{' '}
            <button
              type="button"
              onClick={() => {
                setSelectedBank(NIGERIAN_BANKS[1]);
                setAccountInput('0123456789');
              }}
              className="text-[#00D67D] underline"
            >
              0123456789 (Access)
            </button>
          </p>
        </div>

        {/* Success Rate Monitor */}
        <button
          type="button"
          onClick={() => setShowRateMonitor(true)}
          className="w-full rounded-2xl bg-[#222325] hover:bg-[#292B2E] px-4 py-3 flex items-center justify-between transition"
        >
          <span className="flex items-center gap-2.5 text-sm font-medium text-zinc-100">
            <span className="w-7 h-7 rounded-full bg-[#153528] text-[#00D67D] flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </span>
            <span>Bank Transfer Success Rate Monitor</span>
          </span>
          <ChevronRight className="w-4 h-4 text-zinc-400" />
        </button>

        {/* Suggested Recipient */}
        {frequentBankBen && (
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
              onClick={() => selectBeneficiary(frequentBankBen)}
              className="w-full rounded-xl bg-[#1A3127] hover:bg-[#1F3A2E] px-3.5 py-3 flex items-center justify-between gap-3 text-left transition"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {frequentBankBen.accountName}
                </p>
                <p className="text-xs text-zinc-300 tabular-nums mt-0.5">
                  {frequentBankBen.accountNumber} {frequentBankBen.bankName}
                </p>
              </div>
              <BankAvatarBadge bankName={frequentBankBen.bankName} size={34} />
            </button>
          </div>
        )}

        {/* Recents & Favourites */}
        <div className="rounded-2xl bg-[#222325] p-4">
          <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
            <div className="flex items-center gap-6 text-sm font-semibold">
              <button
                type="button"
                onClick={() => setTab('recents')}
                className={
                  tab === 'recents' ? 'text-[#00D67D]' : 'text-zinc-400'
                }
              >
                Recents
              </button>
              <button
                type="button"
                onClick={() => setTab('favourites')}
                className={
                  tab === 'favourites' ? 'text-[#00D67D]' : 'text-zinc-400'
                }
              >
                Favourites
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowBenSearch((s) => !s)}
              aria-label="Search bank beneficiaries"
              className="p-1 text-[#00D67D]"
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
              className="mt-3 w-full h-9 rounded-lg bg-[#2B2D30] px-3 text-xs text-white outline-none"
            />
          )}

          <div className="divide-y divide-white/5">
            {(showAllRecents
              ? filteredBeneficiaries
              : filteredBeneficiaries.slice(0, 3)
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => selectBeneficiary(b)}
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">
                    {b.accountName}
                  </p>
                  <p className="text-xs text-zinc-400 tabular-nums mt-0.5">
                    {b.accountNumber} {b.bankName}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {b.isFavourite && (
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  )}
                  <BankAvatarBadge bankName={b.bankName} size={32} />
                </div>
              </button>
            ))}
          </div>

          {filteredBeneficiaries.length > 3 && (
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAllRecents((s) => !s)}
                className="rounded-full bg-[#2E3033] px-4 py-1.5 text-xs font-semibold text-zinc-200"
              >
                {showAllRecents ? 'Show Less' : 'View All >'}
              </button>
            </div>
          )}
        </div>

        {/* More Events */}
        <div className="rounded-2xl bg-[#222325] p-4">
          <h3 className="text-sm font-bold text-white mb-2.5">More Events</h3>
          <button
            type="button"
            onClick={onOpenBetting}
            className="w-full flex items-center gap-3 text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-black text-[#00D67D] flex items-center justify-center font-extrabold text-[9px] shrink-0">
              iLOTBET
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                Deposit &amp; Claim up to 100% Coupon
              </p>
              <p className="text-xs text-zinc-400 truncate">
                Sign up, deposit, and enjoy up to 100% Bo...
              </p>
            </div>
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          </button>
        </div>
      </div>

      {/* Bank Directory Picker Modal */}
      {showBankPicker && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#222325] p-5 text-white max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold">Select Destination Bank</h3>
              <button
                type="button"
                onClick={() => setShowBankPicker(false)}
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={bankSearch}
              onChange={(e) => setBankSearch(e.target.value)}
              placeholder="Search Nigerian banks..."
              className="w-full h-10 rounded-xl bg-[#2C2E31] px-3.5 text-sm text-white outline-none mb-3"
            />
            <div className="overflow-y-auto divide-y divide-white/5">
              {NIGERIAN_BANKS.filter((b) =>
                b.name.toLowerCase().includes(bankSearch.toLowerCase())
              ).map((bank) => (
                <button
                  key={bank.code}
                  type="button"
                  onClick={() => {
                    setSelectedBank(bank);
                    setShowBankPicker(false);
                  }}
                  className="w-full py-3 flex items-center justify-between text-left hover:bg-white/5 px-1"
                >
                  <div className="flex items-center gap-3">
                    <BankAvatarBadge
                      bankName={bank.name}
                      color={bank.color}
                      initials={bank.initials}
                      size={32}
                    />
                    <span className="text-sm font-semibold">{bank.name}</span>
                  </div>
                  <span className="text-xs text-[#00D67D] tabular-nums">
                    {bank.successRate}%
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bank Transfer Success Rate Monitor Modal */}
      {showRateMonitor && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#222325] p-5 text-white max-h-[75vh] flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold">
                Bank Network Monitor (Simulated)
              </h3>
              <button
                type="button"
                onClick={() => setShowRateMonitor(false)}
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-white/5">
              {NIGERIAN_BANKS.map((bank) => (
                <div
                  key={bank.code}
                  className="py-2.5 flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <BankAvatarBadge
                      bankName={bank.name}
                      color={bank.color}
                      initials={bank.initials}
                      size={28}
                    />
                    <span>{bank.name}</span>
                  </div>
                  <span className="text-xs font-bold text-[#00D67D] tabular-nums">
                    {bank.successRate}% Stable
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
