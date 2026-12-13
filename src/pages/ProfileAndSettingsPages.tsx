import React, {useState} from 'react';
import {
  ArrowLeft,
  Bell,
  Camera,
  CheckCheck,
  ChevronRight,
  Copy,
  Gauge,
  Info,
  Lock,
  RotateCcw,
  ShieldCheck,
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
import {PWAInstallButton} from '../components/PWAInstallBanner';

interface ProfileAndSettingsProps {
  route: SubRoute;
  userState: PersistedUserState;
  onBack: () => void;
  onUpdateProfile: (next: UserProfile) => Promise<void>;
  onUpdateSettings: (next: AppSettings) => Promise<void>;
  onMarkNotificationsRead: (id?: string) => Promise<void>;
  onOpenTransaction: (tx: TransactionRecord) => void;
  onResetDemoData: () => Promise<void>;
  onSignOut: () => void;
}

export const ProfileAndSettingsPages: React.FC<ProfileAndSettingsProps> = ({
  route,
  userState,
  onBack,
  onUpdateProfile,
  onUpdateSettings,
  onMarkNotificationsRead,
  onOpenTransaction,
  onResetDemoData,
  onSignOut,
}) => {
  const [editField, setEditField] = useState<
    null | 'nickname' | 'email' | 'address' | 'pin' | 'password'
  >(null);
  const [fieldVal, setFieldVal] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [notifFilter, setNotifFilter] = useState<
    'All' | AppNotification['category']
  >('All');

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
    <header className="px-4 py-3 flex items-center justify-between border-b border-white/5 bg-[#141516] sticky top-0 z-20">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="p-2 -ml-2 rounded-full hover:bg-white/10"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
      <h1 className="text-base font-bold text-white">{title}</h1>
      <div className="min-w-[32px] flex justify-end">{right}</div>
    </header>
  );

  // MY PROFILE (IMG_2331, IMG_2332)
  if (route === 'profile') {
    const p = userState.profile;
    return (
      <div className="min-h-full bg-[#141516] text-white pb-8">
        <Header title="My Profile" />
        <div className="p-4 space-y-4">
          {statusMsg && (
            <div className="rounded-xl bg-[#153528] border border-[#00D67D]/40 px-3.5 py-2 text-xs text-[#00D67D] text-center">
              {statusMsg}
            </div>
          )}

          {/* Avatar & Account Number Card */}
          <div className="rounded-2xl bg-[#222325] p-5 space-y-4">
            <div className="flex flex-col items-center">
              <label className="relative cursor-pointer group">
                <div className="w-18 h-18 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-xl font-extrabold text-white overflow-hidden border-2 border-white/20">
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
                <span className="absolute bottom-0 inset-x-0 bg-black/55 py-0.5 flex justify-center rounded-b-full">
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
              <p className="mt-2.5 text-base font-bold">{p.nickname}</p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/5 text-sm">
              <span className="text-zinc-300">OPay Account Number</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(p.accountNumber);
                  notifyStatus('Account number copied.');
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-zinc-200 tabular-nums"
              >
                <span>{p.accountNumber}</span>
                <Copy className="w-3.5 h-3.5 text-zinc-400" />
              </button>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-300">Account Tier</span>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#2E3033] px-2.5 py-0.5 text-xs font-bold text-zinc-200">
                  Tier {p.tier}
                </span>
                {p.tier < 3 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdateProfile({
                        ...p,
                        tier: (p.tier + 1) as 1 | 2 | 3,
                      });
                      notifyStatus(`Simulated KYC upgraded to Tier ${p.tier + 1}!`);
                    }}
                    className="rounded-full bg-white text-rose-500 text-xs font-bold px-2.5 py-0.5"
                  >
                    Upgrade &gt;
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Personal Info Rows */}
          <div className="rounded-2xl bg-[#222325] divide-y divide-white/5 text-sm">
            <div className="px-4 py-3.5 flex items-start justify-between gap-4">
              <span className="text-zinc-300 shrink-0">Full Name</span>
              <span className="font-semibold text-right text-white">
                {p.fullName}
              </span>
            </div>

            <div className="px-4 py-3.5 flex items-center justify-between gap-4">
              <span className="text-zinc-300">Mobile Number</span>
              <span className="font-semibold text-zinc-200 tabular-nums">
                +234{p.phone}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditField('nickname');
                setFieldVal(p.nickname);
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5"
            >
              <span className="text-zinc-300">Nickname</span>
              <span className="inline-flex items-center gap-1 text-zinc-200 font-semibold">
                <span>{p.nickname}</span>
                <ChevronRight className="w-4 h-4 text-zinc-500" />
              </span>
            </button>

            <div className="px-4 py-3.5 flex items-center justify-between">
              <span className="text-zinc-300">Gender</span>
              <span className="font-semibold text-zinc-200">{p.gender}</span>
            </div>

            <div className="px-4 py-3.5 flex items-center justify-between">
              <span className="text-zinc-300">Date of birth</span>
              <span className="font-semibold text-zinc-200 tabular-nums">
                **-**-{p.dob.slice(-2)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditField('email');
                setFieldVal(p.email);
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5"
            >
              <span className="text-zinc-300">Email</span>
              <span className="inline-flex items-center gap-1 text-zinc-200 font-semibold">
                <span>
                  {userState.settings.privacyMaskDetails
                    ? maskEmailDisplay(p.email)
                    : maskEmailDisplay(p.email)}
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-500" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditField('address');
                setFieldVal(p.address);
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5"
            >
              <span className="text-zinc-300">Address</span>
              <span className="inline-flex items-center gap-1 text-zinc-400 text-xs max-w-[55%] truncate">
                <span className="truncate">{p.address}</span>
                <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              notifyStatus(`Linked demo account: OPay (${maskPhoneDisplay(p.phone)})`)
            }
            className="w-full rounded-2xl bg-[#222325] px-4 py-3.5 flex items-center justify-between text-sm font-medium"
          >
            <span>My Other Accounts</span>
            <ChevronRight className="w-4 h-4 text-zinc-500" />
          </button>
        </div>

        {editField && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-[#222325] border border-white/10 p-5 text-white">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold capitalize">
                  Update {editField}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditField(null)}
                  className="p-1 rounded-full hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                value={fieldVal}
                onChange={(e) => setFieldVal(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#2B2D30] px-3.5 text-sm text-white outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!fieldVal.trim()) return;
                  await onUpdateProfile({...p, [editField]: fieldVal.trim()});
                  setEditField(null);
                  notifyStatus(`Updated ${editField} in local profile.`);
                }}
                className="mt-4 w-full h-11 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
              >
                Save Changes
              </button>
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
      <div className="min-h-full bg-[#141516] text-white pb-8">
        <Header
          title="Notifications"
          right={
            <button
              type="button"
              onClick={() => onMarkNotificationsRead()}
              className="text-xs font-semibold text-[#00D67D] inline-flex items-center gap-1 whitespace-nowrap"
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
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    notifFilter === cat
                      ? 'bg-[#00D67D] text-[#0B1711]'
                      : 'bg-[#222325] text-zinc-300'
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
                className={`w-full rounded-2xl p-4 text-left transition border ${
                  n.read
                    ? 'bg-[#222325] border-transparent'
                    : 'bg-[#182922] border-[#00D67D]/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#00D67D]">
                    {n.category}
                  </span>
                  <span className="text-[11px] text-zinc-400 tabular-nums">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-white flex items-center gap-2">
                  <span>{n.title}</span>
                  {!n.read && (
                    <span className="w-2 h-2 rounded-full bg-[#00D67D] shrink-0" />
                  )}
                </p>
                <p className="mt-1 text-xs text-zinc-300 leading-relaxed">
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
      <div className="min-h-full bg-[#141516] text-white pb-8">
        <Header
          title={
            route === 'account-limits' ? 'Account Limits' : 'Security Center'
          }
        />
        <div className="p-4 space-y-4">
          <div className="rounded-2xl bg-[#153528] border border-[#00D67D]/30 p-4 flex items-center gap-3">
            {route === 'account-limits' ? (
              <Gauge className="w-8 h-8 text-[#00D67D] shrink-0" />
            ) : (
              <ShieldCheck className="w-8 h-8 text-[#00D67D] shrink-0" />
            )}
            <div>
              <p className="text-sm font-bold text-white">
                Account Tier {userState.profile.tier} Active
              </p>
              <p className="text-xs text-zinc-200 mt-0.5">
                Single Transfer: {tierLimits.single} · Daily: {tierLimits.daily}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#222325] p-4 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">
              Educational Security Checklist
            </h2>
            <div className="flex items-center justify-between py-1">
              <span className="text-zinc-300">4-Digit Payment PIN</span>
              <span className="text-[#00D67D] font-bold">Protected</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-zinc-300">6-Digit Login Password</span>
              <span className="text-[#00D67D] font-bold">Enabled</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-zinc-300">Max Wallet Balance</span>
              <span className="text-white font-bold">{tierLimits.balance}</span>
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
    <div className="min-h-full bg-[#141516] text-white pb-10">
      <Header title="Settings" />
      <div className="p-4 space-y-4">
        {statusMsg && (
          <div className="rounded-xl bg-[#153528] border border-[#00D67D]/40 px-3.5 py-2 text-xs text-[#00D67D] text-center">
            {statusMsg}
          </div>
        )}

        {/* Security & PIN */}
        <div className="rounded-2xl bg-[#222325] divide-y divide-white/5 text-sm">
          <button
            type="button"
            onClick={() => {
              setEditField('password');
              setFieldVal('');
            }}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5"
          >
            <span className="flex items-center gap-3">
              <Lock className="w-4 h-4 text-[#00D67D]" />
              <span>Change 6-Digit Login Password</span>
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-500" />
          </button>

          <button
            type="button"
            onClick={() => {
              setEditField('pin');
              setFieldVal('');
            }}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5"
          >
            <span className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 text-[#00D67D]" />
              <span>Change 4-Digit Payment PIN</span>
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-500" />
          </button>

          {(
            [
              {key: 'biometricLogin', label: 'Face ID / Biometric Login'},
              {key: 'biometricPayment', label: 'Biometric Payment Confirmation'},
              {key: 'pushTransactionAlerts', label: 'Transaction Notifications'},
              {key: 'pushPromoAlerts', label: 'Promotional Offers & Bonuses'},
              {key: 'smsAlerts', label: 'Simulated SMS Alerts'},
              {key: 'privacyMaskDetails', label: 'Mask Sensitive Profile Details'},
            ] as const
          ).map((toggle) => (
            <label
              key={toggle.key}
              className="px-4 py-3.5 flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-3 text-zinc-100">
                <Bell className="w-4 h-4 text-zinc-400" />
                <span>{toggle.label}</span>
              </span>
              <input
                type="checkbox"
                checked={s[toggle.key]}
                onChange={async (e) => {
                  await onUpdateSettings({...s, [toggle.key]: e.target.checked});
                  notifyStatus('Preferences saved locally.');
                }}
                className="accent-[#00D67D] w-4 h-4"
              />
            </label>
          ))}
        </div>

        {/* PWA Installation & App Info */}
        <div className="rounded-2xl bg-[#222325] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Info className="w-4 h-4 text-[#00D67D]" />
              <div>
                <p className="text-sm font-bold">OPay Educational PWA</p>
                <p className="text-[11px] text-zinc-400">
                  Offline-ready · IndexedDB local storage
                </p>
              </div>
            </div>
            <PWAInstallButton />
          </div>

          <button
            type="button"
            onClick={async () => {
              await onResetDemoData();
              notifyStatus('Demo balances & transactions restored to default.');
            }}
            className="w-full h-11 rounded-xl bg-[#2B2D30] hover:bg-[#34373B] text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4 text-[#00D67D]" />
            <span>Reset Simulated Demo Data</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full h-12 rounded-2xl bg-[#222325] hover:bg-[#2A2C2F] text-rose-500 font-bold text-sm"
        >
          Sign Out
        </button>
      </div>

      {editField && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#222325] border border-white/10 p-5 text-white">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold">
                {editField === 'pin'
                  ? 'New 4-Digit Payment PIN'
                  : 'New 6-Digit Login Password'}
              </h3>
              <button
                type="button"
                onClick={() => setEditField(null)}
                className="p-1 rounded-full hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={editField === 'pin' ? 4 : 6}
              value={fieldVal}
              onChange={(e) => setFieldVal(e.target.value.replace(/\D/g, ''))}
              placeholder={editField === 'pin' ? 'Enter 4 digits' : 'Enter 6 digits'}
              className="w-full h-11 rounded-xl bg-[#2B2D30] px-3.5 text-sm text-white outline-none tabular-nums"
            />
            <button
              type="button"
              onClick={async () => {
                const reqLen = editField === 'pin' ? 4 : 6;
                if (fieldVal.length !== reqLen) {
                  notifyStatus(`Must be exactly ${reqLen} digits.`);
                  return;
                }
                if (editField === 'pin') {
                  await onUpdateProfile({...p, pin4: fieldVal});
                } else {
                  await onUpdateProfile({...p, password6: fieldVal});
                }
                setEditField(null);
                notifyStatus(
                  `${editField === 'pin' ? 'Payment PIN' : 'Login Password'} updated.`
                );
              }}
              className="mt-4 w-full h-11 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
