import React, {useState} from 'react';
import {
  ArrowLeftRight,
  Bell,
  Building2,
  ChevronRight,
  CircleCheck,
  CreditCard,
  Eye,
  EyeOff,
  Headphones,
  Landmark,
  LayoutGrid,
  Mail,
  Megaphone,
  PiggyBank,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tv,
  Wifi,
  Zap,
} from 'lucide-react';
import {MainTab, PersistedUserState, SubRoute, TransactionRecord} from '../types/opay';
import {formatNaira} from '../utils/format';
import {getAvailableBalance} from '../services/simulationEngine';
import {OPayMark} from '../components/OPayLogo';

interface HomePageProps {
  userState: PersistedUserState;
  onToggleHideBalance: () => void;
  onNavigateTab: (tab: MainTab) => void;
  onNavigateSub: (route: SubRoute, tx?: TransactionRecord) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  userState,
  onToggleHideBalance,
  onNavigateTab,
  onNavigateSub,
}) => {
  const [owealthClaimed, setOwealthClaimed] = useState(false);
  const [showClaimModal, setShowClaimModal] = useState(false);

  const available = getAvailableBalance(userState);
  const unreadCount = userState.notifications.filter((n) => !n.read).length;
  const latestTx = userState.transactions[0];
  const hide = userState.settings.hideBalance;

  return (
    <div className="px-3.5 pt-3 pb-6 space-y-3 bg-[#F4F5F7] text-[#111827] relative">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigateSub('profile')}
          className="flex items-center gap-2.5 text-left min-h-[44px] min-w-0 flex-1"
        >
          <div className="w-9 h-9 rounded-full bg-[#E7FBF2] border border-[#00B875]/20 flex items-center justify-center overflow-hidden shrink-0">
            {userState.profile.avatarUrl ? (
              <img
                src={userState.profile.avatarUrl}
                alt={userState.profile.nickname}
                className="w-full h-full object-cover"
              />
            ) : (
              <OPayMark size={22} />
            )}
          </div>
          <span className="text-[15px] font-bold text-[#111827] tracking-tight truncate">
            Hi, {userState.profile.nickname}
          </span>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateSub('security-center')}
            aria-label="Help Center"
            className="relative p-2.5 rounded-full hover:bg-black/5 text-[#111827] min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <Headphones className="w-5 h-5" />
            <span className="absolute top-1.5 right-0.5 rounded-full bg-rose-500 text-white text-[8px] font-extrabold px-1 leading-tight shadow-xs">
              HELP
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSub('qr-pay')}
            aria-label="Scan QR Code"
            className="p-2.5 rounded-full hover:bg-black/5 text-[#111827] min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <QrCode className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateSub('notifications')}
            aria-label="Notifications"
            className="relative p-2.5 rounded-full hover:bg-black/5 text-[#111827] min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-1.5 rounded-full bg-rose-500 text-white text-[9px] font-bold min-w-[15px] h-[15px] px-1 flex items-center justify-center ring-2 ring-[#F4F5F7]">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Emerald Balance Card + Attached Latest Transaction Bar */}
      <section className="rounded-2xl overflow-hidden bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)]">
        <div className="rounded-2xl p-4 text-white bg-[#00B875]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 fill-white text-[#00B875]" />
              <span className="text-xs font-semibold text-white/95">Available</span>
              <button
                type="button"
                onClick={onToggleHideBalance}
                aria-label={hide ? 'Show balance' : 'Hide balance'}
                className="p-1.5 -m-1 rounded-full hover:bg-white/15 min-h-[32px] min-w-[32px] flex items-center justify-center"
              >
                {hide ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigateSub('add-money')}
              className="keep-light rounded-full bg-white hover:bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-[#00B875] shadow-xs transition whitespace-nowrap"
            >
              + Add Money
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('wealth')}
            className="mt-1.5 flex items-center gap-1 text-left group"
          >
            <span className="text-[26px] leading-tight font-extrabold tracking-tight tabular-nums">
              {hide ? '****' : formatNaira(available)}
            </span>
            <ChevronRight className="w-4 h-4 opacity-85 group-hover:translate-x-0.5 transition" />
          </button>

          <p className="mt-1 text-xs font-medium text-white/90 tabular-nums">
            Earned Today{' '}
            <span className="font-semibold">
              {hide ? '****' : `+${formatNaira(userState.balances.earnedToday)}`}
            </span>
          </p>
        </div>

        {/* Latest Transaction Strip */}
        <button
          type="button"
          onClick={() => onNavigateSub('transactions')}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-zinc-50 transition"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CircleCheck className="w-4 h-4 text-[#00B875] shrink-0" />
            <span className="text-[#111827] font-medium truncate">
              {latestTx ? latestTx.title : 'No transactions yet'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {latestTx && (
              <span className="font-bold text-[#111827] tabular-nums">
                {hide
                  ? '****'
                  : `${latestTx.direction === 'in' ? '+' : '-'}${formatNaira(latestTx.amount)}`}
              </span>
            )}
            <span className="text-zinc-500 font-medium inline-flex items-center gap-0.5">
              Transactions
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>
      </section>

      {/* 4 Primary Transfer / Save / Loan Shortcuts */}
      <section className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-3 py-3.5 grid grid-cols-4 gap-2">
        {[
          {
            label: 'To OPay',
            icon: <ArrowLeftRight className="w-5 h-5 text-[#00B875]" />,
            action: () => onNavigateSub('transfer-opay'),
          },
          {
            label: 'To Bank',
            icon: <Landmark className="w-5 h-5 text-[#00B875]" />,
            action: () => onNavigateSub('transfer-bank'),
          },
          {
            label: 'Save',
            icon: <PiggyBank className="w-5 h-5 text-[#00B875]" />,
            action: () => onNavigateTab('wealth'),
          },
          {
            label: 'Loan',
            icon: <CreditCard className="w-5 h-5 text-[#00B875]" />,
            action: () => onNavigateSub('loans'),
          },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.action}
            className="flex flex-col items-center gap-1.5 py-0.5 group"
          >
            <span className="w-11 h-11 rounded-full bg-[#E7FBF2] group-hover:bg-[#D5F5E7] flex items-center justify-center transition">
              {item.icon}
            </span>
            <span className="text-xs font-semibold text-[#111827] whitespace-nowrap">
              {item.label}
            </span>
          </button>
        ))}
      </section>

      {/* Take Control, Stay Informed Banner */}
      <button
        type="button"
        onClick={() => onNavigateSub('profile')}
        className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-3.5 py-3 flex items-center gap-3 text-left transition"
      >
        <span className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 relative">
          <Mail className="w-5 h-5" />
          <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-400 border-2 border-white" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-[#111827] truncate">
            Take Control, Stay Informed
          </p>
          <p className="text-xs text-zinc-500 truncate">
            Add your email, get the latest from OPay
          </p>
        </div>
        <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
      </button>

      {/* 8 Utility & Service Grid */}
      <section className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-3 py-4 grid grid-cols-4 gap-y-4 gap-x-2">
        {[
          {
            label: 'Airtime',
            icon: <Smartphone className="w-4 h-4 text-[#00B875]" />,
            action: () => onNavigateSub('airtime'),
          },
          {
            label: 'Data',
            icon: <Wifi className="w-4 h-4 text-[#00B875]" />,
            action: () => onNavigateSub('data'),
          },
          {
            label: 'Betting',
            icon: <Zap className="w-4 h-4 text-[#00B875]" />,
            action: () => onNavigateSub('betting'),
          },
          {
            label: 'TV',
            icon: <Tv className="w-4 h-4 text-[#00B875]" />,
            action: () => onNavigateSub('tv'),
          },
          {
            label: 'OWealth',
            icon: <PiggyBank className="w-4 h-4 text-[#00B875]" />,
            action: () => onNavigateTab('wealth'),
          },
          {
            label: 'Loan Center',
            icon: <Building2 className="w-4 h-4 text-[#00B875]" />,
            action: () => onNavigateSub('loans'),
          },
          {
            label: 'Invitation',
            icon: <Megaphone className="w-4 h-4 text-[#00B875]" />,
            action: () => onNavigateTab('rewards'),
          },
          {
            label: 'More',
            icon: <LayoutGrid className="w-4 h-4 text-[#00B875]" />,
            action: () => onNavigateSub('all-services'),
          },
        ].map((svc) => (
          <button
            key={svc.label}
            type="button"
            onClick={svc.action}
            className="flex flex-col items-center gap-1.5 group"
          >
            <span className="w-10 h-10 rounded-full bg-[#F4F6F8] group-hover:bg-[#E7FBF2] flex items-center justify-center transition">
              {svc.icon}
            </span>
            <span className="text-[11px] font-medium text-[#111827] whitespace-nowrap">
              {svc.label}
            </span>
          </button>
        ))}
      </section>

      {/* Complete Tasks, Earn Cash! */}
      <section className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-2.5">
        <h2 className="text-[14px] font-extrabold text-[#111827]">
          Complete Tasks, Earn Cash !
        </h2>
        <div className="rounded-xl bg-[#EFFBF6] p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-amber-500" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#111827]">OWealth</p>
              <p className="text-[11px] text-zinc-600 leading-snug">
                Activate OWealth Autosave and get a ₦50 cash reward.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setOwealthClaimed(true);
              setShowClaimModal(true);
            }}
            className="rounded-full bg-[#00B875] hover:brightness-105 px-4 py-1.5 text-xs font-bold text-white shrink-0 transition"
          >
            {owealthClaimed ? 'Claimed' : 'Claim'}
          </button>
        </div>
      </section>

      {/* Cash up for grabs / Voucher Unlocked Banner */}
      <button
        type="button"
        onClick={() => onNavigateTab('rewards')}
        className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 flex items-center justify-between gap-3 text-left transition"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-[#E7FBF2] text-[#00B875] flex items-center justify-center shrink-0">
            <Megaphone className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-extrabold text-[#111827] truncate">
              Cash up for grabs!
            </p>
            <p className="text-xs text-zinc-500 truncate">
              Invite friends and earn up to ₦5,600 Bonus
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
      </button>

      {/* Bill Payment Bonus Section */}
      <section className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[14px] font-extrabold text-[#111827]">
            Bill Payment Bonus
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('rewards')}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-zinc-500 hover:text-[#111827]"
          >
            <span>More</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {/* Left Three-Level Reward Card */}
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 flex flex-col justify-between">
            <div>
              <p className="text-[13px] font-extrabold text-[#111827]">
                Three-Level Reward
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Unlock exciting rewards!
              </p>
              <span className="mt-2 inline-block rounded-full bg-rose-50 text-rose-500 text-[10px] font-bold px-2 py-0.5">
                End in 87h
              </span>
            </div>

            <div className="mt-4 rounded-xl bg-[#EFFBF6] p-2.5 flex items-center justify-between gap-1.5">
              <div>
                <p className="text-[10px] text-zinc-500 font-medium">Airtime</p>
                <p className="text-xs font-extrabold text-[#111827] tabular-nums">
                  ₦99 OFF
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSub('airtime')}
                className="rounded-full bg-[#00B875] px-3 py-1 text-[11px] font-bold text-white shrink-0"
              >
                Use
              </button>
            </div>
          </div>

          {/* Right Stacked Cards */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigateSub('airtime')}
              className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
            >
              <p className="text-[13px] font-extrabold text-[#111827]">
                Get Your Next Reward
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                Unlock <strong className="text-[#00B875]">₦20</strong> Airtime Voucher
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('rewards')}
              className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
            >
              <p className="text-[13px] font-extrabold text-[#111827]">
                Claim Mega Reward
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                Unlock 5 Vouchers Worth <strong className="text-[#00B875]">₦100</strong>
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* Payment Bills Section */}
      <section className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[14px] font-extrabold text-[#111827]">
            Payment Bills
          </h2>
          <button
            type="button"
            onClick={() => onNavigateSub('all-services')}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-zinc-500 hover:text-[#111827]"
          >
            <span>More</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 flex flex-col justify-between">
            <div>
              <p className="text-[13px] font-extrabold text-[#111827]">
                Unlock Rewards
              </p>
              <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                Start with ₦99 Airtime Voucher and unlock bigger rewards.
              </p>
            </div>
            <div className="mt-3 flex items-end justify-between">
              <button
                type="button"
                onClick={() => onNavigateSub('airtime')}
                className="rounded-full bg-[#18181B] px-4 py-1 text-[11px] font-bold text-white"
              >
                Go
              </button>
              <div className="w-11 h-8 rounded-lg bg-[#E7FBF2] border border-[#00B875]/30 flex items-center justify-center text-[#00B875] font-extrabold text-[10px]">
                ₦99
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigateSub('data')}
              className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
            >
              <p className="text-[13px] font-extrabold text-[#111827]">
                Recharge Airtime
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                Unlock a ₦40 Discount Data Voucher.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('rewards')}
              className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
            >
              <p className="text-[13px] font-extrabold text-[#111827]">
                Keep Going!
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                3 steps to unlock your Mega Voucher Pack.
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* Finance Section */}
      <section className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[14px] font-extrabold text-[#111827]">
            Finance
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('wealth')}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-zinc-500 hover:text-[#111827]"
          >
            <span>More</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 flex flex-col justify-between">
            <div>
              <p className="text-[13px] font-extrabold text-[#111827]">
                Join 10M+ Savers
              </p>
              <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                Save with OPay and fulfill your dreams with ease.
              </p>
            </div>
            <div className="mt-3 flex items-end justify-between">
              <button
                type="button"
                onClick={() => onNavigateTab('wealth')}
                className="rounded-full bg-[#00B875] px-4 py-1 text-[11px] font-bold text-white"
              >
                Join
              </button>
              <div className="w-11 h-8 rounded-lg bg-[#E7FBF2] flex items-center justify-center text-[#00B875]">
                <PiggyBank className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('wealth')}
              className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
            >
              <p className="text-[13px] font-extrabold text-[#111827]">
                Savings Vouchers
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                Claim vouchers, <strong className="text-[#00B875]">save &amp; earn</strong> more.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('wealth')}
              className="w-full rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
            >
              <p className="text-[13px] font-extrabold text-[#111827]">
                Big Friday
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                Earn <strong className="text-[#00B875]">25% p.a.</strong> on Fixed Savings
              </p>
            </button>
          </div>
        </div>
      </section>

      {showClaimModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border border-zinc-200 p-5 text-[#111827] shadow-2xl">
            <h3 className="text-base font-bold">OWealth Autosave Task</h3>
            <p className="mt-2 text-xs text-zinc-600 leading-relaxed">
              OWealth Autosave task checked in educational mode. Open Wealth to
              explore OWealth, Targets, SafeBox, and Fixed Savings.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowClaimModal(false)}
                className="flex-1 h-10 rounded-full bg-zinc-100 text-zinc-700 font-semibold text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowClaimModal(false);
                  onNavigateTab('wealth');
                }}
                className="flex-1 h-10 rounded-full bg-[#00B875] text-white font-bold text-xs"
              >
                Open Wealth
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
