import React, {useState} from 'react';
import {
  ArrowLeftRight,
  Bell,
  Building2,
  ChevronRight,
  CircleCheck,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  Headphones,
  HelpCircle,
  Landmark,
  LayoutGrid,
  Megaphone,
  PiggyBank,
  QrCode,
  ShieldCheck,
  Smartphone,
  Store,
  Ticket,
  Tv,
  Wifi,
  Zap,
} from 'lucide-react';
import {MainTab, PersistedUserState, SubRoute, TransactionRecord} from '../types/opay';
import {formatNaira} from '../utils/format';
import {getAvailableBalance} from '../services/simulationEngine';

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
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showBusinessModal, setShowBusinessModal] = useState(false);

  const available = getAvailableBalance(userState);
  const unreadCount = userState.notifications.filter((n) => !n.read).length;
  const latestTx = userState.transactions[0];
  const hide = userState.settings.hideBalance;

  // Count completed outgoing payments since demo start for Receive & Win progress
  const extraTxCount = Math.max(0, userState.transactions.length - 8);
  const bonusEarned = Math.min(200, extraTxCount >= 6 ? 200 : extraTxCount >= 4 ? 90 : extraTxCount >= 2 ? 20 : 0);

  return (
    <div className="px-3.5 pt-3 pb-6 space-y-3.5 relative">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigateSub('profile')}
          className="flex items-center gap-2.5 text-left min-h-[44px] min-w-0 flex-1"
        >
          <div className="relative shrink-0">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-xs font-extrabold text-white border border-white/20 overflow-hidden">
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
            <span className="absolute -bottom-1 -right-1 rounded-full bg-zinc-200 text-zinc-900 text-[8px] font-extrabold px-1 leading-tight shadow">
              T{userState.profile.tier}
            </span>
          </div>
          <span className="text-base font-bold text-white tracking-tight truncate">
            Hi,{userState.profile.nickname}
          </span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateSub('security-center')}
            aria-label="Help Center"
            className="relative p-2.5 rounded-full hover:bg-white/10 text-zinc-200 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <Headphones className="w-5 h-5" />
            <span className="absolute top-1.5 right-0.5 rounded-full bg-rose-500 text-white text-[8px] font-extrabold px-1 leading-tight">
              HELP
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSub('qr-pay')}
            aria-label="Scan QR Code"
            className="p-2.5 rounded-full hover:bg-white/10 text-zinc-200 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <QrCode className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateSub('notifications')}
            aria-label="Notifications"
            className="relative p-2.5 rounded-full hover:bg-white/10 text-zinc-200 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1 rounded-full bg-rose-500 text-white text-[9px] font-bold min-w-[16px] h-4 px-1 flex items-center justify-center">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Emerald Balance Card + Attached Latest Transaction Bar */}
      <section className="rounded-2xl overflow-hidden bg-[#222325] shadow-lg">
        <div
          className="rounded-2xl p-4 text-[#0A1F14]"
          style={{
            background: 'linear-gradient(135deg, #21DF93 0%, #15C97E 100%)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 fill-[#0A1F14] text-[#21DF93]" />
              <span className="text-xs font-semibold">Available</span>
              <button
                type="button"
                onClick={onToggleHideBalance}
                aria-label={hide ? 'Show balance' : 'Hide balance'}
                className="p-1.5 -m-1 rounded-full hover:bg-black/10 min-h-[32px] min-w-[32px] flex items-center justify-center"
              >
                {hide ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigateSub('add-money')}
              className="rounded-full border border-[#0A1F14]/25 bg-[#0A1F14]/5 hover:bg-[#0A1F14]/10 px-3.5 py-1.5 text-xs font-bold text-[#0A1F14] transition whitespace-nowrap"
            >
              + Add Money
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('wealth')}
            className="mt-1.5 flex items-center gap-1 text-left group"
          >
            <span className="text-2xl font-extrabold tracking-tight tabular-nums">
              {hide ? '****' : formatNaira(available)}
            </span>
            <ChevronRight className="w-4 h-4 opacity-70 group-hover:translate-x-0.5 transition" />
          </button>

          <p className="mt-1.5 text-xs font-semibold text-[#0A1F14]/85 tabular-nums">
            Earned Today{' '}
            <span>{hide ? '****' : `+${formatNaira(userState.balances.earnedToday)}`}</span>
          </p>
        </div>

        {/* Latest Transaction Strip */}
        <button
          type="button"
          onClick={() => onNavigateSub('transactions')}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-white/5 transition"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CircleCheck className="w-4 h-4 text-[#00D67D] shrink-0" />
            <span className="text-zinc-200 truncate">
              {latestTx ? latestTx.title : 'No transactions yet'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {latestTx && (
              <span className="font-bold text-white tabular-nums">
                {hide
                  ? '****'
                  : `${latestTx.direction === 'in' ? '+' : '-'}${formatNaira(latestTx.amount)}`}
              </span>
            )}
            <span className="text-zinc-400 font-medium inline-flex items-center gap-0.5">
              Transactions
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>
      </section>

      {/* Business Service Strip */}
      <button
        type="button"
        onClick={() => setShowBusinessModal(true)}
        className="w-full rounded-2xl bg-[#222325] hover:bg-[#292B2E] px-4 py-3 flex items-center justify-between transition"
      >
        <div className="flex items-center gap-2.5 text-xs">
          <span className="w-7 h-7 rounded-lg bg-[#153528] text-[#00D67D] flex items-center justify-center">
            <Store className="w-4 h-4" />
          </span>
          <span className="text-zinc-200 font-medium">
            Business Service - Today&apos;s Sales:{' '}
            <strong className="text-[#00D67D] tabular-nums">₦0.00</strong>
          </span>
        </div>
        <ChevronRight className="w-4 h-4 text-zinc-400" />
      </button>

      {/* 4 Primary Transfer / Save / Loan Shortcuts */}
      <section className="rounded-2xl bg-[#222325] px-3 py-3.5 grid grid-cols-4 gap-2">
        {[
          {
            label: 'To OPay',
            icon: <ArrowLeftRight className="w-5 h-5 text-[#00D67D]" />,
            action: () => onNavigateSub('transfer-opay'),
          },
          {
            label: 'To Bank',
            icon: <Landmark className="w-5 h-5 text-[#00D67D]" />,
            action: () => onNavigateSub('transfer-bank'),
          },
          {
            label: 'Save',
            icon: <PiggyBank className="w-5 h-5 text-[#00D67D]" />,
            action: () => onNavigateTab('wealth'),
          },
          {
            label: 'Loan',
            icon: <CreditCard className="w-5 h-5 text-[#00D67D]" />,
            action: () => onNavigateSub('loans'),
          },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.action}
            className="flex flex-col items-center gap-1.5 py-1 group"
          >
            <span className="w-11 h-11 rounded-2xl bg-[#162922] group-hover:bg-[#1B352C] flex items-center justify-center transition">
              {item.icon}
            </span>
            <span className="text-xs font-medium text-zinc-200 whitespace-nowrap">
              {item.label}
            </span>
          </button>
        ))}
      </section>

      {/* 8 Utility & Service Grid */}
      <section className="rounded-2xl bg-[#222325] px-3 py-4 grid grid-cols-4 gap-y-4 gap-x-2">
        {[
          {
            label: 'Airtime',
            icon: <Smartphone className="w-4 h-4 text-white" />,
            action: () => onNavigateSub('airtime'),
          },
          {
            label: 'Data',
            icon: <Wifi className="w-4 h-4 text-white" />,
            action: () => onNavigateSub('data'),
          },
          {
            label: 'Betting',
            icon: <Zap className="w-4 h-4 text-white" />,
            action: () => onNavigateSub('betting'),
          },
          {
            label: 'TV',
            icon: <Tv className="w-4 h-4 text-white" />,
            action: () => onNavigateSub('tv'),
          },
          {
            label: 'OWealth',
            icon: <PiggyBank className="w-4 h-4 text-white" />,
            action: () => onNavigateTab('wealth'),
          },
          {
            label: 'Loan Center',
            icon: <Building2 className="w-4 h-4 text-white" />,
            action: () => onNavigateSub('loans'),
          },
          {
            label: 'Invitation',
            icon: <Megaphone className="w-4 h-4 text-white" />,
            action: () => onNavigateTab('rewards'),
          },
          {
            label: 'More',
            icon: <LayoutGrid className="w-4 h-4 text-white" />,
            action: () => onNavigateSub('all-services'),
          },
        ].map((svc) => (
          <button
            key={svc.label}
            type="button"
            onClick={svc.action}
            className="flex flex-col items-center gap-1.5 group"
          >
            <span className="w-10 h-10 rounded-full bg-[#2E3033] group-hover:bg-[#3A3C40] flex items-center justify-center transition">
              {svc.icon}
            </span>
            <span className="text-[11px] font-medium text-zinc-200 whitespace-nowrap">
              {svc.label}
            </span>
          </button>
        ))}
      </section>

      {/* Receive & Win ₦200 Milestone Card (IMG_2330) */}
      <section className="rounded-2xl bg-[#222325] p-4 border border-amber-500/15">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">Receive &amp; Win ₦200</h2>
          <span className="text-xs text-zinc-400">
            Ends in <strong className="text-amber-400">4 Days</strong>
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#3A311B] px-3 py-1 text-xs font-semibold text-zinc-100">
            <span>
              Bonus Earned <strong className="text-amber-400 tabular-nums">₦{bonusEarned}</strong>/200
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200"
          >
            <span>Rules</span>
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
          {[
            {amt: '₦20', step: '2nd Txn', active: extraTxCount >= 2 || true},
            {amt: '₦70', step: '4th Txn', active: extraTxCount >= 4},
            {amt: '₦110', step: '6th Txn', active: extraTxCount >= 6},
          ].map((tier, idx) => (
            <div key={tier.step} className="flex flex-col items-center">
              <div className="w-full rounded-xl bg-[#322B1B] py-2.5 px-2 flex flex-col items-center">
                <span className="text-xs font-bold text-white tabular-nums">
                  {tier.amt}
                </span>
                <div className="mt-1.5 w-8 h-6 rounded bg-[#00D67D]/20 border border-[#00D67D]/50 flex items-center justify-center">
                  <Ticket className="w-4 h-4 text-[#00D67D]" />
                </div>
              </div>
              <div className="mt-2 flex items-center gap-1">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    idx === 0
                      ? 'bg-[#FFC107] text-[#1C1606]'
                      : 'bg-[#38311E] text-amber-200/80'
                  }`}
                >
                  {tier.step}
                </span>
                {idx < 2 && <Clock className="w-3 h-3 text-amber-400/70" />}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3.5 rounded-xl bg-[#2E291D] px-3 py-2.5 flex items-center justify-between gap-2">
          <p className="text-[11px] text-zinc-300 leading-snug">
            You&apos;re only <strong className="text-[#00D67D]">2 valid payments</strong> away from{' '}
            <strong className="text-[#00D67D]">₦20 voucher</strong>!
          </p>
          <button
            type="button"
            onClick={() => onNavigateSub('airtime')}
            className="rounded-full bg-[#FFC107] hover:brightness-105 px-3.5 py-1.5 text-xs font-extrabold text-[#1C1606] whitespace-nowrap shrink-0"
          >
            Go Now &rarr;
          </button>
        </div>
      </section>

      {/* Cash up for grabs banner */}
      <button
        type="button"
        onClick={() => onNavigateTab('rewards')}
        className="w-full rounded-2xl bg-[#222325] hover:bg-[#292B2E] p-4 flex items-center gap-3 text-left transition"
      >
        <div className="w-10 h-10 rounded-xl bg-[#153528] text-[#00D67D] flex items-center justify-center shrink-0">
          <Megaphone className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white">Cash up for grabs!</p>
          <p className="text-xs text-zinc-400 truncate">
            Invite friends and earn up to ₦6,300 Bonus
          </p>
        </div>
        <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
      </button>

      {/* Security Check Entry */}
      <button
        type="button"
        onClick={() => onNavigateSub('security-center')}
        aria-label="Open Security Center"
        className="w-full flex items-center justify-center gap-1.5 rounded-full bg-[#00D67D] text-[#0B1711] px-4 py-2.5 text-xs font-extrabold shadow hover:brightness-105 transition"
      >
        <ShieldCheck className="w-4 h-4" />
        <span>Security Check</span>
      </button>

      {showRulesModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#222325] border border-white/10 p-5 text-white">
            <h3 className="text-base font-bold">Receive &amp; Win Rules (Simulated)</h3>
            <p className="mt-2 text-xs text-zinc-300 leading-relaxed">
              Complete simulated bill payments or transfers from the home screen
              to unlock milestone vouchers (₦20, ₦70, ₦110) in this educational
              demo.
            </p>
            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              className="mt-4 w-full h-11 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {showBusinessModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#222325] border border-white/10 p-5 text-white">
            <h3 className="text-base font-bold">Business Service (Simulated)</h3>
            <p className="mt-2 text-xs text-zinc-300 leading-relaxed">
              Merchant POS collections and daily settlement totals appear here
              when Business Mode is enabled in a live merchant profile.
            </p>
            <button
              type="button"
              onClick={() => setShowBusinessModal(false)}
              className="mt-4 w-full h-11 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
