import React, {useState} from 'react';
import {
  ArrowLeft,
  Bell,
  Camera,
  Check,
  CheckCheck,
  ChevronRight,
  Copy,
  Download,
  Fingerprint,
  Gauge,
  Info,
  Lock,
  Moon,
  Pencil,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import {
  AppNotification,
  AppSettings,
  PersistedUserState,
  SubRoute,
  TransactionRecord,
  UserProfile,
} from '../types/opay';
import {maskEmailDisplay, maskPhoneDisplay} from '../utils/format';
import {
  EditableProfileField,
  formatDobDisplay,
  GENDER_OPTIONS,
  normalizeAccountNumberInput,
  TIER_OPTIONS,
  validateProfileFieldUpdate,
} from '../utils/profileEdit';
import {
  detectBiometricPlatform,
  enrollDeviceBiometrics,
  isBiometricEnrolled,
  isPlatformBiometricsSupported,
} from '../services/biometricService';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {PWAInstallButton} from '../components/PWAInstallBanner';

interface ProfileAndSettingsProps {
  route: SubRoute;
  userState: PersistedUserState;
  existingPhones?: string[];
  onBack: () => void;
  onUpdateProfile: (next: UserProfile) => Promise<void>;
  onUpdateSettings: (next: AppSettings) => Promise<void>;
  onUpdateUserState: (next: PersistedUserState) => Promise<void>;
  onMarkNotificationsRead: (id?: string) => Promise<void>;
  onOpenTransaction: (tx: TransactionRecord) => void;
  onResetDemoData: () => Promise<void>;
  onSignOut: () => void;
}

export const ProfileAndSettingsPages: React.FC<ProfileAndSettingsProps> = ({
  route,
  userState,
  existingPhones = [],
  onBack,
  onUpdateProfile,
  onUpdateSettings,
  onUpdateUserState,
  onMarkNotificationsRead,
  onOpenTransaction,
  onResetDemoData,
  onSignOut,
}) => {
  const biometricPlatform = detectBiometricPlatform();
  const BiometricIcon =
    biometricPlatform.kind === 'face' ? ScanFace : Fingerprint;
  const biometricEnrolled = isBiometricEnrolled(userState);
  const {isInstallable, isInstalled, install: installPwa} = usePWAInstall();
  const [editField, setEditField] = useState<
    null | EditableProfileField | 'pin' | 'password'
  >(null);
  const [fieldVal, setFieldVal] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [notifFilter, setNotifFilter] = useState<
    'All' | AppNotification['category']
  >('All');
  const [apkInfo, setApkInfo] = useState<{
    available: boolean;
    downloadUrl?: string;
    sizeBytes?: number;
  }>({available: false});
  const [showApkModal, setShowApkModal] = useState(false);
  const [biometricsSupported, setBiometricsSupported] = useState<boolean | null>(
    null
  );
  const [showBiometricSetupModal, setShowBiometricSetupModal] = useState(false);
  const [enableBioPaymentOnSetup, setEnableBioPaymentOnSetup] = useState(true);
  const [bioSetupBusy, setBioSetupBusy] = useState(false);
  const [bioSetupError, setBioSetupError] = useState<string | null>(null);

  React.useEffect(() => {
    if (route !== 'settings' && route !== 'security-center') return;
    let active = true;
    isPlatformBiometricsSupported().then((supported) => {
      if (active) setBiometricsSupported(supported);
    });
    if (route === 'settings') {
      fetch('/api/android-apk/status')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (active && data?.available) {
            setApkInfo({
              available: true,
              downloadUrl: data.downloadUrl,
              sizeBytes: data.sizeBytes,
            });
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [route]);

  const notifyStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2600);
  };

  const Header = ({
    title,
    right,
  }: {
    title: string;
    right?: React.ReactNode;
  }) => (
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
      <div className="min-w-[32px] flex justify-end">{right}</div>
    </header>
  );

  // MY PROFILE
  if (route === 'profile') {
    const p = userState.profile;
    const openProfileEditor = (
      field: EditableProfileField,
      initialVal: string
    ) => {
      setEditError(null);
      setFieldVal(initialVal);
      setEditField(field);
    };

    const fieldLabelMap: Record<EditableProfileField, string> = {
      accountNumber: 'OPay Account Number',
      tier: 'Account Tier',
      fullName: 'Full Name',
      phone: 'Mobile Number',
      nickname: 'Nickname',
      gender: 'Gender',
      dob: 'Date of Birth',
      email: 'Email Address',
      address: 'Residential Address',
    };

    const tierLimitsSummary: Record<UserProfile['tier'], string> = {
      1: 'Single: ₦50,000 · Daily: ₦200,000',
      2: 'Single: ₦200,000 · Daily: ₦1,000,000',
      3: 'Single: ₦5,000,000 · Daily: ₦25,000,000',
    };

    const saveProfileEdit = async (overrideVal?: string | number) => {
      if (!editField || editField === 'pin' || editField === 'password') return;
      const valToValidate =
        overrideVal !== undefined ? overrideVal : fieldVal;
      const result = validateProfileFieldUpdate(
        editField,
        valToValidate,
        p,
        existingPhones
      );
      if (!result.ok) {
        setEditError(result.error);
        return;
      }
      setSavingEdit(true);
      setEditError(null);
      try {
        await onUpdateProfile({...p, ...result.patch});
        const label = fieldLabelMap[editField];
        setEditField(null);
        notifyStatus(`${label} updated.`);
      } finally {
        setSavingEdit(false);
      }
    };

    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header title="My Profile" />
        <div className="p-4 space-y-4">
          {statusMsg && (
            <div className="rounded-xl bg-[#E7FBF2] border border-[#00B875]/30 px-3.5 py-2 text-xs text-[#00A86B] font-medium text-center">
              {statusMsg}
            </div>
          )}

          {/* Avatar & Account Number Card */}
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-5 space-y-4">
            <div className="flex flex-col items-center">
              <label
                aria-label="Change profile photo"
                className="relative cursor-pointer group"
              >
                <div className="w-18 h-18 rounded-full bg-gradient-to-br from-[#00B875] to-emerald-700 flex items-center justify-center text-xl font-extrabold text-white overflow-hidden border-2 border-[#E7FBF2]">
                  {p.avatarUrl ? (
                    <img
                      src={p.avatarUrl}
                      alt={p.nickname}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    p.nickname.slice(0, 2).toUpperCase()
                  )}
                </div>
                <span className="absolute bottom-0 inset-x-0 bg-black/50 py-0.5 flex justify-center rounded-b-full">
                  <Camera className="w-3.5 h-3.5 text-white" />
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = async () => {
                      await onUpdateProfile({
                        ...p,
                        avatarUrl: String(reader.result),
                      });
                      notifyStatus('Profile avatar updated locally.');
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => openProfileEditor('nickname', p.nickname)}
                className="mt-2.5 text-base font-bold text-[#111827] inline-flex items-center gap-1 hover:text-[#00A86B] transition"
              >
                <span>{p.nickname}</span>
              </button>
              {p.avatarUrl && (
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateProfile({...p, avatarUrl: undefined});
                    notifyStatus('Profile photo removed.');
                  }}
                  className="mt-1 text-[11px] font-semibold text-rose-500 hover:underline"
                >
                  Remove Photo
                </button>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-zinc-100 text-sm gap-2">
              <span className="text-zinc-500">OPay Account Number</span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Edit OPay Account Number"
                  onClick={() =>
                    openProfileEditor('accountNumber', p.accountNumber)
                  }
                  className="inline-flex items-center gap-1 font-semibold text-[#111827] tabular-nums hover:text-[#00A86B] transition"
                >
                  <span>{p.accountNumber}</span>
                  <Pencil className="w-3.5 h-3.5 text-zinc-400" />
                </button>
                <button
                  type="button"
                  aria-label="Copy OPay Account Number"
                  onClick={() => {
                    void navigator.clipboard
                      ?.writeText(p.accountNumber)
                      ?.catch(() => {});
                    notifyStatus('Account number copied.');
                  }}
                  className="p-1 rounded-md hover:bg-zinc-100 text-zinc-400 hover:text-[#111827] transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-500">Account Tier</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Edit Account Tier"
                  onClick={() => openProfileEditor('tier', String(p.tier))}
                  className="rounded-full bg-[#E7FBF2] px-2.5 py-0.5 text-xs font-bold text-[#00A86B] inline-flex items-center gap-1 hover:brightness-95 transition"
                >
                  <span>Tier {p.tier}</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
                {p.tier < 3 && (
                  <button
                    type="button"
                    onClick={async () => {
                      const nextTier = (p.tier + 1) as 1 | 2 | 3;
                      await onUpdateProfile({
                        ...p,
                        tier: nextTier,
                      });
                      notifyStatus(`KYC upgraded to Tier ${nextTier}!`);
                    }}
                    className="rounded-full bg-rose-50 text-rose-500 border border-rose-200 text-xs font-bold px-2.5 py-0.5"
                  >
                    Upgrade &gt;
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Personal Info Rows */}
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] divide-y divide-zinc-100 text-sm">
            <button
              type="button"
              onClick={() => openProfileEditor('fullName', p.fullName)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-50 transition"
            >
              <span className="text-zinc-500 shrink-0">Full Name</span>
              <span className="inline-flex items-center gap-1 font-semibold text-right text-[#111827] min-w-0">
                <span className="truncate">{p.fullName}</span>
                <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => openProfileEditor('phone', p.phone)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-50 transition"
            >
              <span className="text-zinc-500">Mobile Number</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#111827] tabular-nums">
                <span>+234{p.phone}</span>
                <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => openProfileEditor('nickname', p.nickname)}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 transition"
            >
              <span className="text-zinc-500">Nickname</span>
              <span className="inline-flex items-center gap-1 text-[#111827] font-semibold">
                <span>{p.nickname}</span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => openProfileEditor('gender', p.gender)}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 transition"
            >
              <span className="text-zinc-500">Gender</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#111827]">
                <span>{p.gender}</span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => openProfileEditor('dob', p.dob)}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 transition"
            >
              <span className="text-zinc-500">Date of birth</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#111827] tabular-nums">
                <span>
                  {formatDobDisplay(
                    p.dob,
                    userState.settings.privacyMaskDetails
                  )}
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => openProfileEditor('email', p.email)}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 transition"
            >
              <span className="text-zinc-500">Email</span>
              <span className="inline-flex items-center gap-1 text-[#111827] font-semibold">
                <span>
                  {userState.settings.privacyMaskDetails
                    ? maskEmailDisplay(p.email)
                    : p.email}
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => openProfileEditor('address', p.address)}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 transition"
            >
              <span className="text-zinc-500">Address</span>
              <span className="inline-flex items-center gap-1 text-zinc-600 text-xs max-w-[55%] truncate">
                <span className="truncate">{p.address}</span>
                <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              notifyStatus(`Linked account: OPay (${maskPhoneDisplay(p.phone)})`)
            }
            className="w-full rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-4 py-3.5 flex items-center justify-between text-sm font-medium text-[#111827] hover:bg-zinc-50 transition"
          >
            <span>My Other Accounts</span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </button>
        </div>

        {editField && editField !== 'pin' && editField !== 'password' && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white border border-zinc-100 p-5 text-[#111827] shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold">
                  Update {fieldLabelMap[editField]}
                </h3>
                <button
                  type="button"
                  aria-label="Close edit modal"
                  onClick={() => {
                    setEditField(null);
                    setEditError(null);
                  }}
                  className="p-1 rounded-full hover:bg-zinc-100 text-zinc-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {editField === 'gender' ? (
                <div className="space-y-2">
                  {GENDER_OPTIONS.map((opt) => {
                    const selected = fieldVal === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => saveProfileEdit(opt)}
                        className={`w-full px-4 py-3 rounded-xl border text-left text-sm font-semibold flex items-center justify-between transition ${
                          selected
                            ? 'bg-[#E7FBF2] border-[#00B875] text-[#008A54]'
                            : 'bg-[#F4F5F7] border-zinc-200 text-[#111827] hover:bg-zinc-100'
                        }`}
                      >
                        <span>{opt}</span>
                        {selected && <Check className="w-4 h-4" />}
                      </button>
                    );
                  })}
                </div>
              ) : editField === 'tier' ? (
                <div className="space-y-2">
                  {TIER_OPTIONS.map((tierOpt) => {
                    const selected = Number(fieldVal) === tierOpt;
                    return (
                      <button
                        key={tierOpt}
                        type="button"
                        onClick={() => saveProfileEdit(tierOpt)}
                        className={`w-full px-4 py-3 rounded-xl border text-left flex items-center justify-between transition ${
                          selected
                            ? 'bg-[#E7FBF2] border-[#00B875] text-[#008A54]'
                            : 'bg-[#F4F5F7] border-zinc-200 text-[#111827] hover:bg-zinc-100'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-bold">Tier {tierOpt}</p>
                          <p className="text-[11px] text-zinc-500 mt-0.5">
                            {tierLimitsSummary[tierOpt]}
                          </p>
                        </div>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveProfileEdit();
                  }}
                >
                  <label
                    htmlFor="profile-edit-input"
                    className="block text-xs font-medium text-zinc-500 mb-1.5"
                  >
                    {fieldLabelMap[editField]}
                  </label>
                  {editField === 'phone' ? (
                    <div className="flex items-center rounded-xl bg-[#F4F5F7] border border-zinc-200 focus-within:border-[#00B875] overflow-hidden">
                      <span className="px-3 text-sm font-bold text-zinc-500 border-r border-zinc-200">
                        +234
                      </span>
                      <input
                        id="profile-edit-input"
                        type="tel"
                        inputMode="numeric"
                        value={fieldVal}
                        onChange={(e) => {
                          setEditError(null);
                          setFieldVal(e.target.value.replace(/[^\d+\s-]/g, ''));
                        }}
                        placeholder="8012345678"
                        className="flex-1 h-11 bg-transparent px-3 text-sm text-[#111827] outline-none tabular-nums"
                      />
                    </div>
                  ) : editField === 'accountNumber' ? (
                    <input
                      id="profile-edit-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      value={fieldVal}
                      onChange={(e) => {
                        setEditError(null);
                        setFieldVal(normalizeAccountNumberInput(e.target.value));
                      }}
                      placeholder="10-digit account number"
                      className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm text-[#111827] outline-none tabular-nums"
                    />
                  ) : editField === 'dob' ? (
                    <input
                      id="profile-edit-input"
                      type="date"
                      max={new Date().toISOString().slice(0, 10)}
                      value={fieldVal}
                      onChange={(e) => {
                        setEditError(null);
                        setFieldVal(e.target.value);
                      }}
                      className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm text-[#111827] outline-none tabular-nums"
                    />
                  ) : (
                    <input
                      id="profile-edit-input"
                      type={editField === 'email' ? 'email' : 'text'}
                      value={fieldVal}
                      onChange={(e) => {
                        setEditError(null);
                        setFieldVal(e.target.value);
                      }}
                      placeholder={`Enter ${fieldLabelMap[editField].toLowerCase()}`}
                      className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm text-[#111827] outline-none"
                    />
                  )}

                  {editError && (
                    <p className="mt-2 text-xs text-rose-600 font-medium">
                      {editError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="mt-4 w-full h-11 rounded-full bg-[#00B875] disabled:opacity-60 text-white font-bold text-sm hover:brightness-95 transition"
                  >
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // NOTIFICATIONS CENTER
  if (route === 'notifications') {
    const filtered = userState.notifications.filter((n) =>
      notifFilter === 'All' ? true : n.category === notifFilter
    );
    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header
          title="Notifications"
          right={
            <button
              type="button"
              onClick={() => onMarkNotificationsRead()}
              className="text-xs font-semibold text-[#00A86B] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Read All</span>
            </button>
          }
        />

        <div className="p-4 space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {(['All', 'Transaction', 'Payment', 'Account', 'Promotional'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setNotifFilter(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                    notifFilter === cat
                      ? 'bg-[#00B875] text-white'
                      : 'bg-white text-zinc-600 border border-zinc-200'
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>

          <div className="space-y-2.5">
            {filtered.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={async () => {
                  await onMarkNotificationsRead(n.id);
                  if (n.transactionId) {
                    const tx = userState.transactions.find(
                      (t) => t.id === n.transactionId
                    );
                    if (tx) onOpenTransaction(tx);
                  }
                }}
                className={`w-full rounded-2xl p-4 text-left transition border shadow-[0_1px_4px_rgba(0,0,0,0.04)] ${
                  n.read
                    ? 'bg-white border-transparent'
                    : 'bg-[#E7FBF2]/70 border-[#00B875]/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#00A86B]">
                    {n.category}
                  </span>
                  <span className="text-[11px] text-zinc-400 tabular-nums">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-[#111827] flex items-center gap-2">
                  <span>{n.title}</span>
                  {!n.read && (
                    <span className="w-2 h-2 rounded-full bg-[#00B875] shrink-0" />
                  )}
                </p>
                <p className="mt-1 text-xs text-zinc-600 leading-relaxed">
                  {n.body}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // SECURITY CENTER OR ACCOUNT LIMITS
  if (route === 'security-center' || route === 'account-limits') {
    const tierLimits = {
      1: {single: '₦50,000', daily: '₦200,000', balance: '₦300,000'},
      2: {single: '₦200,000', daily: '₦1,000,000', balance: '₦5,000,000'},
      3: {single: '₦5,000,000', daily: '₦25,000,000', balance: 'Unlimited'},
    }[userState.profile.tier];

    return (
      <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
        <Header
          title={
            route === 'account-limits' ? 'Account Limits' : 'Security Center'
          }
        />
        <div className="p-4 space-y-4">
          <div className="rounded-2xl bg-[#E7FBF2] border border-[#00B875]/30 p-4 flex items-center gap-3">
            {route === 'account-limits' ? (
              <Gauge className="w-8 h-8 text-[#00A86B] shrink-0" />
            ) : (
              <ShieldCheck className="w-8 h-8 text-[#00A86B] shrink-0" />
            )}
            <div>
              <p className="text-sm font-bold text-[#111827]">
                Account Tier {userState.profile.tier} Active
              </p>
              <p className="text-xs text-zinc-600 mt-0.5">
                Single Transfer: {tierLimits.single} · Daily: {tierLimits.daily}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-[#111827]">
              Security Checklist
            </h2>
            <div className="flex items-center justify-between py-1">
              <span className="text-zinc-600">4-Digit Payment PIN</span>
              <span className="text-[#00A86B] font-bold">Protected</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-zinc-600">6-Digit Login Password</span>
              <span className="text-[#00A86B] font-bold">Enabled</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-zinc-600">
                {biometricPlatform.label} Biometrics
              </span>
              <span
                className={`font-bold ${
                  biometricEnrolled ? 'text-[#00A86B]' : 'text-zinc-500'
                }`}
              >
                {biometricEnrolled ? 'Active' : 'Not Set Up'}
              </span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-zinc-600">Max Wallet Balance</span>
              <span className="text-[#111827] font-bold">{tierLimits.balance}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SETTINGS
  const s = userState.settings;
  const p = userState.profile;
  return (
    <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-10">
      <Header title="Settings" />
      <div className="p-4 space-y-4">
        {statusMsg && (
          <div className="rounded-xl bg-[#E7FBF2] border border-[#00B875]/30 px-3.5 py-2 text-xs text-[#00A86B] font-medium text-center">
            {statusMsg}
          </div>
        )}

        {/* Appearance / Dark Mode */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#E7FBF2] text-[#00A86B] flex items-center justify-center shrink-0">
              {s.darkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#111827]">Dark Mode</p>
              <p className="text-xs text-zinc-500 truncate">
                {s.darkMode ? 'Dark theme active' : 'Switch to dark appearance'}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(s.darkMode)}
            aria-label="Dark Mode"
            onClick={async () => {
              const nextDark = !s.darkMode;
              await onUpdateSettings({...s, darkMode: nextDark});
              notifyStatus(nextDark ? 'Dark mode enabled.' : 'Light mode enabled.');
            }}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${
              s.darkMode ? 'bg-[#00B875]' : 'bg-zinc-200'
            }`}
          >
            <span
              className={`keep-light inline-block h-6 w-6 transform rounded-full bg-white shadow-xs transition-transform ${
                s.darkMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Platform Biometrics Card (Android Fingerprint / iPhone Face ID) */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#E7FBF2] text-[#00A86B] flex items-center justify-center shrink-0">
              <BiometricIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-sm font-bold text-[#111827]">
                  {biometricPlatform.label}
                </p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap shrink-0 ${
                    biometricEnrolled
                      ? 'bg-[#E7FBF2] text-[#00A86B]'
                      : 'bg-zinc-100 text-zinc-500'
                  }`}
                >
                  {biometricEnrolled ? 'Set as Biometrics' : 'Not Set Up'}
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-1 leading-snug">
                {biometricEnrolled
                  ? `${biometricPlatform.label} is active on this device`
                  : biometricsSupported === false
                    ? `${biometricPlatform.label} unavailable in this browser — works on HTTPS mobile devices`
                    : `Detected ${biometricPlatform.label} on this device`}
              </p>
            </div>
          </div>

          {!biometricEnrolled && (
            <button
              type="button"
              onClick={() => {
                setBioSetupError(null);
                setEnableBioPaymentOnSetup(true);
                setShowBiometricSetupModal(true);
              }}
              className="w-full h-10 rounded-full bg-[#00B875] hover:brightness-105 text-xs font-bold text-white flex items-center justify-center gap-2 transition"
            >
              <BiometricIcon className="w-4 h-4" />
              <span>{biometricPlatform.enrollButtonLabel}</span>
            </button>
          )}

          {biometricEnrolled && (
            <div className="pt-2 border-t border-zinc-100 space-y-2.5 text-sm">
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span className="text-[#111827] font-medium">
                  {biometricPlatform.label} Login
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(s.biometricLogin)}
                  onChange={async (e) => {
                    const checked = e.target.checked;
                    await onUpdateSettings({...s, biometricLogin: checked});
                    notifyStatus(
                      checked
                        ? `${biometricPlatform.label} login enabled.`
                        : `${biometricPlatform.label} login paused.`
                    );
                  }}
                  className="accent-[#00B875] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span className="text-[#111827] font-medium">
                  {biometricPlatform.paymentButtonLabel}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(s.biometricPayment)}
                  onChange={async (e) => {
                    const checked = e.target.checked;
                    await onUpdateSettings({...s, biometricPayment: checked});
                    notifyStatus(
                      checked
                        ? `${biometricPlatform.paymentButtonLabel} enabled.`
                        : `${biometricPlatform.paymentButtonLabel} disabled.`
                    );
                  }}
                  className="accent-[#00B875] w-4 h-4"
                />
              </label>

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateUserState({
                      ...userState,
                      profile: {
                        ...p,
                        faceIdEnabled: false,
                        biometricCredentialId: undefined,
                        biometricType: undefined,
                      },
                      settings: {
                        ...s,
                        biometricLogin: false,
                        biometricPayment: false,
                      },
                    });
                    notifyStatus(`${biometricPlatform.label} removed.`);
                  }}
                  className="text-xs font-semibold text-rose-500 hover:underline"
                >
                  Remove {biometricPlatform.label}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Security, Password, PIN & Alerts */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] divide-y divide-zinc-100 text-sm">
          <button
            type="button"
            onClick={() => {
              setEditError(null);
              setEditField('password');
              setFieldVal('');
            }}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 transition"
          >
            <span className="flex items-center gap-3 text-[#111827] font-medium">
              <Lock className="w-4 h-4 text-[#00A86B]" />
              <span>Change 6-Digit Login Password</span>
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </button>

          <button
            type="button"
            onClick={() => {
              setEditError(null);
              setEditField('pin');
              setFieldVal('');
            }}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 transition"
          >
            <span className="flex items-center gap-3 text-[#111827] font-medium">
              <ShieldCheck className="w-4 h-4 text-[#00A86B]" />
              <span>Change 4-Digit Payment PIN</span>
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </button>

          {(
            [
              {key: 'pushTransactionAlerts', label: 'Transaction Notifications'},
              {key: 'pushPromoAlerts', label: 'Promotional Offers & Bonuses'},
              {key: 'smsAlerts', label: 'SMS Alerts'},
              {key: 'privacyMaskDetails', label: 'Mask Sensitive Profile Details'},
            ] as const
          ).map((toggle) => (
            <label
              key={toggle.key}
              className="px-4 py-3.5 flex items-center justify-between cursor-pointer hover:bg-zinc-50 transition"
            >
              <span className="flex items-center gap-3 text-[#111827]">
                <Bell className="w-4 h-4 text-zinc-400" />
                <span>{toggle.label}</span>
              </span>
              <input
                type="checkbox"
                checked={s[toggle.key]}
                onChange={async (e) => {
                  const checked = e.target.checked;
                  await onUpdateSettings({...s, [toggle.key]: checked});
                  notifyStatus('Preferences saved locally.');
                }}
                className="accent-[#00B875] w-4 h-4"
              />
            </label>
          ))}
        </div>

        {/* Biometrics Setup Modal */}
        {showBiometricSetupModal && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white border border-zinc-200 p-5 text-[#111827] shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">
                  {biometricPlatform.enrollButtonLabel}
                </h3>
                <button
                  type="button"
                  aria-label="Close biometrics setup"
                  onClick={() => setShowBiometricSetupModal(false)}
                  className="p-1.5 rounded-full text-zinc-500 hover:bg-zinc-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col items-center text-center py-2">
                <div className="w-16 h-16 rounded-2xl bg-[#E7FBF2] text-[#00B875] flex items-center justify-center">
                  <BiometricIcon className="w-9 h-9" />
                </div>
                <p className="mt-3 text-sm font-bold text-[#111827]">
                  Set {biometricPlatform.label} as Your Biometrics
                </p>
                <p className="mt-1.5 text-xs text-zinc-500 leading-relaxed">
                  {biometricPlatform.setupDescription}
                </p>
              </div>

              <label className="flex items-center justify-between rounded-2xl bg-[#F4F5F7] px-3.5 py-3 text-xs cursor-pointer">
                <span className="font-semibold text-[#111827]">
                  {biometricPlatform.paymentButtonLabel}
                </span>
                <input
                  type="checkbox"
                  checked={enableBioPaymentOnSetup}
                  onChange={(e) => setEnableBioPaymentOnSetup(e.target.checked)}
                  className="accent-[#00B875] w-4 h-4"
                />
              </label>

              {bioSetupError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 leading-relaxed">
                  {bioSetupError}
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowBiometricSetupModal(false)}
                  className="flex-1 h-11 rounded-full bg-[#F4F5F7] text-xs font-bold text-[#111827]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={bioSetupBusy}
                  onClick={async () => {
                    setBioSetupError(null);
                    setBioSetupBusy(true);
                    const res = await enrollDeviceBiometrics(userState);
                    setBioSetupBusy(false);
                    if (!res.ok || !res.credentialId) {
                      setBioSetupError(
                        res.error ??
                          `Could not set ${biometricPlatform.label} on this device.`
                      );
                      return;
                    }
                    await onUpdateUserState({
                      ...userState,
                      profile: {
                        ...p,
                        faceIdEnabled: true,
                        biometricCredentialId: res.credentialId,
                        biometricType: res.kind ?? biometricPlatform.kind,
                      },
                      settings: {
                        ...s,
                        biometricLogin: true,
                        biometricPayment: enableBioPaymentOnSetup,
                      },
                    });
                    setShowBiometricSetupModal(false);
                    notifyStatus(
                      `${biometricPlatform.label} set as your biometrics.`
                    );
                  }}
                  className="flex-1 h-11 rounded-full bg-[#00B875] disabled:opacity-60 text-xs font-bold text-white"
                >
                  {bioSetupBusy
                    ? 'Verifying...'
                    : `Set ${biometricPlatform.label}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PWA Installation & App Info */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Info className="w-4 h-4 text-[#00A86B]" />
              <div>
                <p className="text-sm font-bold text-[#111827]">OPay Mobile App</p>
                <p className="text-[11px] text-zinc-500">
                  Offline-ready · Secure local storage
                </p>
              </div>
            </div>
            <PWAInstallButton />
          </div>

          <button
            type="button"
            onClick={async () => {
              if (apkInfo.available && apkInfo.downloadUrl) {
                const link = document.createElement('a');
                link.href = apkInfo.downloadUrl;
                link.download = 'OPay.apk';
                link.click();
                notifyStatus('Downloading OPay.apk...');
                return;
              }
              if (isInstallable) {
                const ok = await installPwa();
                if (ok) {
                  notifyStatus('App installed to your device.');
                  return;
                }
              }
              setShowApkModal(true);
            }}
            className="w-full h-11 rounded-xl bg-[#E7FBF2] hover:bg-[#D5F5E7] text-xs font-bold text-[#008A54] flex items-center justify-between px-3.5 transition"
          >
            <span className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#00B875]" />
              <span>
                {apkInfo.available
                  ? 'Download & Install Android APK'
                  : 'Install Android App (APK / WebAPK)'}
              </span>
            </span>
            <Download className="w-4 h-4 text-[#00B875]" />
          </button>

          <button
            type="button"
            onClick={async () => {
              await onResetDemoData();
              notifyStatus('Balances & transactions restored to default.');
            }}
            className="w-full h-11 rounded-xl bg-[#F4F5F7] hover:bg-zinc-200/70 text-xs font-semibold text-[#111827] flex items-center justify-center gap-2 transition"
          >
            <RotateCcw className="w-4 h-4 text-[#00A86B]" />
            <span>Reset Default Data</span>
          </button>
        </div>

        {showApkModal && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white border border-zinc-200 p-5 text-[#111827] shadow-2xl space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[#00B875]" />
                  <h3 className="text-base font-bold">Install Android App</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close Android APK guide"
                  onClick={() => setShowApkModal(false)}
                  className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl bg-[#E7FBF2] border border-[#00B875]/25 p-3.5 text-xs text-[#008A54] leading-relaxed">
                {isInstalled
                  ? 'OPay is already installed as a standalone app on this device.'
                  : 'On Android Chrome, tap the browser menu (⋮) → "Install app" to install OPay as a signed WebAPK directly onto your home screen and app drawer.'}
              </div>

              <div className="rounded-2xl bg-[#F4F5F7] p-3.5 space-y-1.5 text-xs text-zinc-600">
                <p className="font-bold text-[#111827]">
                  Want a downloadable .apk file?
                </p>
                <p className="leading-relaxed">
                  Package your deployed app URL using PWABuilder or Capacitor to generate a signed Android APK, then place it at{' '}
                  <code className="font-mono text-[#111827]">public/opay.apk</code>{' '}
                  (or set <code className="font-mono text-[#111827]">ANDROID_APK_URL</code>) so this button downloads it directly.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard
                      ?.writeText(window.location.origin)
                      ?.catch(() => {});
                    notifyStatus('App URL copied.');
                    setShowApkModal(false);
                  }}
                  className="flex-1 h-11 rounded-full bg-[#F4F5F7] text-xs font-bold text-[#111827] flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy App URL</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowApkModal(false)}
                  className="flex-1 h-11 rounded-full bg-[#00B875] text-xs font-bold text-white"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onSignOut}
          className="w-full h-12 rounded-2xl bg-white hover:bg-rose-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] text-rose-500 font-bold text-sm transition"
        >
          Sign Out
        </button>
      </div>

      {(editField === 'pin' || editField === 'password') && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border border-zinc-100 p-5 text-[#111827] shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold">
                {editField === 'pin'
                  ? 'New 4-Digit Payment PIN'
                  : 'New 6-Digit Login Password'}
              </h3>
              <button
                type="button"
                aria-label="Close security edit modal"
                onClick={() => {
                  setEditField(null);
                  setEditError(null);
                }}
                className="p-1 rounded-full hover:bg-zinc-100 text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={editField === 'pin' ? 4 : 6}
              value={fieldVal}
              onChange={(e) => {
                setEditError(null);
                setFieldVal(e.target.value.replace(/\D/g, ''));
              }}
              placeholder={editField === 'pin' ? 'Enter 4 digits' : 'Enter 6 digits'}
              className="w-full h-11 rounded-xl bg-[#F4F5F7] border border-zinc-200 focus:border-[#00B875] px-3.5 text-sm text-[#111827] outline-none tabular-nums"
            />
            {editError && (
              <p className="mt-2 text-xs text-rose-600 font-medium">
                {editError}
              </p>
            )}
            <button
              type="button"
              onClick={async () => {
                const reqLen = editField === 'pin' ? 4 : 6;
                if (fieldVal.length !== reqLen) {
                  setEditError(`Must be exactly ${reqLen} digits.`);
                  return;
                }
                if (editField === 'pin') {
                  await onUpdateProfile({...p, pin4: fieldVal});
                } else {
                  await onUpdateProfile({...p, password6: fieldVal});
                }
                setEditField(null);
                setEditError(null);
                notifyStatus(
                  `${editField === 'pin' ? 'Payment PIN' : 'Login Password'} updated.`
                );
              }}
              className="mt-4 w-full h-11 rounded-full bg-[#00B875] text-white font-bold text-sm hover:brightness-95 transition"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
