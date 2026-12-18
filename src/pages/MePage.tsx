import React, {useState} from 'react';
import {
  Bot,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  Headphones,
  Landmark,
  Settings,
  ShieldCheck,
  Smartphone,
  Store,
  User,
  Users,
  X,
} from 'lucide-react';
import {PersistedUserState, SubRoute} from '../types/opay';
import {formatNaira} from '../utils/format';
import {getTotalWealthBalance} from '../services/simulationEngine';
import {OPayMark} from '../components/OPayLogo';

interface MePageProps {
  userState: PersistedUserState;
  onToggleHideBalance: () => void;
  onNavigateSub: (route: SubRoute) => void;
  onSignOut: () => void;
}

export const MePage: React.FC<MePageProps> = ({
  userState,
  onToggleHideBalance,
  onNavigateSub,
  onSignOut,
}) => {
  const [assistantTopic, setAssistantTopic] = useState<string | null>(null);
  const totalWealth = getTotalWealthBalance(userState);
  const hide = userState.settings.hideBalance;

  const assistantGuidance: Record<string, string> = {
    'Successful but not credited':
      'In inter-bank transfers, inspect Transaction Details > Session ID and verify the recipient bank status.',
    'Erroneous Transfer':
      'Always verify the recipient name returned by account enquiry before entering your 4-digit Payment PIN.',
    'Internet Fraud':
      'Never share your 6-digit login password, 4-digit Payment PIN, or OTP with anyone. Use Security Center to review controls.',
    'Account Theft':
      'Lock your virtual card immediately in Cards > Card Settings and update your Payment PIN in Settings.',
  };

  return (
    <div className="shrink-0 pb-24 bg-[#F4F5F7] text-[#111827] min-h-full">
      {/* Top Mint Fade Header */}
      <div className="px-3.5 pt-3 pb-3 space-y-3 mint-fade-header">
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => onNavigateSub('security-center')}
            aria-label="Customer support"
            className="p-2 rounded-full hover:bg-black/5 text-[#111827]"
          >
            <Headphones className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigateSub('settings')}
            aria-label="Open Settings"
            className="relative p-2 rounded-full hover:bg-black/5 text-[#111827]"
          >
            <Settings className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
          </button>
        </div>

        {/* Profile Header */}
        <button
          type="button"
          onClick={() => onNavigateSub('profile')}
          className="w-full flex items-center gap-3 text-left"
        >
          <div className="w-13 h-13 rounded-full bg-white border border-emerald-200 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
            {userState.profile.avatarUrl ? (
              <img
                src={userState.profile.avatarUrl}
                alt={userState.profile.nickname}
                className="w-full h-full object-cover"
              />
            ) : (
              <OPayMark size={30} />
            )}
          </div>
          <div>
            <div className="flex items-center gap-1 text-base font-extrabold text-[#111827]">
              <span>{userState.profile.nickname}</span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </div>
            <span className="mt-1 inline-block rounded-full bg-[#D8F3E5] text-[#008A54] text-[11px] font-bold px-2.5 py-0.5">
              Tier {userState.profile.tier}
            </span>
          </div>
        </button>

        {/* Total Balance Card */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
            <span>Total Balance</span>
            <button
              type="button"
              onClick={onToggleHideBalance}
              aria-label={hide ? 'Show total balance' : 'Hide total balance'}
              className="p-1 text-zinc-400 hover:text-[#111827]"
            >
              {hide ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <button
            type="button"
            onClick={() => onNavigateSub('transactions')}
            className="text-base font-extrabold text-[#111827] inline-flex items-center gap-1 tabular-nums"
          >
            <span>{hide ? '****' : formatNaira(totalWealth)}</span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </button>
        </div>
      </div>

      <div className="px-3.5 space-y-3">
        {/* 3 Shortcut Tiles */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 grid grid-cols-3 gap-2">
          {[
            {
              label: 'Transactions',
              icon: <FileText className="w-5 h-5 text-[#00B875]" />,
              route: 'transactions' as SubRoute,
            },
            {
              label: 'Account Limits',
              icon: <Gauge className="w-5 h-5 text-[#00B875]" />,
              route: 'account-limits' as SubRoute,
            },
            {
              label: 'Security Center',
              icon: <ShieldCheck className="w-5 h-5 text-[#00B875]" />,
              route: 'security-center' as SubRoute,
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigateSub(item.route)}
              className="flex flex-col items-center gap-1.5 py-1"
            >
              <span className="w-11 h-11 rounded-full bg-[#E7FBF2] flex items-center justify-center">
                {item.icon}
              </span>
              <span className="text-xs font-medium text-[#111827] whitespace-nowrap">
                {item.label}
              </span>
            </button>
          ))}
        </div>

        {/* Services Menu */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] divide-y divide-zinc-100">
          {[
            {
              label: 'My Loan',
              icon: <Landmark className="w-4 h-4 text-[#00B875]" />,
              sub: 'Loans & BNPL',
              route: 'loans' as SubRoute,
            },
            {
              label: 'Bank Card/Account',
              icon: <CreditCard className="w-4 h-4 text-[#00B875]" />,
              route: 'add-money' as SubRoute,
            },
            {
              label: 'My BizPayment',
              icon: <Store className="w-4 h-4 text-[#00B875]" />,
              route: 'all-services' as SubRoute,
            },
            {
              label: 'OJunior',
              icon: <Users className="w-4 h-4 text-[#00B875]" />,
              route: 'all-services' as SubRoute,
            },
            {
              label: 'OPay USSD',
              icon: <Smartphone className="w-4 h-4 text-[#00B875]" />,
              route: 'all-services' as SubRoute,
            },
          ].map((row) => (
            <button
              key={row.label}
              type="button"
              onClick={() => onNavigateSub(row.route)}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 transition"
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-[#111827]">
                <span className="w-7 h-7 rounded-lg bg-[#E7FBF2] flex items-center justify-center">
                  {row.icon}
                </span>
                <span>{row.label}</span>
              </span>
              <span className="flex items-center gap-1.5">
                {row.sub && (
                  <span className="text-xs text-zinc-400 font-medium">
                    {row.sub}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </span>
            </button>
          ))}
        </div>

        {/* OPay Smart Assistant Self-Service Support Card */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-[#E7FBF2] text-[#00B875] flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </span>
              <span className="text-sm font-extrabold text-[#111827]">
                OPay Smart Assistant
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.keys(assistantGuidance).map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setAssistantTopic(topic)}
                className="rounded-full bg-[#F4F5F7] hover:bg-[#E7FBF2] px-3 py-1.5 text-xs font-medium text-zinc-700 transition"
              >
                {topic}
              </button>
            ))}
          </div>
        </div>

        {/* Profile Info & Settings */}
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] divide-y divide-zinc-100">
          <button
            type="button"
            onClick={() => onNavigateSub('profile')}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 transition"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#111827]">
              <span className="w-7 h-7 rounded-lg bg-[#E7FBF2] flex items-center justify-center">
                <User className="w-4 h-4 text-[#00B875]" />
              </span>
              <span>Profile Info</span>
            </span>
            <span className="flex items-center gap-1.5 text-xs text-zinc-500">
              <span>Name/NIN/BVN</span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSub('settings')}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 transition"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-[#111827]">
              <span className="w-7 h-7 rounded-lg bg-[#E7FBF2] flex items-center justify-center">
                <Settings className="w-4 h-4 text-[#00B875]" />
              </span>
              <span>Settings</span>
            </span>
            <span className="flex items-center gap-1.5 text-xs text-zinc-500">
              <span>Password/Biometrics</span>
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </span>
          </button>
        </div>

        {/* Sign Out */}
        <button
          type="button"
          onClick={onSignOut}
          className="w-full h-12 rounded-2xl bg-white hover:bg-rose-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] text-rose-500 font-bold text-sm transition"
        >
          Sign Out
        </button>
      </div>

      {assistantTopic && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border border-zinc-200 p-5 text-[#111827] shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold">{assistantTopic}</h3>
              <button
                type="button"
                onClick={() => setAssistantTopic(null)}
                className="p-1 rounded-full hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              {assistantGuidance[assistantTopic]}
            </p>
            <button
              type="button"
              onClick={() => setAssistantTopic(null)}
              className="mt-4 w-full h-10 rounded-full bg-[#00B875] text-white font-bold text-xs"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
