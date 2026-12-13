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
import {getTotalWealthBalance} from '../services/simulationEngine';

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
  const totalWealth = getTotalWealthBalance(userState);
  const hide = userState.settings.hideBalance;

  return (
    <div className="px-3.5 pt-3 pb-6 space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-white">Wealth</h1>
        <button
          type="button"
          onClick={() => onNavigateSub('settings')}
          aria-label="Wealth settings"
          className="p-2 rounded-full hover:bg-white/10 text-zinc-200"
        >
          <Settings className="w-5 h-5" />
        </button>
      </header>

      {/* Main Emerald Wealth Card + Expandable Assets Breakdown */}
      <section className="rounded-2xl overflow-hidden bg-[#123324] shadow-lg">
        <div
          className="rounded-2xl p-4 text-[#0A1F14]"
          style={{
            background: 'linear-gradient(135deg, #21DF93 0%, #16CA80 100%)',
          }}
        >
          <div className="flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center gap-1.5">
              <span>Total Balance</span>
              <button
                type="button"
                onClick={onToggleHideBalance}
                aria-label={hide ? 'Show wealth balance' : 'Hide wealth balance'}
                className="p-1 rounded-full hover:bg-black/10"
              >
                {hide ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <span>Interest Credited Today</span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-extrabold tabular-nums">
              {hide ? '****' : formatNaira(totalWealth)}
            </span>
            <button
              type="button"
              onClick={() => onNavigateSub('transactions')}
              className="text-base font-extrabold inline-flex items-center gap-0.5 tabular-nums"
            >
              <span>{hide ? '****' : `+${formatNaira(userState.balances.earnedToday)}`}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="mt-3 w-full rounded-full bg-white/30 hover:bg-white/40 px-3 py-1.5 text-[11px] font-semibold text-[#0A1F14] flex items-center justify-between transition"
          >
            <span>
              Estimate interest ₦{Math.max(10, Math.round(totalWealth * 0.011))} /month, Beats 78% of others
            </span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>

        {expanded && (
          <div className="px-4 py-3.5 space-y-3 text-sm text-white">
            <p className="text-xs font-medium text-zinc-400">Available Balance</p>
            <div className="flex items-center justify-between">
              <span className="text-zinc-200">Wallet</span>
              <span className="font-semibold tabular-nums">
                {hide ? '****' : formatNaira(userState.balances.wallet)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-200">OWealth</span>
              <div className="text-right tabular-nums">
                <span className="font-semibold">
                  {hide ? '****' : formatNaira(userState.balances.owealth)}
                </span>
                <span className="ml-2 text-xs text-[#00D67D]">
                  +{formatNaira(userState.balances.earnedToday)}
                </span>
              </div>
            </div>

            <div className="border-t border-dashed border-white/15 pt-3 space-y-2.5">
              <p className="text-xs font-medium text-zinc-400">Savings</p>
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
                  className="w-full flex items-center justify-between py-1 hover:text-[#00D67D] transition"
                >
                  <span>{item.label}</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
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
          className="w-full py-2.5 flex items-center justify-center gap-1 text-xs font-semibold text-zinc-200 hover:bg-white/5 transition"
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
      <section className="rounded-2xl bg-[#222325] px-2.5 py-4 grid grid-cols-5 gap-1.5">
        {[
          {
            label: 'OWealth',
            icon: <TrendingUp className="w-5 h-5 text-[#00D67D]" />,
            onClick: () => setExpanded(true),
          },
          {
            label: 'Targets',
            icon: <Target className="w-5 h-5 text-[#00D67D]" />,
            onClick: () => onOpenSavingsBucket('targets'),
          },
          {
            label: 'SafeBox',
            badge: '20%',
            icon: <ShieldCheck className="w-5 h-5 text-[#00D67D]" />,
            onClick: () => onOpenSavingsBucket('safeBox'),
          },
          {
            label: 'Fixed',
            icon: <Lock className="w-5 h-5 text-[#00D67D]" />,
            onClick: () => onOpenSavingsBucket('fixed'),
          },
          {
            label: 'Spend & Save',
            icon: <PiggyBank className="w-5 h-5 text-[#00D67D]" />,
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
              <span className="absolute -top-1.5 right-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold px-1.5 py-0.5 leading-none">
                {item.badge}
              </span>
            )}
            <span className="w-11 h-11 rounded-full bg-[#153528] group-hover:bg-[#1B4232] flex items-center justify-center transition">
              {item.icon}
            </span>
            <span className="text-[11px] font-medium text-zinc-200 text-center leading-tight">
              {item.label}
            </span>
          </button>
        ))}
      </section>

      {/* Year-End Bonus Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#173A2B] to-[#0E241B] border border-[#00D67D]/20 p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-lg font-extrabold text-amber-100 leading-tight">
            Boost Your Year-End Bonus
          </p>
          <p className="text-xs font-semibold text-white mt-1">Earn 22% p.a.</p>
          <button
            type="button"
            onClick={() => onOpenSavingsBucket('safeBox')}
            className="mt-3 rounded-full bg-[#F3DC8B] px-5 py-1.5 text-xs font-extrabold text-[#1D1708]"
          >
            Save Now
          </button>
        </div>
        <div className="w-16 h-16 rounded-2xl bg-[#00D67D]/15 flex items-center justify-center shrink-0">
          <Wallet className="w-8 h-8 text-[#00D67D]" />
        </div>
      </div>

      {/* Bottom 2-column Savings Cards (IMG_2337 / IMG_2339) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[#222325] p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-white">Over 10M Users</h3>
            <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
              Save with OPay and fulfil your dreams with ease.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenSavingsBucket('targets')}
            className="mt-4 self-start rounded-full bg-[#00D67D] px-4 py-1.5 text-xs font-extrabold text-[#0B1711]"
          >
            Join &rarr;
          </button>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => onNavigateSub('all-services')}
            className="w-full rounded-2xl bg-[#222325] hover:bg-[#292B2E] p-3.5 text-left transition"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-white">
                Savings Vouchers
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
            </div>
            <p className="mt-1 text-[11px] text-zinc-400">
              Claim vouchers, save &amp; earn more.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onOpenSavingsBucket('fixed')}
            className="w-full rounded-2xl bg-[#222325] hover:bg-[#292B2E] p-3.5 text-left transition"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-white">Big Friday</span>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
            </div>
            <p className="mt-1 text-[11px] text-zinc-400">
              Get <strong className="text-[#00D67D]">25% p.a.</strong> every Friday!
            </p>
          </button>
        </div>
      </div>

      <p className="text-center text-[11px] text-zinc-500 flex items-center justify-center gap-1.5 pt-1">
        <ShieldCheck className="w-3.5 h-3.5 text-[#00D67D]" />
        <span>OWealth and Savings are Powered by OPay Microfinance Bank Limited (Simulated).</span>
      </p>
    </div>
  );
};
