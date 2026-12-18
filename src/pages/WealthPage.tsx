import React, {useState} from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  PiggyBank,
  Settings,
  ShieldCheck,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {PersistedUserState, SubRoute} from '../types/opay';
import {formatNaira} from '../utils/format';
import {
  getDailyEarnedAmount,
  getTotalWealthBalance,
} from '../services/simulationEngine';

interface WealthPageProps {
  userState: PersistedUserState;
  onToggleHideBalance: () => void;
  onOpenSavingsBucket: (
    bucket: 'targets' | 'safeBox' | 'fixed' | 'spendAndSave'
  ) => void;
  onNavigateSub: (route: SubRoute) => void;
}

export const WealthPage: React.FC<WealthPageProps> = ({
  userState,
  onToggleHideBalance,
  onOpenSavingsBucket,
  onNavigateSub,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [voucherClaimed, setVoucherClaimed] = useState(false);
  const totalWealth = getTotalWealthBalance(userState);
  const earnedToday = getDailyEarnedAmount(userState);
  const hide = userState.settings.hideBalance;

  return (
    <div className="shrink-0 px-3.5 pt-3 pb-24 space-y-3.5 bg-[#F4F5F7] text-[#111827] min-h-full">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-[#111827]">Wealth</h1>
        <button
          type="button"
          onClick={() => onNavigateSub('settings')}
          aria-label="Wealth settings"
          className="p-2 rounded-full hover:bg-black/5 text-[#111827]"
        >
          <Settings className="w-5 h-5" />
        </button>
      </header>

      {/* Main Emerald Wealth Card + Expandable Assets Breakdown */}
      <section className="rounded-2xl overflow-hidden bg-[#DFF8EC] shadow-[0_1px_4px_rgba(0,0,0,0.04)]">
        <div className="rounded-2xl p-4 text-white bg-[#00B875]">
          <div className="flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center gap-1.5">
              <span>Total Balance</span>
              <button
                type="button"
                onClick={onToggleHideBalance}
                aria-label={hide ? 'Show wealth balance' : 'Hide wealth balance'}
                className="p-1 rounded-full hover:bg-white/15"
              >
                {hide ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <span className="text-white/90">Interest Earned Today</span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-[26px] font-extrabold tabular-nums leading-tight">
              {hide ? '****' : formatNaira(totalWealth)}
            </span>
            <button
              type="button"
              onClick={() => onNavigateSub('transactions')}
              className="text-base font-extrabold inline-flex items-center gap-0.5 tabular-nums"
            >
              <span>
                {hide ? '****' : `+${formatNaira(earnedToday)}`}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {expanded && (
          <div className="bg-white px-4 py-3.5 space-y-3 text-sm text-[#111827]">
            <p className="text-xs font-semibold text-zinc-500">
              Available Balance
            </p>
            <div className="flex items-center justify-between">
              <span className="text-zinc-600">Wallet</span>
              <span className="font-bold tabular-nums">
                {hide ? '****' : formatNaira(userState.balances.wallet)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-600">OWealth</span>
              <div className="text-right tabular-nums">
                <span className="font-bold">
                  {hide ? '****' : formatNaira(userState.balances.owealth)}
                </span>
                <span className="ml-2 text-xs font-semibold text-[#00B875]">
                  +{formatNaira(earnedToday)}
                </span>
              </div>
            </div>

            <div className="border-t border-dashed border-zinc-200 pt-3 space-y-2.5">
              <p className="text-xs font-semibold text-zinc-500">Savings</p>
              {(
                [
                  {key: 'targets', label: 'Targets', val: userState.balances.targets},
                  {key: 'safeBox', label: 'SafeBox', val: userState.balances.safeBox},
                  {key: 'fixed', label: 'Fixed', val: userState.balances.fixed},
                  {
                    key: 'spendAndSave',
                    label: 'Spend & Save',
                    val: userState.balances.spendAndSave,
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onOpenSavingsBucket(item.key)}
                  className="w-full flex items-center justify-between py-1 hover:text-[#00B875] transition"
                >
                  <span className="font-medium">{item.label}</span>
                  <span className="inline-flex items-center gap-1.5 font-bold tabular-nums">
                    <span>{hide ? '****' : formatNaira(item.val)}</span>
                    <ChevronRight className="w-4 h-4 text-zinc-400" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="w-full py-2.5 flex items-center justify-center gap-1 text-xs font-bold text-[#008A54] hover:bg-[#D1F5E4] transition"
        >
          <span>{expanded ? 'Hide Assets Breakdown' : 'View Assets Breakdown'}</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </button>
      </section>

      {/* 5 Savings Product Icons */}
      <section className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-2.5 py-4 grid grid-cols-5 gap-1.5">
        {[
          {
            label: 'OWealth',
            icon: <TrendingUp className="w-5 h-5 text-[#00B875]" />,
            onClick: () => setExpanded(true),
          },
          {
            label: 'Targets',
            icon: <Target className="w-5 h-5 text-[#00B875]" />,
            onClick: () => onOpenSavingsBucket('targets'),
          },
          {
            label: 'SafeBox',
            badge: '20%',
            icon: <ShieldCheck className="w-5 h-5 text-[#00B875]" />,
            onClick: () => onOpenSavingsBucket('safeBox'),
          },
          {
            label: 'Fixed',
            icon: <Lock className="w-5 h-5 text-[#00B875]" />,
            onClick: () => onOpenSavingsBucket('fixed'),
          },
          {
            label: 'Spend & Save',
            icon: <PiggyBank className="w-5 h-5 text-[#00B875]" />,
            onClick: () => onOpenSavingsBucket('spendAndSave'),
          },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className="relative flex flex-col items-center gap-1.5 group"
          >
            {item.badge && (
              <span className="absolute -top-1.5 right-0.5 rounded-full bg-rose-500 text-white text-[9px] font-extrabold px-1.5 py-0.5 leading-none">
                {item.badge}
              </span>
            )}
            <span className="w-11 h-11 rounded-full bg-[#E7FBF2] group-hover:bg-[#D5F5E7] flex items-center justify-center transition">
              {item.icon}
            </span>
            <span className="text-[11px] font-medium text-[#111827] text-center leading-tight">
              {item.label}
            </span>
          </button>
        ))}
      </section>

      {/* Save more with vouchers strip */}
      <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 space-y-2.5">
        <p className="text-xs font-bold text-[#111827]">
          Save more with vouchers.
        </p>
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="rounded-xl bg-[#00B875] text-white px-2.5 py-1.5 text-center shrink-0">
              <p className="text-xs font-extrabold leading-tight tabular-nums">
                ₦500
              </p>
              <p className="text-[9px] font-semibold text-white/90">Fixed</p>
            </div>
            <span className="text-xs font-semibold text-[#111827] truncate">
              Welcome Fixed Savings Voucher
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setVoucherClaimed(true);
              onOpenSavingsBucket('fixed');
            }}
            className="rounded-full bg-[#00B875] px-4 py-1.5 text-xs font-bold text-white shrink-0"
          >
            {voucherClaimed ? 'Use' : 'Claim'}
          </button>
        </div>
      </div>

      {/* Your Exclusive Rewards ! */}
      <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-2.5">
        <div>
          <h2 className="text-sm font-extrabold text-[#111827]">
            Your Exclusive Rewards !
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Complete tasks and earn cash rewards.
          </p>
        </div>
        <div className="rounded-xl bg-[#EFFBF6] p-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-[#111827]">
              Activate Safebox Autosave
            </p>
            <p className="text-[11px] font-bold text-[#008A54] mt-0.5">
              Reward: ₦50
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenSavingsBucket('safeBox')}
            className="rounded-full bg-white border border-[#00B875]/30 px-3.5 py-1.5 text-xs font-bold text-[#008A54] shrink-0"
          >
            Sign-up Now
          </button>
        </div>
      </div>

      {/* Year-End Bonus Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0A4D36] to-[#0E7452] p-4 flex items-center justify-between gap-3 text-white shadow-sm">
        <div>
          <p className="text-base font-extrabold text-amber-100 leading-tight">
            Boost Your Year-End Bonus
          </p>
          <p className="text-xs font-semibold text-white/95 mt-1">
            Earn 22% p.a.
          </p>
          <button
            type="button"
            onClick={() => onOpenSavingsBucket('safeBox')}
            className="mt-3 rounded-full bg-[#F3DC8B] px-5 py-1.5 text-xs font-extrabold text-[#1D1708]"
          >
            Save Now
          </button>
        </div>
        <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
          <Wallet className="w-7 h-7 text-amber-200" />
        </div>
      </div>

      {/* Bottom 2-column Savings Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-[#111827]">
              Over 10M Users
            </h3>
            <p className="mt-1.5 text-xs text-zinc-500 leading-relaxed">
              Save with OPay and fulfil your dreams with ease.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenSavingsBucket('targets')}
            className="mt-4 self-start rounded-full bg-[#00B875] px-4 py-1.5 text-xs font-bold text-white"
          >
            Join &rarr;
          </button>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => onNavigateSub('all-services')}
            className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#111827]">
                Savings Vouchers
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
            </div>
            <p className="mt-1 text-[11px] text-zinc-500">
              Claim vouchers, save &amp; earn more.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onOpenSavingsBucket('fixed')}
            className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#111827]">
                Big Friday
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
            </div>
            <p className="mt-1 text-[11px] text-zinc-500">
              Get <strong className="text-[#00B875]">25% p.a.</strong> every Friday!
            </p>
          </button>
        </div>
      </div>

      <p className="text-center text-[11px] text-zinc-500 flex items-center justify-center gap-1.5 pt-1">
        <ShieldCheck className="w-3.5 h-3.5 text-[#00B875]" />
        <span>OWealth and Savings are Powered by OPay Microfinance Bank Ltd.</span>
      </p>
    </div>
  );
};
