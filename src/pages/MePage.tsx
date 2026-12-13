import React, {useState} from 'react';
import {
  Bot,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  Gift,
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
      'In simulated inter-bank transfers, inspect Transaction Details > Session ID and verify the recipient bank status. No real clearing network is connected.',
    'Erroneous Transfer':
      'Always verify the recipient name returned by account enquiry before entering your 4-digit Payment PIN.',
    'Internet Fraud':
      'Never share your 6-digit login password, 4-digit Payment PIN, or OTP with anyone. Use Security Center to review controls.',
    'Account Theft':
      'Lock your virtual card immediately in Cards > Card Settings and update your Payment PIN in Settings.',
  };

  return (
    <div className="px-3.5 pt-3 pb-8 space-y-3.5">
      {/* Top Icons */}
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => onNavigateSub('security-center')}
          aria-label="Customer support"
          className="p-2 rounded-full hover:bg-white/10 text-zinc-200"
        >
          <Headphones className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => onNavigateSub('settings')}
          aria-label="Open Settings"
          className="relative p-2 rounded-full hover:bg-white/10 text-zinc-200"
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
        <div className="w-13 h-13 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 border border-white/20 flex items-center justify-center text-base font-extrabold text-white overflow-hidden shrink-0">
          {userState.profile.avatarUrl ? (
            <img
              src={userState.profile.avatarUrl}
              alt={userState.profile.nickname}
              className="w-full h-full object-cover"
            />
          ) : (
            userState.profile.nickname.slice(0, 2).toUpperCase()
          )}
        </div>
        <div>
          <div className="flex items-center gap-1 text-base font-bold text-white">
            <span>{userState.profile.nickname}</span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
          <span className="mt-1 inline-block rounded-full bg-[#153528] text-[#00D67D] text-[11px] font-bold px-2.5 py-0.5">
            Tier {userState.profile.tier}
          </span>
        </div>
      </button>

      {/* Total Balance Card */}
      <div className="rounded-2xl bg-[#222325] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-zinc-200">
            <span>Total Balance</span>
            <button
              type="button"
              onClick={onToggleHideBalance}
              aria-label={hide ? 'Show total balance' : 'Hide total balance'}
              className="p-1 text-zinc-400 hover:text-white"
            >
              {hide ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <button
            type="button"
            onClick={() => onNavigateSub('transactions')}
            className="text-base font-extrabold text-white inline-flex items-center gap-1 tabular-nums"
          >
            <span>{hide ? '****' : formatNaira(totalWealth)}</span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </button>
        </div>

        <div className="border-t border-dashed border-white/10 pt-2.5 flex items-center justify-between text-xs">
          <span className="text-zinc-400">
            Earned Today{' '}
            <strong className="text-[#00D67D] tabular-nums">
              {hide ? '****' : `+${formatNaira(userState.balances.earnedToday)}`}
            </strong>
          </span>
          <ChevronRight className="w-4 h-4 text-zinc-500" />
        </div>
      </div>

      {/* 3 Shortcut Tiles */}
      <div className="rounded-2xl bg-[#222325] p-3.5 grid grid-cols-3 gap-2">
        {[
          {
            label: 'Transactions',
            icon: <FileText className="w-5 h-5 text-[#00D67D]" />,
            route: 'transactions' as SubRoute,
          },
          {
            label: 'Account Limits',
            icon: <Gauge className="w-5 h-5 text-[#00D67D]" />,
            route: 'account-limits' as SubRoute,
          },
          {
            label: 'Security Center',
            icon: <ShieldCheck className="w-5 h-5 text-[#00D67D]" />,
            route: 'security-center' as SubRoute,
          },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigateSub(item.route)}
            className="flex flex-col items-center gap-1.5 py-1"
          >
            <span className="w-11 h-11 rounded-2xl bg-[#162922] flex items-center justify-center">
              {item.icon}
            </span>
            <span className="text-xs font-medium text-zinc-200 whitespace-nowrap">
              {item.label}
            </span>
          </button>
        ))}
      </div>

      {/* Services Menu */}
      <div className="rounded-2xl bg-[#222325] divide-y divide-white/5">
        {[
          {
            label: 'My Loan',
            icon: <Landmark className="w-4 h-4 text-zinc-300" />,
            badge: 'Hot',
            route: 'loans' as SubRoute,
          },
          {
            label: 'Bank Card/Account',
            icon: <CreditCard className="w-4 h-4 text-zinc-300" />,
            route: 'add-money' as SubRoute,
          },
          {
            label: 'My BizPayment',
            icon: <Store className="w-4 h-4 text-zinc-300" />,
            route: 'all-services' as SubRoute,
          },
          {
            label: 'OJunior',
            icon: <Users className="w-4 h-4 text-zinc-300" />,
            route: 'all-services' as SubRoute,
          },
          {
            label: 'OPay USSD',
            icon: <Smartphone className="w-4 h-4 text-zinc-300" />,
            route: 'all-services' as SubRoute,
          },
        ].map((row) => (
          <button
            key={row.label}
            type="button"
            onClick={() => onNavigateSub(row.route)}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 transition"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-zinc-100">
              {row.icon}
              <span>{row.label}</span>
            </span>
            <span className="flex items-center gap-2">
              {row.badge && (
                <span className="rounded-full bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5">
                  {row.badge}
                </span>
              )}
              <ChevronRight className="w-4 h-4 text-zinc-500" />
            </span>
          </button>
        ))}
      </div>

      {/* OPay Smart Assistant Self-Service Support Card (IMG_2343) */}
      <div className="rounded-2xl bg-gradient-to-br from-[#123026] to-[#1D2022] border border-[#00D67D]/20 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-[#00D67D]/20 text-[#00D67D] flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </span>
            <span className="text-sm font-bold text-white">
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
              className="rounded-full bg-white/10 hover:bg-white/15 px-3 py-1.5 text-xs text-zinc-200 transition"
            >
              {topic}
            </button>
          ))}
        </div>
      </div>

      {/* Invitation */}
      <button
        type="button"
        onClick={() => onNavigateSub('all-services')}
        className="w-full rounded-2xl bg-[#222325] hover:bg-[#292B2E] px-4 py-3.5 flex items-center justify-between transition"
      >
        <span className="flex items-center gap-3 text-sm font-medium text-zinc-100">
          <Gift className="w-4 h-4 text-zinc-300" />
          <span>Invitation</span>
        </span>
        <span className="flex items-center gap-1.5 text-xs text-zinc-400">
          <span>
            Earn up to <strong className="text-[#00D67D]">₦6,300 Bonus</strong>
          </span>
          <ChevronRight className="w-4 h-4 text-zinc-500" />
        </span>
      </button>

      {/* Profile Info & Settings */}
      <div className="rounded-2xl bg-[#222325] divide-y divide-white/5">
        <button
          type="button"
          onClick={() => onNavigateSub('profile')}
          className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 transition"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-zinc-100">
            <User className="w-4 h-4 text-zinc-300" />
            <span>Profile Info</span>
          </span>
          <span className="flex items-center gap-1.5 text-xs text-zinc-400">
            <span>Name/NIN/BVN</span>
            <ChevronRight className="w-4 h-4 text-zinc-500" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSub('settings')}
          className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 transition"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-zinc-100">
            <Settings className="w-4 h-4 text-zinc-300" />
            <span>Settings</span>
          </span>
          <span className="flex items-center gap-1.5 text-xs text-zinc-400">
            <span>Password/Biometrics</span>
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <ChevronRight className="w-4 h-4 text-zinc-500" />
          </span>
        </button>
      </div>

      {/* Sign Out */}
      <button
        type="button"
        onClick={onSignOut}
        className="w-full h-12 rounded-2xl bg-[#222325] hover:bg-[#2A2C2F] text-rose-500 font-bold text-sm transition"
      >
        Sign Out
      </button>

      {assistantTopic && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#222325] border border-white/10 p-5 text-white">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold">{assistantTopic}</h3>
              <button
                type="button"
                onClick={() => setAssistantTopic(null)}
                className="p-1 rounded-full hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {assistantGuidance[assistantTopic]}
            </p>
            <button
              type="button"
              onClick={() => setAssistantTopic(null)}
              className="mt-4 w-full h-10 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-xs"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
