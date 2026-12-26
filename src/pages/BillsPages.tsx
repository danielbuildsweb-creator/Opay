import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Copy,
  CreditCard,
  FileText,
  Flame,
  Landmark,
  Loader2,
  PiggyBank,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Ticket,
  Tv,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import {
  PersistedUserState,
  SubRoute,
  TransactionRecord,
  VoucherItem,
} from '../types/opay';
import {
  BETTING_PLATFORMS,
  DATA_PLANS,
  ELECTRICITY_DISCOS,
  TV_PROVIDERS,
} from '../services/mockDatabase';
import {
  getAvailableBalance,
  getLoanCreditSummary,
  lookupMeterCustomer,
  lookupSmartcardCustomer,
} from '../services/simulationEngine';
import {formatNaira} from '../utils/format';
import {resolveKnownBankLogo} from '../utils/bankLogos';
import {BankAvatarBadge, NetworkBadge} from '../components/OPayLogo';
import {PendingPaymentReview} from '../components/PaymentFlowModals';

interface BillsPageProps {
  route: SubRoute;
  userState: PersistedUserState;
  preselectedVoucher: VoucherItem | null;
  savingsBucket: 'targets' | 'safeBox' | 'fixed' | 'spendAndSave';
  onBack: () => void;
  onNavigateSub: (route: SubRoute) => void;
  onConfirmPayment: (
    review: PendingPaymentReview,
    options: {
      category: 'Airtime' | 'Data' | 'Electricity' | 'TV' | 'Betting' | 'Transfer';
      remark?: string;
      cashbackEarned?: number;
      voucherIdUsed?: string;
    }
  ) => void;
  onSimulatedCredit: (
    amount: number,
    sourceTitle: string,
    senderName: string,
    senderBank?: string,
    senderBankLogo?: string | null
  ) => Promise<TransactionRecord | null>;
  onOpenCreditReceipt?: (tx: TransactionRecord) => void;
  onOpenCreditDetails?: (tx: TransactionRecord) => void;
  onTakeLoan: (
    amount: number,
    tenorDays: 30 | 60 | 90
  ) => {ok: boolean; error?: string};
  onRepayLoan: (
    loanId: string,
    amount?: number
  ) => {ok: boolean; error?: string};
  onSavingsMove: (
    bucket: 'targets' | 'safeBox' | 'fixed' | 'spendAndSave',
    direction: 'deposit' | 'withdraw',
    amount: number
  ) => {ok: boolean; error?: string};
}

export const BillsPages: React.FC<BillsPageProps> = ({
  route,
  userState,
  preselectedVoucher,
  savingsBucket,
  onBack,
  onNavigateSub,
  onConfirmPayment,
  onSimulatedCredit,
  onOpenCreditReceipt,
  onOpenCreditDetails,
  onTakeLoan,
  onRepayLoan,
  onSavingsMove,
}) => {
  // Shared network/phone state for Airtime & Data
  const [network, setNetwork] = useState<'MTN' | 'Airtel' | 'Glo' | '9mobile'>('MTN');
  const [phone, setPhone] = useState(`0${userState.profile.phone}`);
  const [airtimeAmount, setAirtimeAmount] = useState<string>('500');
  const [dataCategory, setDataCategory] = useState<'Hot' | 'Daily' | 'Weekly' | 'Monthly'>('Hot');

  // Electricity state
  const [discoId, setDiscoId] = useState(ELECTRICITY_DISCOS[0].id);
  const [meterType, setMeterType] = useState<'Prepaid' | 'Postpaid'>('Prepaid');
  const [meterNumber, setMeterNumber] = useState('45012345678');
  const [elecAmount, setElecAmount] = useState('2000');

  // TV state
  const [tvProviderId, setTvProviderId] = useState<'DStv' | 'GOtv' | 'StarTimes'>('DStv');
  const [smartcard, setSmartcard] = useState('7029182736');
  const [selectedTvPkgId, setSelectedTvPkgId] = useState(TV_PROVIDERS[0].packages[3].id);

  // Betting state
  const [betPlatformId, setBetPlatformId] = useState(BETTING_PLATFORMS[0].id);
  const [betUserId, setBetUserId] = useState('88192045');
  const [betAmount, setBetAmount] = useState('1000');

  // QR Pay state
  const [qrTab, setQrTab] = useState<'scan' | 'myqr'>('scan');
  const [qrMerchantCode, setQrMerchantCode] = useState('OPAY-MERCHANT-SOEASY-5153');
  const [qrAmount, setQrAmount] = useState('1500');

  // Add Money state (bank list loaded dynamically from Paystack via /api/banks)
  const [addBanks, setAddBanks] = useState<
    Array<{code: string; name: string; logo?: string | null}>
  >([]);
  const [addBanksLoading, setAddBanksLoading] = useState(false);
  const [addBanksError, setAddBanksError] = useState<string | null>(null);
  const [selectedAddBank, setSelectedAddBank] = useState<{
    code: string;
    name: string;
    logo?: string | null;
  } | null>(null);
  const [addBankPickerOpen, setAddBankPickerOpen] = useState(false);
  const [addBankSearch, setAddBankSearch] = useState('');
  const [addSenderName, setAddSenderName] = useState(userState.profile.fullName);
  const [addAmount, setAddAmount] = useState('5000');
  const [addFeedback, setAddFeedback] = useState<string | null>(null);
  const [lastCreditTx, setLastCreditTx] = useState<TransactionRecord | null>(null);
  const [isCrediting, setIsCrediting] = useState(false);

  const loadAddMoneyBanks = useCallback(async () => {
    setAddBanksLoading(true);
    setAddBanksError(null);
    try {
      const res = await fetch('/api/banks');
      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        banks?: Array<{code: string; name: string; logo?: string | null}>;
      } | null;

      if (!res.ok || !payload?.ok || !Array.isArray(payload.banks) || payload.banks.length === 0) {
        setAddBanks([]);
        setSelectedAddBank(null);
        setAddBanksError(
          payload?.error || `Unable to load banks from Paystack (HTTP ${res.status}).`
        );
        return;
      }

      const enriched = payload.banks.map((b) => ({
        code: b.code,
        name: b.name,
        logo: b.logo ?? resolveKnownBankLogo(b.name, b.code),
      }));
      setAddBanks(enriched);
      setSelectedAddBank((prev) => {
        if (prev) {
          const match = enriched.find((b) => b.code === prev.code);
          if (match) return match;
        }
        return (
          enriched.find((b) => /moniepoint/i.test(b.name)) ??
          enriched[0]
        );
      });
    } catch {
      setAddBanks([]);
      setSelectedAddBank(null);
      setAddBanksError('Network error while loading bank list.');
    } finally {
      setAddBanksLoading(false);
    }
  }, []);

  useEffect(() => {
    if (route !== 'add-money') return;
    void loadAddMoneyBanks();
  }, [route, loadAddMoneyBanks]);

  // Savings Bucket state
  const [savDir, setSavDir] = useState<'deposit' | 'withdraw'>('deposit');
  const [savAmount, setSavAmount] = useState('1000');
  const [savMsg, setSavMsg] = useState<{ok: boolean; text: string} | null>(null);

  // Loan center state
  const [loanAmount, setLoanAmount] = useState(25000);
  const [loanDays, setLoanDays] = useState<30 | 60 | 90>(30);
  const [loanFeedback, setLoanFeedback] = useState<{ok: boolean; text: string} | null>(null);

  const [formError, setFormError] = useState<string | null>(null);

  const selectedDisco =
    ELECTRICITY_DISCOS.find((d) => d.id === discoId) ?? ELECTRICITY_DISCOS[0];
  const meterLookup = useMemo(
    () => lookupMeterCustomer(meterNumber, selectedDisco.name),
    [meterNumber, selectedDisco.name]
  );

  const selectedTvProvider =
    TV_PROVIDERS.find((p) => p.id === tvProviderId) ?? TV_PROVIDERS[0];
  const smartcardLookup = useMemo(
    () => lookupSmartcardCustomer(smartcard, selectedTvProvider.name),
    [smartcard, selectedTvProvider.name]
  );
  const selectedTvPackage =
    selectedTvProvider.packages.find((p) => p.id === selectedTvPkgId) ??
    selectedTvProvider.packages[0];

  const cashbackRate =
    network === 'Glo' ? 0.06 : network === '9mobile' ? 0.05 : 0.035;

  const Header = ({title}: {title: string}) => (
    <header className="px-4 py-3 flex items-center justify-between border-b border-zinc-100 bg-white sticky top-0 z-20">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="p-2 -ml-2 rounded-full hover:bg-zinc-100 text-[#111827]"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
      <h1 className="text-base font-bold text-[#111827]">{title}</h1>
      <div className="w-8" />
    </header>
  );

  // AIRTIME
  if (route === 'airtime') {
    const amtNum = Number(airtimeAmount || '0');
    const cashback = Number((amtNum * cashbackRate).toFixed(2));
    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header title="Airtime" />
        <div className="p-4 space-y-4">
          <div className="rounded-2xl bg-[#E7FBF2] border border-[#00B875]/30 px-3.5 py-2.5 text-xs text-[#00A86B] flex items-center justify-between">
            <span>{network} Cashback Offer</span>
            <strong className="font-bold">Up to {(cashbackRate * 100).toFixed(1)}%</strong>
          </div>

          {/* Network Selector */}
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
            <p className="text-xs font-semibold text-zinc-500">Select Network</p>
            <div className="grid grid-cols-4 gap-2">
              {(['MTN', 'Airtel', 'Glo', '9mobile'] as const).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setNetwork(net)}
                  className={`rounded-xl p-2.5 flex flex-col items-center gap-1.5 border transition ${
                    network === net
                      ? 'bg-[#E7FBF2] border-[#00B875] text-[#00A86B]'
                      : 'bg-[#F4F5F7] border-transparent text-[#111827]'
                  }`}
                >
                  <NetworkBadge network={net} size={32} />
                  <span className="text-[11px] font-semibold">{net}</span>
                </button>
              ))}
            </div>

            <div className="pt-2">
              <label htmlFor="airtime-phone" className="block text-xs text-zinc-500 mb-1">
                Phone Number
              </label>
              <input
                id="airtime-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, '').slice(0, 11));
                  setFormError(null);
                }}
                placeholder="08012345678"
                className="w-full h-11 rounded-xl bg-[#F4F5F7] px-3.5 text-sm font-semibold text-[#111827] outline-none border border-zinc-200 focus:border-[#00B875] tabular-nums"
              />
            </div>
          </div>

          {/* Amount Presets */}
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
            <p className="text-xs font-semibold text-zinc-500">Select Amount</p>
            <div className="grid grid-cols-3 gap-2.5">
              {[100, 200, 500, 1000, 2000, 5000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setAirtimeAmount(String(val));
                    setFormError(null);
                  }}
                  className={`rounded-xl py-2.5 text-center border transition ${
                    amtNum === val
                      ? 'bg-[#E7FBF2] border-[#00B875] text-[#00A86B]'
                      : 'bg-[#F4F5F7] border-transparent text-[#111827]'
                  }`}
                >
                  <div className="text-sm font-extrabold tabular-nums">₦{val}</div>
                  <div className="text-[10px] text-[#00A86B] font-semibold">
                    +₦{(val * cashbackRate).toFixed(0)} CB
                  </div>
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="airtime-custom" className="block text-xs text-zinc-500 mb-1">
                Or Enter Custom Amount (₦50 - ₦50,000)
              </label>
              <div className="flex items-center gap-2 rounded-xl bg-[#F4F5F7] px-3.5 h-11 border border-zinc-200 focus-within:border-[#00B875]">
                <span className="font-bold text-zinc-500">₦</span>
                <input
                  id="airtime-custom"
                  type="number"
                  value={airtimeAmount}
                  onChange={(e) => {
                    setAirtimeAmount(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full bg-transparent text-sm font-bold text-[#111827] outline-none tabular-nums"
                />
              </div>
            </div>
          </div>

          {formError && <p className="text-xs text-rose-500 font-medium">{formError}</p>}

          <button
            type="button"
            onClick={() => {
              if (phone.length < 10) {
                setFormError('Enter a valid 10 or 11 digit phone number.');
                return;
              }
              if (!Number.isFinite(amtNum) || amtNum < 50) {
                setFormError('Minimum airtime amount is ₦50.');
                return;
              }
              onConfirmPayment(
                {
                  title: 'Airtime',
                  recipientName: `${network} Airtime (${phone})`,
                  recipientAccount: phone,
                  recipientBank: `${network} Nigeria`,
                  amount: amtNum,
                  fee: 0,
                  vat: 0,
                },
                {
                  category: 'Airtime',
                  remark: `${network} Airtime Top-up`,
                  cashbackEarned: cashback,
                }
              );
            }}
            className="w-full h-12 rounded-full bg-[#00B875] text-white font-bold text-sm hover:brightness-95 transition"
          >
            Pay {amtNum >= 50 ? formatNaira(amtNum) : ''}
          </button>
        </div>
      </div>
    );
  }

  // DATA
  if (route === 'data') {
    const plans = DATA_PLANS.filter(
      (p) => p.network === network && p.category === dataCategory
    );
    const activeDataVoucher =
      preselectedVoucher?.category === 'Data' && !preselectedVoucher.used
        ? preselectedVoucher
        : userState.vouchers.find((v) => v.category === 'Data' && !v.used);

    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header title="Mobile Data" />
        <div className="p-4 space-y-4">
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
            <div className="grid grid-cols-4 gap-2">
              {(['MTN', 'Airtel', 'Glo', '9mobile'] as const).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setNetwork(net)}
                  className={`rounded-xl p-2 flex flex-col items-center gap-1 border transition ${
                    network === net
                      ? 'bg-[#E7FBF2] border-[#00B875] text-[#00A86B]'
                      : 'bg-[#F4F5F7] border-transparent text-[#111827]'
                  }`}
                >
                  <NetworkBadge network={net} size={28} />
                  <span className="text-[11px] font-semibold">{net}</span>
                </button>
              ))}
            </div>

            <input
              type="tel"
              aria-label="Recipient phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
              placeholder="Phone Number"
              className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm font-semibold text-[#111827] outline-none tabular-nums"
            />
          </div>

          {activeDataVoucher && (
            <div className="rounded-xl bg-[#E7FBF2] border border-[#00B875]/30 px-3.5 py-2 text-xs text-[#00A86B] font-medium flex items-center gap-2">
              <Ticket className="w-4 h-4 shrink-0" />
              <span>
                ₦{activeDataVoucher.amount} Data Voucher auto-applies on plans &ge; ₦
                {activeDataVoucher.minSpend.toLocaleString()}
              </span>
            </div>
          )}

          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
            <div className="flex items-center gap-4 border-b border-zinc-100 pb-2.5 text-xs font-bold">
              {(['Hot', 'Daily', 'Weekly', 'Monthly'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDataCategory(cat)}
                  className={dataCategory === cat ? 'text-[#00A86B]' : 'text-zinc-500'}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {plans.map((plan) => {
                const discount =
                  activeDataVoucher && plan.price >= activeDataVoucher.minSpend
                    ? activeDataVoucher.amount
                    : 0;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => {
                      if (phone.length < 10) {
                        setFormError('Enter a valid phone number first.');
                        return;
                      }
                      onConfirmPayment(
                        {
                          title: `${plan.network} ${plan.size} Data`,
                          recipientName: `${plan.network} Data (${phone})`,
                          recipientAccount: phone,
                          recipientBank: `${plan.network} Nigeria`,
                          amount: plan.price,
                          fee: 0,
                          vat: 0,
                          discount,
                          packageName: `${plan.size} · ${plan.validity}`,
                        },
                        {
                          category: 'Data',
                          remark: plan.description,
                          cashbackEarned: plan.cashback,
                          voucherIdUsed: discount > 0 ? activeDataVoucher?.id : undefined,
                        }
                      );
                    }}
                    className="rounded-xl bg-[#F4F5F7] hover:bg-[#E7FBF2]/70 border border-zinc-100 p-3 text-left transition flex flex-col justify-between"
                  >
                    <div>
                      <span className="text-base font-extrabold text-[#111827]">
                        {plan.size}
                      </span>
                      <p className="text-[11px] text-[#00A86B] font-semibold">
                        {plan.validity}
                      </p>
                      <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2">
                        {plan.description}
                      </p>
                    </div>
                    <div className="mt-2.5 pt-2 border-t border-zinc-200/70 flex items-center justify-between">
                      <span className="text-sm font-extrabold text-[#111827] tabular-nums">
                        {formatNaira(plan.price)}
                      </span>
                      <span className="text-[10px] font-semibold text-amber-600">
                        +₦{plan.cashback} CB
                      </span>
                    </div>
                  </button>
                );
              })}
              {plans.length === 0 && (
                <p className="col-span-2 py-6 text-center text-xs text-zinc-500">
                  Switch tab to view available {network} plans.
                </p>
              )}
            </div>
            {formError && <p className="mt-2 text-xs text-rose-500">{formError}</p>}
          </div>
        </div>
      </div>
    );
  }

  // ELECTRICITY
  if (route === 'electricity') {
    const amtNum = Number(elecAmount || '0');
    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header title="Electricity" />
        <div className="p-4 space-y-4">
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
            <label htmlFor="disco-select" className="block text-xs text-zinc-500 font-medium">
              Distribution Company (DisCo)
            </label>
            <select
              id="disco-select"
              value={discoId}
              onChange={(e) => setDiscoId(e.target.value)}
              className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 px-3 text-sm font-semibold text-[#111827] outline-none"
            >
              {ELECTRICITY_DISCOS.map((d) => (
                <option key={d.id} value={d.id} className="bg-white text-[#111827]">
                  {d.name} — {d.state}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2">
              {(['Prepaid', 'Postpaid'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMeterType(t)}
                  className={`h-10 rounded-xl text-xs font-bold transition ${
                    meterType === t
                      ? 'bg-[#00B875] text-white'
                      : 'bg-[#F4F5F7] text-zinc-600'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="meter-num" className="block text-xs text-zinc-500 mb-1">
                Meter Number (e.g. 45012345678)
              </label>
              <input
                id="meter-num"
                type="text"
                inputMode="numeric"
                value={meterNumber}
                onChange={(e) =>
                  setMeterNumber(e.target.value.replace(/\D/g, '').slice(0, 13))
                }
                className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm font-semibold text-[#111827] outline-none tabular-nums"
              />
            </div>

            {meterLookup.found ? (
              <div className="rounded-xl bg-[#E7FBF2] p-3 text-xs space-y-0.5">
                <div className="flex items-center gap-1.5 font-bold text-[#00A86B]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{meterLookup.customerName}</span>
                </div>
                <p className="text-zinc-600">{meterLookup.address}</p>
              </div>
            ) : (
              <p className="text-xs text-rose-500">{meterLookup.error}</p>
            )}
          </div>

          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
            <label htmlFor="elec-amt" className="block text-xs text-zinc-500 font-medium">
              Amount (Minimum ₦500)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[1000, 2000, 5000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setElecAmount(String(v))}
                  className={`h-10 rounded-xl text-xs font-bold tabular-nums border ${
                    amtNum === v
                      ? 'bg-[#E7FBF2] text-[#00A86B] border-[#00B875]'
                      : 'bg-[#F4F5F7] border-transparent text-[#111827]'
                  }`}
                >
                  ₦{v.toLocaleString()}
                </button>
              ))}
            </div>
            <input
              id="elec-amt"
              type="number"
              value={elecAmount}
              onChange={(e) => setElecAmount(e.target.value)}
              className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm font-bold text-[#111827] outline-none tabular-nums"
            />
          </div>

          <button
            type="button"
            disabled={!meterLookup.found || amtNum < 500}
            onClick={() =>
              onConfirmPayment(
                {
                  title: `${selectedDisco.shortName} ${meterType}`,
                  recipientName: meterLookup.customerName ?? 'Prepaid Meter',
                  recipientAccount: meterNumber,
                  recipientBank: selectedDisco.name,
                  amount: amtNum,
                  fee: 0,
                  vat: 0,
                  packageName: `${meterType} Token`,
                },
                {
                  category: 'Electricity',
                  remark: `${selectedDisco.shortName} ${meterType} Electricity`,
                  cashbackEarned: 20,
                }
              )
            }
            className="w-full h-12 rounded-full bg-[#00B875] disabled:opacity-40 text-white font-bold text-sm hover:brightness-95 transition"
          >
            Pay {amtNum >= 500 ? formatNaira(amtNum) : ''}
          </button>
        </div>
      </div>
    );
  }

  // TELEVISION SUBSCRIPTIONS
  if (route === 'tv') {
    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header title="TV Subscription" />
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            {TV_PROVIDERS.map((prov) => (
              <button
                key={prov.id}
                type="button"
                onClick={() => {
                  setTvProviderId(prov.id);
                  setSelectedTvPkgId(prov.packages[0].id);
                  if (prov.id === 'DStv') setSmartcard('7029182736');
                  if (prov.id === 'GOtv') setSmartcard('8012345678');
                  if (prov.id === 'StarTimes') setSmartcard('4123456789');
                }}
                className={`rounded-2xl p-3 flex flex-col items-center gap-1.5 border transition shadow-[0_1px_4px_rgba(0,0,0,0.04)] ${
                  tvProviderId === prov.id
                    ? 'bg-[#E7FBF2] border-[#00B875]'
                    : 'bg-white border-transparent'
                }`}
              >
                <span
                  style={{backgroundColor: prov.color}}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white text-[10px] font-extrabold"
                >
                  {prov.name}
                </span>
                <span className="text-xs font-bold text-[#111827]">{prov.name}</span>
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
            <label htmlFor="smartcard-input" className="block text-xs text-zinc-500">
              Smartcard / IUC Number
            </label>
            <input
              id="smartcard-input"
              type="text"
              inputMode="numeric"
              value={smartcard}
              onChange={(e) =>
                setSmartcard(e.target.value.replace(/\D/g, '').slice(0, 12))
              }
              className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm font-semibold text-[#111827] outline-none tabular-nums"
            />
            {smartcardLookup.found ? (
              <div className="rounded-xl bg-[#E7FBF2] p-3 text-xs space-y-0.5">
                <div className="flex items-center gap-1.5 font-bold text-[#00A86B]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{smartcardLookup.customerName}</span>
                </div>
                <p className="text-zinc-600">
                  Current Bouquet: {smartcardLookup.currentBouquet}
                </p>
              </div>
            ) : (
              <p className="text-xs text-rose-500">{smartcardLookup.error}</p>
            )}
          </div>

          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-2.5">
            <p className="text-xs font-semibold text-zinc-500">
              Select {selectedTvProvider.name} Bouquet
            </p>
            {selectedTvProvider.packages.map((pkg) => (
              <button
                key={pkg.id}
                type="button"
                onClick={() => setSelectedTvPkgId(pkg.id)}
                className={`w-full rounded-xl p-3 flex items-center justify-between text-left border transition ${
                  selectedTvPkgId === pkg.id
                    ? 'bg-[#E7FBF2] border-[#00B875]'
                    : 'bg-[#F4F5F7] border-transparent'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-[#111827]">{pkg.name}</p>
                  <p className="text-[11px] text-zinc-500">{pkg.channels}</p>
                </div>
                <span className="text-sm font-extrabold text-[#00A86B] tabular-nums">
                  {formatNaira(pkg.price)}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!smartcardLookup.found}
            onClick={() =>
              onConfirmPayment(
                {
                  title: `${selectedTvPackage.name} Renewal`,
                  recipientName: smartcardLookup.customerName ?? 'TV Subscriber',
                  recipientAccount: smartcard,
                  recipientBank: selectedTvProvider.name,
                  amount: selectedTvPackage.price,
                  fee: 0,
                  vat: 0,
                  packageName: selectedTvPackage.name,
                },
                {
                  category: 'TV',
                  remark: `${selectedTvPackage.name} Subscription`,
                  cashbackEarned: 30,
                }
              )
            }
            className="w-full h-12 rounded-full bg-[#00B875] disabled:opacity-40 text-white font-bold text-sm hover:brightness-95 transition"
          >
            Pay {formatNaira(selectedTvPackage.price)}
          </button>
        </div>
      </div>
    );
  }

  // BETTING
  if (route === 'betting') {
    const plat =
      BETTING_PLATFORMS.find((b) => b.id === betPlatformId) ??
      BETTING_PLATFORMS[0];
    const amtNum = Number(betAmount || '0');
    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header title="Betting Top-up" />
        <div className="p-4 space-y-4">
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
            <p className="text-xs font-semibold text-zinc-500">
              Select Betting Platform
            </p>
            <div className="grid grid-cols-2 gap-2">
              {BETTING_PLATFORMS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBetPlatformId(b.id)}
                  className={`rounded-xl p-3 text-left border transition ${
                    betPlatformId === b.id
                      ? 'bg-[#E7FBF2] border-[#00B875]'
                      : 'bg-[#F4F5F7] border-transparent'
                  }`}
                >
                  <p className="text-sm font-bold text-[#111827]">{b.name}</p>
                  <p className="text-[11px] text-[#00A86B] font-medium">{b.bonus}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
            <div>
              <label htmlFor="bet-uid" className="block text-xs text-zinc-500 mb-1">
                {plat.name} User ID
              </label>
              <input
                id="bet-uid"
                type="text"
                value={betUserId}
                onChange={(e) => setBetUserId(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm font-semibold text-[#111827] outline-none"
              />
            </div>

            <div>
              <label htmlFor="bet-amt" className="block text-xs text-zinc-500 mb-1">
                Amount (₦100 minimum)
              </label>
              <input
                id="bet-amt"
                type="number"
                value={betAmount}
                onChange={(e) => setBetAmount(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm font-bold text-[#111827] outline-none tabular-nums"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={!betUserId.trim() || amtNum < 100}
            onClick={() =>
              onConfirmPayment(
                {
                  title: `${plat.name} Funding`,
                  recipientName: `${plat.name} Wallet (${betUserId})`,
                  recipientAccount: betUserId,
                  recipientBank: plat.name,
                  amount: amtNum,
                  fee: 0,
                  vat: 0,
                },
                {
                  category: 'Betting',
                  remark: `${plat.name} Wallet Top-up`,
                  cashbackEarned: 15,
                }
              )
            }
            className="w-full h-12 rounded-full bg-[#00B875] disabled:opacity-40 text-white font-bold text-sm hover:brightness-95 transition"
          >
            Fund {plat.name} ({formatNaira(amtNum)})
          </button>
        </div>
      </div>
    );
  }

  // QR PAY
  if (route === 'qr-pay') {
    const amtNum = Number(qrAmount || '0');
    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header title="QR Pay" />
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 rounded-xl bg-white p-1 shadow-[0_1px_4px_rgba(0,0,0,0.04)]">
            <button
              type="button"
              onClick={() => setQrTab('scan')}
              className={`h-9 rounded-lg text-xs font-bold transition ${
                qrTab === 'scan' ? 'bg-[#00B875] text-white' : 'text-zinc-500'
              }`}
            >
              Pay Merchant QR
            </button>
            <button
              type="button"
              onClick={() => setQrTab('myqr')}
              className={`h-9 rounded-lg text-xs font-bold transition ${
                qrTab === 'myqr' ? 'bg-[#00B875] text-white' : 'text-zinc-500'
              }`}
            >
              My Receive QR
            </button>
          </div>

          {qrTab === 'scan' ? (
            <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-4">
              <div className="aspect-square max-w-[200px] mx-auto rounded-2xl border-2 border-dashed border-[#00B875] bg-[#E7FBF2]/60 flex flex-col items-center justify-center text-center p-4">
                <QrCode className="w-16 h-16 text-[#00A86B]" />
                <p className="mt-2 text-xs text-zinc-600 font-medium">
                  QR Scanner Ready
                </p>
              </div>
              <div>
                <label className="block text-xs text-zinc-500 mb-1">
                  Merchant QR Code
                </label>
                <input
                  type="text"
                  value={qrMerchantCode}
                  onChange={(e) => setQrMerchantCode(e.target.value)}
                  className="w-full h-10 rounded-xl bg-[#F4F5F7] border border-zinc-200 px-3 text-xs text-[#111827] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-500 mb-1">
                  Payment Amount (₦)
                </label>
                <input
                  type="number"
                  value={qrAmount}
                  onChange={(e) => setQrAmount(e.target.value)}
                  className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 px-3 text-sm font-bold text-[#111827] outline-none tabular-nums"
                />
              </div>
              <button
                type="button"
                disabled={amtNum < 50}
                onClick={() =>
                  onConfirmPayment(
                    {
                      title: 'OPay QR Merchant Pay',
                      recipientName: qrMerchantCode
                        ? `QR Merchant (${qrMerchantCode})`
                        : 'QR Merchant',
                      recipientAccount: qrMerchantCode,
                      recipientBank: 'OPay QR Merchant',
                      amount: amtNum,
                      fee: 0,
                      vat: 0,
                    },
                    {
                      category: 'Transfer',
                      remark: `QR Payment (${qrMerchantCode})`,
                    }
                  )
                }
                className="w-full h-12 rounded-full bg-[#00B875] disabled:opacity-40 text-white font-bold text-sm hover:brightness-95 transition"
              >
                Pay {formatNaira(amtNum)}
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] border border-zinc-100 text-[#111827] p-6 text-center space-y-3">
              <p className="text-sm font-extrabold">{userState.profile.fullName}</p>
              <p className="text-xs text-zinc-500 tabular-nums">
                OPay Account: {userState.profile.accountNumber}
              </p>
              <div className="w-44 h-44 mx-auto rounded-2xl border-4 border-[#00B875] flex items-center justify-center bg-[#E7FBF2]">
                <QrCode className="w-32 h-32 text-[#1B1464]" />
              </div>
              <p className="text-[11px] text-zinc-500">
                OPay Receive QR · Profile
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ADD MONEY
  if (route === 'add-money') {
    const amtNum = Number(addAmount || '0');
    const cleanSender = addSenderName.trim();
    const canSubmitCredit =
      Boolean(selectedAddBank) && amtNum > 0 && cleanSender.length >= 2 && !isCrediting;
    const filteredAddBanks = addBanks.filter((b) =>
      b.name.toLowerCase().includes(addBankSearch.trim().toLowerCase())
    );

    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header title="Add Money" />
        <div className="p-4 space-y-4">
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-2">
            <p className="text-xs text-zinc-500">Your OPay Account Number</p>
            <div className="flex items-center justify-between">
              <span className="text-xl font-extrabold tracking-wide text-[#111827] tabular-nums">
                {userState.profile.accountNumber}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(userState.profile.accountNumber);
                  setAddFeedback('Account number copied.');
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#E7FBF2] text-[#00A86B] px-3 py-1 text-xs font-bold"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            </div>
            <p className="text-xs text-zinc-500">{userState.profile.fullName}</p>
          </div>

          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3.5">
            <div>
              <h2 className="text-sm font-bold text-[#111827]">
                Credit From Any Bank
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Pick a sender bank, enter sender name &amp; amount to credit your OPay account and generate a receipt.
              </p>
            </div>

            {/* Select Bank Trigger */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-500">
                Sender Bank
              </label>
              <button
                type="button"
                onClick={() => {
                  if (addBanks.length > 0) {
                    setAddBankSearch('');
                    setAddBankPickerOpen(true);
                  } else {
                    void loadAddMoneyBanks();
                  }
                }}
                className="w-full h-12 rounded-xl bg-[#F4F5F7] border border-zinc-200 hover:border-[#00B875] px-3 flex items-center justify-between gap-2.5 text-left transition"
              >
                {addBanksLoading ? (
                  <div className="flex items-center gap-2.5 text-zinc-500">
                    <Loader2 className="w-4 h-4 animate-spin text-[#00B875]" />
                    <span className="text-sm font-medium">Loading banks...</span>
                  </div>
                ) : selectedAddBank ? (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BankAvatarBadge
                      bankName={selectedAddBank.name}
                      logo={selectedAddBank.logo}
                      singleLetterFallback
                      size={28}
                    />
                    <span className="text-sm font-semibold text-[#111827] truncate">
                      {selectedAddBank.name}
                    </span>
                  </div>
                ) : (
                  <span className="text-sm font-semibold text-zinc-500">
                    Select Bank
                  </span>
                )}
                <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
              </button>

              {addBanksError && (
                <div
                  role="alert"
                  className="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold bg-rose-50 text-rose-700"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="leading-snug">{addBanksError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadAddMoneyBanks()}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 border border-rose-200"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry
                  </button>
                </div>
              )}

              {/* Quick Bank Chips */}
              {addBanks.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  {[
                    'Moniepoint',
                    'OPay',
                    'Access Bank',
                    'Kuda',
                    'PalmPay',
                  ].map((quickKeyword) => {
                    const found = addBanks.find((b) =>
                      b.name.toLowerCase().includes(quickKeyword.toLowerCase())
                    );
                    if (!found) return null;
                    const active = found.code === selectedAddBank?.code;
                    return (
                      <button
                        key={quickKeyword}
                        type="button"
                        onClick={() => setSelectedAddBank(found)}
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition ${
                          active
                            ? 'bg-[#E7FBF2] text-[#00A86B] border-[#00B875]'
                            : 'bg-[#F4F5F7] text-zinc-600 border-transparent'
                        }`}
                      >
                        {quickKeyword}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sender Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="add-money-sender-name"
                className="block text-xs font-semibold text-zinc-500"
              >
                Sender Name
              </label>
              <input
                id="add-money-sender-name"
                type="text"
                value={addSenderName}
                onChange={(e) => setAddSenderName(e.target.value)}
                placeholder="e.g. SAMUEL DAVE"
                className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm font-semibold text-[#111827] outline-none"
              />
            </div>

            {/* Amount Presets & Input */}
            <div className="space-y-2">
              <label
                htmlFor="add-money-amount"
                className="block text-xs font-semibold text-zinc-500"
              >
                Amount
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[2000, 5000, 20000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAddAmount(String(val))}
                    className={`h-10 rounded-xl text-xs font-bold tabular-nums border ${
                      amtNum === val
                        ? 'bg-[#E7FBF2] text-[#00A86B] border-[#00B875]'
                        : 'bg-[#F4F5F7] border-transparent text-[#111827]'
                    }`}
                  >
                    +₦{val.toLocaleString()}
                  </button>
                ))}
              </div>
              <input
                id="add-money-amount"
                type="number"
                value={addAmount}
                onChange={(e) => setAddAmount(e.target.value)}
                placeholder="Enter amount"
                className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm font-bold text-[#111827] outline-none tabular-nums"
              />
            </div>

            <button
              type="button"
              disabled={!canSubmitCredit}
              onClick={async () => {
                if (!selectedAddBank) return;
                setIsCrediting(true);
                setAddFeedback(null);
                try {
                  const createdTx = await onSimulatedCredit(
                    amtNum,
                    `Transfer from ${cleanSender}`,
                    cleanSender,
                    selectedAddBank.name,
                    selectedAddBank.logo
                  );
                  if (createdTx) {
                    setLastCreditTx(createdTx);
                  }
                  setAddFeedback(
                    `Credited ${formatNaira(amtNum)} from ${cleanSender} (${selectedAddBank.name}).`
                  );
                } finally {
                  setIsCrediting(false);
                }
              }}
              className="w-full h-12 rounded-full bg-[#00B875] disabled:opacity-40 text-white font-bold text-sm hover:brightness-95 transition"
            >
              {isCrediting
                ? 'Crediting...'
                : `Add ${amtNum > 0 ? formatNaira(amtNum) : ''} Now`}
            </button>

            {addFeedback && !lastCreditTx && (
              <p className="text-xs text-[#00A86B] font-semibold text-center">
                {addFeedback}
              </p>
            )}
          </div>

          {/* Generated Credit Receipt Card */}
          {lastCreditTx && (
            <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3 border border-[#00B875]/30">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#00B875] shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#111827]">
                    Credit Successful · {formatNaira(lastCreditTx.amount)}
                  </p>
                  <p className="text-xs text-zinc-500 truncate">
                    From {lastCreditTx.senderName} · {lastCreditTx.senderBank}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#F4F5F7] px-3 py-2.5 text-xs space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-zinc-500 shrink-0">Transaction No.</span>
                  <span className="font-semibold text-[#111827] tabular-nums text-right break-all">
                    {lastCreditTx.reference}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Notification</span>
                  <span className="font-semibold text-[#00A86B]">
                    Will pop up on Home Dashboard
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenCreditReceipt?.(lastCreditTx)}
                  className="h-10 rounded-full bg-[#E7FBF2] text-[#00A86B] font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-[#D4F6E6] transition"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>View Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="h-10 rounded-full bg-[#00B875] text-white font-bold text-xs hover:brightness-95 transition"
                >
                  Go to Dashboard
                </button>
              </div>
              {onOpenCreditDetails && (
                <button
                  type="button"
                  onClick={() => onOpenCreditDetails(lastCreditTx)}
                  className="w-full text-center text-xs font-semibold text-zinc-500 hover:text-[#111827] py-1"
                >
                  View Full Transaction Details
                </button>
              )}
            </div>
          )}
        </div>

        {/* Select Bank Modal */}
        {addBankPickerOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl max-h-[82vh] flex flex-col overflow-hidden shadow-2xl">
              <div className="px-4 py-3.5 border-b border-zinc-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827]">
                  Select Sender Bank
                </h3>
                <button
                  type="button"
                  onClick={() => setAddBankPickerOpen(false)}
                  aria-label="Close bank picker"
                  className="p-1.5 rounded-full hover:bg-zinc-100 text-zinc-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 border-b border-zinc-100">
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={addBankSearch}
                    onChange={(e) => setAddBankSearch(e.target.value)}
                    placeholder="Search bank (Moniepoint, OPay, Access, Kuda...)"
                    className="w-full h-10 rounded-xl bg-[#F4F5F7] pl-9 pr-3 text-xs font-medium text-[#111827] outline-none"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-zinc-100">
                {filteredAddBanks.map((bank) => {
                  const isSelected = bank.code === selectedAddBank?.code;
                  return (
                    <button
                      key={`${bank.code}-${bank.name}`}
                      type="button"
                      onClick={() => {
                        setSelectedAddBank(bank);
                        setAddBankPickerOpen(false);
                      }}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition ${
                        isSelected ? 'bg-[#E7FBF2]' : 'hover:bg-zinc-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <BankAvatarBadge
                          bankName={bank.name}
                          logo={bank.logo}
                          singleLetterFallback
                          size={32}
                        />
                        <span className="text-sm font-semibold text-[#111827] truncate">
                          {bank.name}
                        </span>
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-[#00B875] shrink-0" />
                      )}
                    </button>
                  );
                })}
                {filteredAddBanks.length === 0 && (
                  <p className="p-6 text-center text-xs text-zinc-500">
                    No matching bank found.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SAVINGS BUCKET
  if (route === 'savings-bucket') {
    const labels = {
      targets: 'Targets Savings',
      safeBox: 'SafeBox (20% p.a.)',
      fixed: 'Fixed Savings',
      spendAndSave: 'Spend & Save',
    };
    const bucketBal = userState.balances[savingsBucket];
    const available = getAvailableBalance(userState);
    const amtNum = Number(savAmount || '0');

    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header title={labels[savingsBucket]} />
        <div className="p-4 space-y-4">
          <div className="rounded-2xl p-5 text-white bg-[#00B875]">
            <p className="text-xs font-semibold text-white/90">Bucket Balance</p>
            <p className="text-3xl font-extrabold tabular-nums mt-1">
              {formatNaira(bucketBal)}
            </p>
            <p className="text-xs font-medium mt-2 text-white/90">
              Available Wallet/OWealth: {formatNaira(available)}
            </p>
          </div>

          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSavDir('deposit')}
                className={`h-10 rounded-xl text-xs font-bold transition ${
                  savDir === 'deposit'
                    ? 'bg-[#00B875] text-white'
                    : 'bg-[#F4F5F7] text-zinc-600'
                }`}
              >
                Save / Deposit
              </button>
              <button
                type="button"
                onClick={() => setSavDir('withdraw')}
                className={`h-10 rounded-xl text-xs font-bold transition ${
                  savDir === 'withdraw'
                    ? 'bg-[#00B875] text-white'
                    : 'bg-[#F4F5F7] text-zinc-600'
                }`}
              >
                Withdraw to OWealth
              </button>
            </div>

            <input
              type="number"
              value={savAmount}
              onChange={(e) => {
                setSavAmount(e.target.value);
                setSavMsg(null);
              }}
              className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm font-bold text-[#111827] outline-none tabular-nums"
            />

            <button
              type="button"
              onClick={() => {
                const res = onSavingsMove(savingsBucket, savDir, amtNum);
                if (res.ok) {
                  setSavMsg({
                    ok: true,
                    text: `${
                      savDir === 'deposit' ? 'Saved' : 'Withdrew'
                    } ${formatNaira(amtNum)} successfully.`,
                  });
                } else {
                  setSavMsg({ok: false, text: res.error ?? 'Action failed.'});
                }
              }}
              className="w-full h-12 rounded-full bg-[#00B875] text-white font-bold text-sm hover:brightness-95 transition"
            >
              {savDir === 'deposit' ? 'Save Now' : 'Withdraw Now'}
            </button>

            {savMsg && (
              <p
                className={`text-xs text-center font-semibold ${
                  savMsg.ok ? 'text-[#00A86B]' : 'text-rose-500'
                }`}
              >
                {savMsg.text}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // LOANS CENTER
  if (route === 'loans') {
    const monthlyRate = 0.045;
    const interest = Math.round(loanAmount * monthlyRate * (loanDays / 30));
    const totalRepay = loanAmount + interest;
    const dueDatePreview = new Date(
      Date.now() + loanDays * 24 * 60 * 60 * 1000
    ).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const creditSummary = getLoanCreditSummary(userState);
    const walletAvail = getAvailableBalance(userState);
    const loans = userState.loans ?? [];
    const activeLoans = loans.filter((l) => l.status === 'Active');
    const repaidLoans = loans.filter((l) => l.status === 'Repaid');
    const exceedsLimit = loanAmount > creditSummary.availableLimit;

    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header title="Loan Center" />
        <div className="p-4 space-y-4">
          <div className="rounded-2xl bg-[#E7FBF2] border border-[#00B875]/30 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#00A86B] font-bold">
                EaseMoni Instant Credit
              </p>
              <span className="rounded-full bg-[#00B875]/15 text-[#008A54] text-[10px] font-bold px-2.5 py-0.5">
                Tier {userState.profile.tier} Eligible
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <p className="text-[11px] text-zinc-600">Available Limit</p>
                <p className="text-lg font-extrabold text-[#111827] tabular-nums">
                  {formatNaira(creditSummary.availableLimit)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-zinc-600">Wallet Balance</p>
                <p className="text-lg font-extrabold text-[#00A86B] tabular-nums">
                  {formatNaira(walletAvail)}
                </p>
              </div>
            </div>
            {creditSummary.outstandingBalance > 0 && (
              <div className="pt-2 border-t border-[#00B875]/20 flex items-center justify-between text-xs">
                <span className="text-zinc-600">Outstanding Loan Balance</span>
                <span className="font-bold text-amber-700 tabular-nums">
                  {formatNaira(creditSummary.outstandingBalance)}
                </span>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="text-zinc-500">Loan Amount</span>
                <span className="font-extrabold text-[#00A86B] tabular-nums">
                  {formatNaira(loanAmount)}
                </span>
              </div>
              <input
                type="range"
                min={5000}
                max={100000}
                step={5000}
                value={loanAmount}
                onChange={(e) => {
                  setLoanAmount(Number(e.target.value));
                  setLoanFeedback(null);
                }}
                className="w-full accent-[#00B875]"
              />
              <div className="mt-2.5 grid grid-cols-4 gap-2">
                {[10000, 25000, 50000, 100000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setLoanAmount(preset);
                      setLoanFeedback(null);
                    }}
                    className={`h-8 rounded-lg text-[11px] font-bold tabular-nums transition ${
                      loanAmount === preset
                        ? 'bg-[#E7FBF2] text-[#008A54] border border-[#00B875]/40'
                        : 'bg-[#F4F5F7] text-zinc-600'
                    }`}
                  >
                    ₦{(preset / 1000).toFixed(0)}k
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {([30, 60, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setLoanDays(d);
                    setLoanFeedback(null);
                  }}
                  className={`h-10 rounded-xl text-xs font-bold transition ${
                    loanDays === d
                      ? 'bg-[#00B875] text-white'
                      : 'bg-[#F4F5F7] text-zinc-600'
                  }`}
                >
                  {d} Days
                </button>
              ))}
            </div>

            <div className="rounded-xl bg-[#F4F5F7] p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-500">Principal</span>
                <span className="font-bold text-[#111827] tabular-nums">
                  {formatNaira(loanAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Interest (4.5%/mo)</span>
                <span className="font-bold text-[#111827] tabular-nums">
                  {formatNaira(interest)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Repayment Due Date</span>
                <span className="font-bold text-[#111827]">{dueDatePreview}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-zinc-200">
                <span className="font-bold text-[#111827]">Total Repayment</span>
                <span className="font-extrabold text-[#00A86B] tabular-nums">
                  {formatNaira(totalRepay)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={exceedsLimit || creditSummary.availableLimit < 5000}
              onClick={() => {
                const res = onTakeLoan(loanAmount, loanDays);
                if (res.ok) {
                  setLoanFeedback({
                    ok: true,
                    text: `${formatNaira(loanAmount)} loan disbursed to your OPay wallet!`,
                  });
                } else {
                  setLoanFeedback({
                    ok: false,
                    text: res.error ?? 'Unable to disburse loan.',
                  });
                }
              }}
              className="w-full h-12 rounded-full bg-[#00B875] disabled:bg-[#A7E5CE] text-white font-bold text-sm hover:brightness-95 transition"
            >
              {exceedsLimit
                ? 'Exceeds Available Credit Limit'
                : `Borrow ${formatNaira(loanAmount)} Now`}
            </button>
            {loanFeedback && (
              <p
                className={`text-xs font-semibold text-center ${
                  loanFeedback.ok ? 'text-[#00A86B]' : 'text-rose-600'
                }`}
              >
                {loanFeedback.text}
              </p>
            )}
          </div>

          {activeLoans.length > 0 && (
            <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#111827]">
                  Active Loans ({activeLoans.length})
                </h2>
                <span className="text-[11px] text-zinc-500">
                  Tap to repay from wallet
                </span>
              </div>
              <div className="space-y-3">
                {activeLoans.map((loan) => {
                  const remaining = Number(
                    Math.max(0, loan.totalRepayable - loan.amountRepaid).toFixed(2)
                  );
                  const pct = Math.min(
                    100,
                    Math.round((loan.amountRepaid / loan.totalRepayable) * 100)
                  );
                  const halfPay = Number((remaining / 2).toFixed(2));
                  return (
                    <div
                      key={loan.id}
                      className="rounded-xl bg-[#F4F5F7] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold text-[#111827]">
                            {loan.provider} · {loan.tenorDays} Days
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            Due{' '}
                            {new Date(loan.dueAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                        <span className="rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold px-2.5 py-0.5">
                          Active
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-zinc-500">Remaining</span>
                        <span className="text-sm font-extrabold text-[#111827] tabular-nums">
                          {formatNaira(remaining)}
                        </span>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-zinc-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#00B875] transition-all"
                          style={{width: `${pct}%`}}
                        />
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {remaining >= 2000 && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = onRepayLoan(loan.id, halfPay);
                              setLoanFeedback(
                                res.ok
                                  ? {
                                      ok: true,
                                      text: `Repaid ${formatNaira(halfPay)} toward your loan.`,
                                    }
                                  : {
                                      ok: false,
                                      text: res.error ?? 'Repayment failed.',
                                    }
                              );
                            }}
                            className="flex-1 h-9 rounded-full bg-white border border-zinc-200 text-xs font-bold text-[#111827] hover:bg-zinc-50 transition"
                          >
                            Pay 50%
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const res = onRepayLoan(loan.id);
                            setLoanFeedback(
                              res.ok
                                ? {
                                    ok: true,
                                    text: `Loan fully repaid (${formatNaira(remaining)}).`,
                                  }
                                : {
                                    ok: false,
                                    text: res.error ?? 'Repayment failed.',
                                  }
                            );
                          }}
                          className="flex-1 h-9 rounded-full bg-[#00B875] text-xs font-bold text-white hover:brightness-95 transition"
                        >
                          Repay Full ({formatNaira(remaining)})
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {repaidLoans.length > 0 && (
            <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-2.5">
              <h2 className="text-sm font-bold text-[#111827]">
                Repaid Loans ({repaidLoans.length})
              </h2>
              <div className="divide-y divide-zinc-100">
                {repaidLoans.map((loan) => (
                  <div
                    key={loan.id}
                    className="py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#111827]">
                        {formatNaira(loan.principal)} ({loan.tenorDays} Days)
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        Total paid: {formatNaira(loan.totalRepayable)}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#E7FBF2] text-[#00A86B] text-[10px] font-bold px-2.5 py-0.5">
                      Repaid
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ALL SERVICES DIRECTORY
  return (
    <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
      <Header title="All Services" />
      <div className="p-4 grid grid-cols-3 gap-3">
        {[
          {label: 'To OPay', icon: <Smartphone className="w-5 h-5 text-[#00A86B]" />, route: 'transfer-opay' as SubRoute},
          {label: 'To Bank', icon: <Landmark className="w-5 h-5 text-[#00A86B]" />, route: 'transfer-bank' as SubRoute},
          {label: 'Add Money', icon: <CreditCard className="w-5 h-5 text-[#00A86B]" />, route: 'add-money' as SubRoute},
          {label: 'Airtime', icon: <Smartphone className="w-5 h-5 text-[#00A86B]" />, route: 'airtime' as SubRoute},
          {label: 'Mobile Data', icon: <Wifi className="w-5 h-5 text-[#00A86B]" />, route: 'data' as SubRoute},
          {label: 'Electricity', icon: <Zap className="w-5 h-5 text-amber-500" />, route: 'electricity' as SubRoute},
          {label: 'TV Sub', icon: <Tv className="w-5 h-5 text-sky-500" />, route: 'tv' as SubRoute},
          {label: 'Betting', icon: <Flame className="w-5 h-5 text-rose-500" />, route: 'betting' as SubRoute},
          {label: 'QR Pay', icon: <QrCode className="w-5 h-5 text-[#00A86B]" />, route: 'qr-pay' as SubRoute},
          {label: 'Loan Center', icon: <PiggyBank className="w-5 h-5 text-[#00A86B]" />, route: 'loans' as SubRoute},
          {label: 'Security', icon: <ShieldCheck className="w-5 h-5 text-[#00A86B]" />, route: 'security-center' as SubRoute},
          {label: 'History', icon: <CheckCircle2 className="w-5 h-5 text-zinc-700" />, route: 'transactions' as SubRoute},
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigateSub(item.route)}
            className="rounded-2xl bg-white hover:bg-[#E7FBF2]/40 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 flex flex-col items-center gap-2 transition"
          >
            <span className="w-11 h-11 rounded-full bg-[#E7FBF2] flex items-center justify-center">
              {item.icon}
            </span>
            <span className="text-xs font-semibold text-[#111827]">
              {item.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
