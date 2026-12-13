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
  const [voucherTab, setVoucherTab] = useState<
    'Airtime' | 'Data' | 'Betting' | 'Electricity' | 'TV'
  >('Airtime');
  const [showEarnedPopup, setShowEarnedPopup] = useState(false);
  const [showAllDailySheet, setShowAllDailySheet] = useState(false);
  const [bannerToast, setBannerToast] = useState<string | null>(null);

  const activeVouchers = userState.vouchers.filter((v) => !v.used);
  const filteredVouchers =
    voucherTab === 'Airtime'
      ? []
      : activeVouchers.filter((v) => v.category === voucherTab);
  const totalVoucherValue = activeVouchers.reduce((sum, v) => sum + v.amount, 0);

  const airtimePromoVouchers = [
    {id: 'air-99', amount: 99, title: 'Airtime Voucher', minSpend: 200},
    {id: 'air-49a', amount: 49, title: 'Airtime Voucher', minSpend: 50},
    {id: 'air-49b', amount: 49, title: 'Airtime Voucher', minSpend: 100},
  ];

  const dailyOffers = [
    {
      title: 'Airtime recharge',
      rate: '+100',
      desc: 'Airtime top-up above ₦100 (registered number only)',
      route: 'airtime' as SubRoute,
    },
    {
      title: 'Data payment',
      rate: '+100',
      desc: 'Data purchase above ₦100 (registered number only)',
      route: 'data' as SubRoute,
    },
    {
      title: 'Glo Airtime',
      rate: '+Up to 6%',
      desc: 'Buy Airtime and get up to 6% Cashback',
      route: 'airtime' as SubRoute,
    },
    {
      title: 'MTN/Airtel Data',
      rate: '+Up to 3.5%',
      desc: 'Buy Data and get up to 3.5% Cashback',
      route: 'data' as SubRoute,
    },
  ];

  return (
    <div className="pb-6 bg-[#F4F5F7] text-[#111827] min-h-full">
      {/* Top Mint-to-Light Gradient Header */}
      <div className="px-4 pt-4 pb-5 mint-fade-header">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-extrabold text-[#111827]">Rewards</h1>
          <button
            type="button"
            onClick={() => setShowEarnedPopup(true)}
            aria-label="Reward summary"
            className="p-2 rounded-full border border-zinc-300/70 bg-white/70 text-[#111827] hover:bg-white"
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
            <div className="flex items-center gap-1 text-xs text-zinc-600 font-medium">
              <span>Cashback</span>
              <HelpCircle className="w-3.5 h-3.5 text-zinc-400" />
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-amber-400 text-[#1C1606] font-extrabold text-[11px] flex items-center justify-center shadow-xs">
                ₦
              </span>
              <span className="text-2xl font-extrabold text-[#111827] tabular-nums">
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
            <div className="flex items-center gap-2 text-xs text-zinc-600 font-medium">
              <span>Voucher</span>
              <span className="rounded-full bg-[#D1FAE5] text-[#008A54] font-bold px-2 py-0.5 text-[10px] tabular-nums">
                ₦{totalVoucherValue}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <Ticket className="w-5 h-5 text-[#111827]" />
              <span className="text-2xl font-extrabold text-[#111827] tabular-nums">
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
              setBannerToast('Friday Bonus checked! +₦20 cashback credited.');
              setTimeout(() => setBannerToast(null), 3000);
            }}
            className="rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3 flex flex-col items-center gap-2 transition"
          >
            <span className="w-10 h-10 rounded-xl bg-[#E7FBF2] text-[#00B875] flex items-center justify-center">
              <Gift className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold text-[#111827]">
              Friday Bonus
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBannerToast(
                `Referral link copied: https://opay.ng/ref/${userState.profile.nickname}`
              );
              setTimeout(() => setBannerToast(null), 3000);
            }}
            className="relative rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3 flex flex-col items-center gap-2 transition"
          >
            <span className="absolute -top-2 right-1.5 rounded-full bg-[#00B875] text-white text-[10px] font-bold px-2 py-0.5 shadow-xs">
              ₦7,200
            </span>
            <span className="w-10 h-10 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold text-[#111827]">
              Refer Friends
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBannerToast('Play4aChild charity donation recorded.');
              setTimeout(() => setBannerToast(null), 3000);
            }}
            className="rounded-2xl bg-white hover:bg-zinc-50 shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3 flex flex-col items-center gap-2 transition"
          >
            <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center">
              <HeartHandshake className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold text-[#111827]">
              Play4aChild
            </span>
          </button>
        </div>
      </div>

      <div className="px-3.5 space-y-4">
        {bannerToast && (
          <div className="rounded-xl bg-[#E7FBF2] border border-[#00B875]/30 px-3.5 py-2.5 text-xs font-semibold text-[#008A54]">
            {bannerToast}
          </div>
        )}

        {/* Hot Vouchers */}
        <section className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5">
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-[15px] font-extrabold text-[#111827]">
              Hot Vouchers
            </h2>
            <span className="rounded bg-[#E7FBF2] text-[#00B875] text-[10px] font-extrabold px-1.5 py-0.5">
              IN
            </span>
          </div>

          <div className="flex items-center gap-4 border-b border-zinc-100 pb-2 text-xs overflow-x-auto no-scrollbar">
            {(['Airtime', 'Data', 'Betting', 'Electricity', 'TV'] as const).map(
              (tab) => {
                const active = voucherTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setVoucherTab(tab)}
                    className={`relative pb-1.5 font-semibold whitespace-nowrap transition ${
                      active
                        ? 'text-[#111827] font-bold'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    {tab}
                    {active && (
                      <span className="absolute left-0 right-0 -bottom-2 h-1 rounded-full bg-[#00B875]" />
                    )}
                  </button>
                );
              }
            )}
          </div>

          {voucherTab === 'Airtime' ? (
            <div className="mt-3.5 flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {airtimePromoVouchers.map((v) => (
                <div
                  key={v.id}
                  className="min-w-[124px] rounded-xl bg-[#EFFBF6] border border-[#D4F3E5] p-3 flex flex-col items-center text-center shrink-0"
                >
                  <span className="text-lg font-extrabold text-[#008A54] tabular-nums">
                    ₦{v.amount}
                  </span>
                  <span className="text-[11px] font-bold text-[#111827] mt-0.5">
                    {v.title}
                  </span>
                  <span className="text-[10px] text-zinc-500 mt-1 tabular-nums">
                    ₦{v.minSpend} available
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateSub('airtime')}
                    className="mt-2.5 w-full rounded-full bg-[#18181B] py-1 text-[11px] font-bold text-white hover:opacity-90"
                  >
                    Use
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-3.5 space-y-2.5">
              {filteredVouchers.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">
                  All {voucherTab} vouchers used! Earn more via transactions.
                </p>
              ) : (
                filteredVouchers.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center rounded-xl bg-[#EFFBF6] border border-[#D4F3E5] overflow-hidden"
                  >
                    <div className="w-20 py-4 flex items-center justify-center border-r border-dashed border-[#00B875]/25">
                      <span className="text-base font-extrabold text-[#008A54] tabular-nums">
                        ₦{v.amount}
                      </span>
                    </div>
                    <div className="flex-1 px-3 py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#111827]">
                          {v.title}
                        </p>
                        <p className="text-[11px] text-zinc-500 tabular-nums">
                          ₦{v.minSpend.toLocaleString()} min. spend
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUseVoucher(v)}
                        className="rounded-full bg-[#18181B] px-4 py-1.5 text-xs font-bold text-white hover:opacity-90"
                      >
                        Use
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {/* Daily Bonus */}
        <section className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 space-y-3.5">
          <h2 className="text-[15px] font-extrabold text-[#111827]">
            Daily Bonus
          </h2>

          {dailyOffers.slice(0, 2).map((offer) => (
            <div
              key={offer.title}
              className="flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#EFFBF6] text-[#00B875] flex items-center justify-center shrink-0">
                  <Coins className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-bold text-[#111827] truncate">
                      {offer.title}
                    </p>
                    <span className="text-xs font-bold text-amber-500 whitespace-nowrap">
                      {offer.rate}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 truncate">{offer.desc}</p>
                  <p className="text-[10px] text-amber-600 font-medium mt-0.5">
                    Expire in 2 days
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSub(offer.route)}
                className="rounded-full bg-[#00B875] px-4 py-1.5 text-xs font-bold text-white shrink-0"
              >
                Go
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setShowAllDailySheet(true)}
            className="w-full pt-2 border-t border-zinc-100 flex items-center justify-center gap-1 text-xs font-semibold text-zinc-500 hover:text-[#111827]"
          >
            <span>View All</span>
            <ChevronDown className="w-4 h-4" />
          </button>
        </section>

        {/* Referral Promo Card */}
        <div className="rounded-2xl bg-gradient-to-r from-[#FDECEC] to-[#FFF3F3] border border-rose-100 p-4 text-[#1E1E1E] flex items-center justify-between gap-3">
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
          <div className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center text-[#00B875] font-extrabold text-2xl shrink-0 shadow-xs">
            ₦
          </div>
        </div>
      </div>

      {/* Congratulations Popup */}
      {showEarnedPopup && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border border-zinc-200 p-5 text-[#111827] shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowEarnedPopup(false)}
              aria-label="Close rewards summary"
              className="absolute top-4 right-4 p-1.5 rounded-full text-zinc-400 hover:bg-zinc-100"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-center text-xl font-bold mt-2">
              Congratulations
            </h3>
            <p className="text-center text-xs text-zinc-500 mt-1">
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
                  className="flex items-center justify-between rounded-xl bg-[#F4F6F8] px-3.5 py-3"
                >
                  <div className="flex items-center gap-2.5">
                    <Coins className="w-5 h-5 text-[#00B875]" />
                    <span className="text-sm font-semibold">{item.label}</span>
                  </div>
                  <span className="text-sm font-bold text-[#00B875] tabular-nums">
                    {item.pts}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowEarnedPopup(false)}
              className="mt-5 w-full h-11 rounded-full bg-[#00B875] text-white font-bold text-sm"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* Daily Bonus View All Sheet */}
      {showAllDailySheet && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 text-[#111827] max-h-[82vh] overflow-y-auto shadow-2xl">
            <div className="w-10 h-1 bg-zinc-200 rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold">Daily Bonus</h3>
              <button
                type="button"
                onClick={() => setShowAllDailySheet(false)}
                className="p-1.5 rounded-full hover:bg-zinc-100"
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
                    <div className="w-10 h-10 rounded-xl bg-[#EFFBF6] text-[#00B875] flex items-center justify-center shrink-0">
                      <Coins className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold truncate">{offer.title}</p>
                        <span className="text-xs font-semibold text-[#00B875] whitespace-nowrap">
                          {offer.rate}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 truncate">{offer.desc}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllDailySheet(false);
                      onNavigateSub(offer.route);
                    }}
                    className="rounded-full bg-[#00B875] px-4 py-1.5 text-xs font-bold text-white shrink-0"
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
