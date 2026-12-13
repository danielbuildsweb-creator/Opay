import React, {useState} from 'react';
import {
  ChevronDown,
  ChevronRight,
  Coins,
  Gift,
  HeartHandshake,
  HelpCircle,
  MoreHorizontal,
  Share2,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import {PersistedUserState, SubRoute, VoucherItem} from '../types/opay';
import {formatNaira} from '../utils/format';

interface RewardsPageProps {
  userState: PersistedUserState;
  onUseVoucher: (voucher: VoucherItem) => void;
  onNavigateSub: (route: SubRoute) => void;
  onClaimFridayBonus: () => void;
}

export const RewardsPage: React.FC<RewardsPageProps> = ({
  userState,
  onUseVoucher,
  onNavigateSub,
  onClaimFridayBonus,
}) => {
  const [voucherTab, setVoucherTab] = useState<'Data' | 'Betting' | 'Electricity' | 'TV'>('Data');
  const [showEarnedPopup, setShowEarnedPopup] = useState(false);
  const [showAllDailySheet, setShowAllDailySheet] = useState(false);
  const [bannerToast, setBannerToast] = useState<string | null>(null);

  const activeVouchers = userState.vouchers.filter((v) => !v.used);
  const filteredVouchers = activeVouchers.filter((v) => v.category === voucherTab);
  const totalVoucherValue = activeVouchers.reduce((sum, v) => sum + v.amount, 0);

  const dailyOffers = [
    {
      title: 'Glo Airtime',
      rate: '+Up to 6%',
      desc: 'Buy Airtime and get up to 6% Cashback',
      route: 'airtime' as SubRoute,
    },
    {
      title: '9 Mobile Airtime',
      rate: '+Up to 5%',
      desc: 'Buy Airtime and get up to 5% Cashback',
      route: 'airtime' as SubRoute,
    },
    {
      title: 'MTN/Airtel Airtime',
      rate: '+Up to 3.5%',
      desc: 'Buy Airtime and get up to 3.5% Cashback',
      route: 'airtime' as SubRoute,
    },
    {
      title: 'Glo Data',
      rate: '+Up to 6%',
      desc: 'Buy Data and get up to 6% Cashback',
      route: 'data' as SubRoute,
    },
    {
      title: '9 Mobile Data',
      rate: '+Up to 5%',
      desc: 'Buy Data and get up to 5% Cashback',
      route: 'data' as SubRoute,
    },
    {
      title: 'MTN/Airtel Data',
      rate: '+Up to 3.5%',
      desc: 'Buy Data and get up to 3.5% Cashback',
      route: 'data' as SubRoute,
    },
  ];

  return (
    <div className="pb-6">
      {/* Top Emerald-Dark Gradient Header */}
      <div
        className="px-4 pt-4 pb-5"
        style={{
          background: 'linear-gradient(180deg, #1E3E31 0%, #161819 100%)',
        }}
      >
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-extrabold text-white">Rewards</h1>
          <button
            type="button"
            onClick={() => setShowEarnedPopup(true)}
            aria-label="Reward summary"
            className="p-2 rounded-full border border-white/25 text-white hover:bg-white/10"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setShowEarnedPopup(true)}
            className="text-left"
          >
            <div className="flex items-center gap-1 text-xs text-zinc-300">
              <span>Cashback</span>
              <HelpCircle className="w-3.5 h-3.5 text-zinc-400" />
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-amber-400 text-[#1C1606] font-extrabold text-[11px] flex items-center justify-center">
                ₦
              </span>
              <span className="text-2xl font-extrabold text-white tabular-nums">
                {formatNaira(userState.balances.cashback)}
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setShowEarnedPopup(true)}
            className="text-left pl-2"
          >
            <div className="flex items-center gap-2 text-xs text-zinc-300">
              <span>Voucher</span>
              <span className="rounded-full bg-[#245A44] text-[#00D67D] font-bold px-2 py-0.5 text-[10px] tabular-nums">
                ₦{totalVoucherValue}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <Ticket className="w-5 h-5 text-zinc-200" />
              <span className="text-2xl font-extrabold text-white tabular-nums">
                {activeVouchers.length}
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </div>
          </button>
        </div>

        {/* 3 Action Tiles */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClaimFridayBonus();
              setBannerToast('Friday Bonus checked! +₦20 demo cashback credited.');
              setTimeout(() => setBannerToast(null), 3000);
            }}
            className="rounded-2xl bg-[#252729] hover:bg-[#2E3033] p-3 flex flex-col items-center gap-2 transition"
          >
            <span className="w-11 h-11 rounded-xl bg-[#153528] text-[#00D67D] flex items-center justify-center">
              <Gift className="w-6 h-6" />
            </span>
            <span className="text-xs font-medium text-zinc-200">Friday Bonus</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBannerToast('Referral link copied (Simulated): https://opay.sim/ref/DANIEL');
              setTimeout(() => setBannerToast(null), 3000);
            }}
            className="relative rounded-2xl bg-[#252729] hover:bg-[#2E3033] p-3 flex flex-col items-center gap-2 transition"
          >
            <span className="absolute -top-2 right-1 rounded-full bg-[#388E68] text-white text-[10px] font-bold px-2 py-0.5">
              ₦7,200
            </span>
            <span className="w-11 h-11 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center">
              <Users className="w-6 h-6" />
            </span>
            <span className="text-xs font-medium text-zinc-200">Refer Friends</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBannerToast('Play4aChild educational charity simulation recorded.');
              setTimeout(() => setBannerToast(null), 3000);
            }}
            className="rounded-2xl bg-[#252729] hover:bg-[#2E3033] p-3 flex flex-col items-center gap-2 transition"
          >
            <span className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <HeartHandshake className="w-6 h-6" />
            </span>
            <span className="text-xs font-medium text-zinc-200">Play4aChild</span>
          </button>
        </div>
      </div>

      <div className="px-3.5 space-y-4">
        {bannerToast && (
          <div className="rounded-xl bg-[#153528] border border-[#00D67D]/40 px-3.5 py-2.5 text-xs font-medium text-emerald-200">
            {bannerToast}
          </div>
        )}

        {/* Hot Vouchers */}
        <section>
          <div className="flex items-center gap-2 mb-2.5 px-1">
            <h2 className="text-sm font-bold text-white">Hot Vouchers</h2>
            <Ticket className="w-4 h-4 text-[#00D67D]" />
          </div>

          <div className="rounded-2xl bg-[#222325] p-3.5">
            <div className="flex items-center gap-5 border-b border-white/5 pb-2.5 text-sm">
              {(['Data', 'Betting', 'Electricity', 'TV'] as const).map((tab) => {
                const active = voucherTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setVoucherTab(tab)}
                    className={`relative pb-1 font-semibold transition ${
                      active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {tab}
                    {active && (
                      <span className="absolute left-0 right-0 -bottom-2.5 h-1 rounded-full bg-[#00D67D]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-3.5 space-y-2.5">
              {filteredVouchers.length === 0 ? (
                <p className="text-xs text-zinc-400 py-4 text-center">
                  All {voucherTab} vouchers used! Earn more via transactions.
                </p>
              ) : (
                filteredVouchers.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center rounded-xl bg-[#1C2722] border border-[#00D67D]/15 overflow-hidden"
                  >
                    <div className="w-20 py-4 flex items-center justify-center border-r border-dashed border-white/10">
                      <span className="text-base font-extrabold text-white tabular-nums">
                        ₦{v.amount}
                      </span>
                    </div>
                    <div className="flex-1 px-3 py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-white">{v.title}</p>
                        <p className="text-[11px] text-zinc-400 tabular-nums">
                          ₦{v.minSpend.toLocaleString()} min. spend
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUseVoucher(v)}
                        className="rounded-full bg-[#00D67D] px-4 py-1.5 text-xs font-extrabold text-[#0B1711] hover:brightness-105"
                      >
                        Use
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Daily Bonus */}
        <section>
          <h2 className="text-sm font-bold text-white mb-2.5 px-1">Daily Bonus</h2>
          <div className="rounded-2xl bg-[#222325] p-3.5 space-y-3.5">
            {dailyOffers.slice(0, 3).map((offer) => (
              <div
                key={offer.title}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#153528] text-[#00D67D] flex items-center justify-center shrink-0">
                    <Coins className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-white truncate">
                        {offer.title}
                      </p>
                      <span className="text-xs font-semibold text-[#00D67D] whitespace-nowrap">
                        {offer.rate}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 truncate">{offer.desc}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSub(offer.route)}
                  className="rounded-full bg-[#00D67D] px-4 py-1.5 text-xs font-extrabold text-[#0B1711] shrink-0"
                >
                  Go
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() => setShowAllDailySheet(true)}
              className="w-full pt-2 border-t border-white/5 flex items-center justify-center gap-1 text-xs font-semibold text-zinc-300 hover:text-white"
            >
              <span>View All</span>
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Referral Promo Card */}
        <div className="rounded-2xl bg-gradient-to-r from-[#F9DCDC] to-[#F6E6E6] p-4 text-[#1E1E1E] flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold leading-snug">
              Get your friends in and win up to
            </p>
            <p className="text-xl font-extrabold text-rose-500 mt-0.5">
              ₦7,200 CASH!
            </p>
            <button
              type="button"
              onClick={() => {
                setBannerToast('Referral invite shared (Simulated).');
                setTimeout(() => setBannerToast(null), 2500);
              }}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-4 py-1.5 text-xs font-bold text-white"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Now</span>
            </button>
          </div>
          <div className="w-16 h-16 rounded-2xl bg-white/70 flex items-center justify-center text-[#00B86B] font-extrabold text-2xl shrink-0">
            ₦
          </div>
        </div>
      </div>

      {/* Congratulations Popup (IMG_2333) */}
      {showEarnedPopup && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#1D2521] border border-white/10 p-5 text-white shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowEarnedPopup(false)}
              aria-label="Close rewards summary"
              className="absolute top-4 right-4 p-1.5 rounded-full text-zinc-400 hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-center text-xl font-bold mt-2">
              Congratulations
            </h3>
            <p className="text-center text-xs text-zinc-300 mt-1">
              You have earned
            </p>

            <div className="mt-4 space-y-2.5">
              {[
                {label: 'MTN/Airtel Airtime', pts: '+5'},
                {label: 'Glo Airtime', pts: '+5'},
                {label: 'MTN/Airtel Data', pts: '+4.14'},
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-xl bg-[#131C18] px-3.5 py-3"
                >
                  <div className="flex items-center gap-2.5">
                    <Coins className="w-5 h-5 text-[#00D67D]" />
                    <span className="text-sm font-semibold">{item.label}</span>
                  </div>
                  <span className="text-sm font-bold text-[#00D67D] tabular-nums">
                    {item.pts}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowEarnedPopup(false)}
              className="mt-5 w-full h-11 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* Daily Bonus View All Sheet (IMG_2336) */}
      {showAllDailySheet && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#222325] p-5 text-white max-h-[82vh] overflow-y-auto">
            <div className="w-10 h-1 bg-zinc-600 rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold">Daily Bonus</h3>
              <button
                type="button"
                onClick={() => setShowAllDailySheet(false)}
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-4">
              {dailyOffers.map((offer) => (
                <div
                  key={offer.title}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#153528] text-[#00D67D] flex items-center justify-center shrink-0">
                      <Coins className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold truncate">{offer.title}</p>
                        <span className="text-xs font-semibold text-[#00D67D] whitespace-nowrap">
                          {offer.rate}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 truncate">{offer.desc}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllDailySheet(false);
                      onNavigateSub(offer.route);
                    }}
                    className="rounded-full bg-[#00D67D] px-4 py-1.5 text-xs font-extrabold text-[#0B1711] shrink-0"
                  >
                    Go
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
