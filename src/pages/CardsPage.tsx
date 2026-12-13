import React, {useState} from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Copy,
  CreditCard,
  Eye,
  FileWarning,
  Gift,
  Globe,
  Lock,
  Palette,
  Settings,
  Shield,
  Sparkles,
  Store,
  Wallet,
  X,
} from 'lucide-react';
import {CardState, PersistedUserState, SubRoute} from '../types/opay';
import {formatNaira} from '../utils/format';
import {OPayWordmark} from '../components/OPayLogo';

interface CardsPageProps {
  userState: PersistedUserState;
  onUpdateCards: (next: CardState) => Promise<void>;
  onNavigateSub: (route: SubRoute) => void;
}

export const CardsPage: React.FC<CardsPageProps> = ({
  userState,
  onUpdateCards,
  onNavigateSub,
}) => {
  const [tab, setTab] = useState<'virtual' | 'physical'>('virtual');
  const [showManageControls, setShowManageControls] = useState(false);
  const [showFullDetails, setShowFullDetails] = useState(false);
  const [activeSheet, setActiveSheet] = useState<
    null | 'details' | 'settings' | 'customize' | 'qa' | 'order'
  >(null);
  const [toast, setToast] = useState<string | null>(null);

  const cards = userState.cards;
  const maskedNumber = `${cards.virtualCardNumber.slice(0, 6)}******${cards.virtualCardNumber.slice(-4)}`;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  return (
    <div className="px-3.5 pt-3 pb-6 space-y-4 bg-[#F4F5F7] text-[#111827] min-h-full">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-[#111827]">Cards</h1>
        <button
          type="button"
          onClick={() => setActiveSheet('qa')}
          className="text-sm font-semibold text-[#00B875]"
        >
          Q&amp;A
        </button>
      </header>

      {/* Virtual / Physical Tab Switch matching video order */}
      <div className="flex items-center justify-center gap-10 border-b border-zinc-200/80 pb-2">
        <button
          type="button"
          onClick={() => setTab('virtual')}
          className={`relative pb-1.5 text-sm font-bold transition ${
            tab === 'virtual' ? 'text-[#111827]' : 'text-zinc-400'
          }`}
        >
          Virtual Card
          {tab === 'virtual' && (
            <span className="block h-1 w-8 mx-auto mt-1 rounded-full bg-[#00B875]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab('physical')}
          className={`relative pb-1.5 text-sm font-bold transition ${
            tab === 'physical' ? 'text-[#111827]' : 'text-zinc-400'
          }`}
        >
          <span className="absolute -top-3.5 -right-3 rounded-full bg-rose-500 text-white text-[9px] font-extrabold px-1.5 py-0.5">
            30% OFF
          </span>
          Physical Card
          {tab === 'physical' && (
            <span className="block h-1 w-8 mx-auto mt-1 rounded-full bg-[#00B875]" />
          )}
        </button>
      </div>

      {toast && (
        <div className="rounded-xl bg-[#E7FBF2] border border-[#00B875]/30 px-3.5 py-2 text-xs font-semibold text-[#008A54]">
          {toast}
        </div>
      )}

      {tab === 'virtual' ? (
        <div className="space-y-4">
          {/* Festive Christmas Together Card Showcase matching video */}
          <div className="rounded-3xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
            <div
              className={`rounded-2xl p-4 text-white shadow-md relative overflow-hidden aspect-[1.68/1] flex flex-col justify-between transition ${
                cards.virtualCardFrozen ? 'opacity-65 grayscale' : ''
              }`}
              style={{
                background:
                  cards.physicalCardDesign === 'Midnight Verve'
                    ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                    : cards.physicalCardDesign === 'Emerald Minimal'
                      ? 'linear-gradient(135deg, #00B875 0%, #059669 100%)'
                      : 'linear-gradient(135deg, #B91C1C 0%, #DC2626 48%, #047857 100%)',
              }}
            >
              {/* Decorative Festive Sparkles */}
              <svg
                viewBox="0 0 320 190"
                className="absolute inset-0 w-full h-full pointer-events-none opacity-30"
                aria-hidden="true"
              >
                <circle cx="45" cy="40" r="18" fill="#FDE68A" />
                <circle cx="275" cy="36" r="10" fill="#A7F3D0" />
                <path
                  d="M255 160 L275 90 L295 160 Z"
                  fill="#064E3B"
                />
                <circle cx="275" cy="88" r="5" fill="#FBBF24" />
              </svg>

              <div className="relative z-10 flex items-center justify-between">
                <OPayWordmark size="sm" lightText />
                {cards.virtualCardFrozen && (
                  <span className="rounded-full bg-black/40 px-2.5 py-0.5 text-[10px] font-bold">
                    FROZEN
                  </span>
                )}
              </div>

              {showFullDetails && (
                <div className="relative z-10 font-mono text-sm space-y-0.5 bg-black/30 rounded-xl p-2.5 backdrop-blur-xs">
                  <p className="tracking-widest font-bold">
                    {cards.virtualCardNumber.replace(/(.{4})/g, '$1 ').trim()}
                  </p>
                  <p className="text-xs">
                    EXP: {cards.virtualCardExpiry} · CVV: {cards.virtualCardCvv}
                  </p>
                </div>
              )}

              <div className="relative z-10 flex items-center justify-between">
                <span className="text-xs font-semibold text-white/95">
                  Virtual Card
                </span>
                <span className="text-lg font-extrabold tracking-tight">
                  Verve
                </span>
              </div>
            </div>

            <p className="mt-2 text-center text-[11px] font-semibold text-[#00B875]">
              Available till Dec 31, 2026
            </p>

            {/* Christmas Together Card Details Card */}
            <div className="mt-3 rounded-2xl bg-[#F9FAFB] border border-zinc-100 p-3.5 space-y-3.5">
              <div className="text-center">
                <span className="inline-block rounded-lg bg-[#E7FBF2] px-3 py-1 text-xs font-extrabold text-[#111827]">
                  Christmas Together Card
                </span>
              </div>

              {[
                {
                  icon: <Sparkles className="w-4 h-4 text-amber-500" />,
                  title: 'Made for Together Moments',
                  desc: (
                    <>
                      Get the Christmas Together Card instantly &mdash;{' '}
                      <strong className="text-[#00B875]">Apply Till Dec 31, 2026</strong>
                    </>
                  ),
                },
                {
                  icon: <Globe className="w-4 h-4 text-[#00B875]" />,
                  title: 'Accepted at 40K+ Online Merchants',
                  desc: (
                    <>
                      Including{' '}
                      <strong className="text-[#00B875]">
                        GooglePlay, Netflix, Glovo, Shein, Jumia, Konga
                      </strong>
                      , and more!
                    </>
                  ),
                },
                {
                  icon: <Gift className="w-4 h-4 text-rose-500" />,
                  title: 'Up to 15% cashback',
                  desc: 'Earn cashback on card transactions at GooglePlay till Dec 31, 2026',
                },
                {
                  icon: <Wallet className="w-4 h-4 text-amber-600" />,
                  title: 'NO maintenance fee',
                  desc: (
                    <>
                      Free &amp; switch your{' '}
                      <strong className="text-[#00B875]">favorite card design</strong>{' '}
                      anytime
                    </>
                  ),
                },
                {
                  icon: <Shield className="w-4 h-4 text-[#00B875]" />,
                  title: 'Safe & Secure',
                  desc: 'CBN licensed, NDIC Insured',
                },
              ].map((feat) => (
                <div key={feat.title} className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-xl bg-white shadow-xs flex items-center justify-center shrink-0">
                    {feat.icon}
                  </span>
                  <div>
                    <h3 className="text-[13px] font-bold text-[#111827]">
                      {feat.title}
                    </h3>
                    <p className="text-[11px] text-zinc-500 leading-relaxed mt-0.5">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowManageControls((v) => !v)}
              className="mt-4 w-full h-12 rounded-full bg-[#00B875] hover:brightness-105 text-white font-extrabold text-sm transition"
            >
              {showManageControls ? 'Hide Card Controls' : 'Get It Now'}
            </button>
          </div>

          {/* Interactive Virtual Card Management Panel */}
          {showManageControls && (
            <div className="space-y-3">
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowFullDetails((s) => !s)}
                  className="inline-flex items-center gap-2 rounded-full bg-white shadow-xs px-4 py-1.5 text-xs font-semibold text-[#111827] tabular-nums"
                >
                  <span>{maskedNumber}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                </button>
              </div>

              <div className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4 grid grid-cols-3 gap-y-5 gap-x-2">
                {[
                  {
                    label: 'Details',
                    icon: <Eye className="w-4 h-4 text-[#00B875]" />,
                    onClick: () => setActiveSheet('details'),
                  },
                  {
                    label: 'Card Settings',
                    icon: <Settings className="w-4 h-4 text-[#00B875]" />,
                    onClick: () => setActiveSheet('settings'),
                  },
                  {
                    label: 'Manage Dispute',
                    icon: <FileWarning className="w-4 h-4 text-[#00B875]" />,
                    onClick: () =>
                      showToast('No open card disputes.'),
                  },
                  {
                    label: 'Customize Card',
                    badge: 'New',
                    icon: <Palette className="w-4 h-4 text-[#00B875]" />,
                    onClick: () => setActiveSheet('customize'),
                  },
                  {
                    label: 'Online Merchant',
                    badge: 'New',
                    icon: <Store className="w-4 h-4 text-[#00B875]" />,
                    onClick: async () => {
                      await onUpdateCards({
                        ...cards,
                        onlineMerchantsEnabled: !cards.onlineMerchantsEnabled,
                      });
                      showToast(
                        `Online Merchants ${
                          !cards.onlineMerchantsEnabled ? 'Enabled' : 'Paused'
                        }`
                      );
                    },
                  },
                  {
                    label: 'Transactions',
                    icon: <CreditCard className="w-4 h-4 text-[#00B875]" />,
                    onClick: () => onNavigateSub('transactions'),
                  },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onClick}
                    className="relative flex flex-col items-center gap-1.5 text-center"
                  >
                    {item.badge && (
                      <span className="absolute -top-1 right-2 rounded-full bg-rose-500 text-white text-[9px] font-bold px-1.5">
                        {item.badge}
                      </span>
                    )}
                    <span className="w-11 h-11 rounded-full bg-[#E7FBF2] flex items-center justify-center">
                      {item.icon}
                    </span>
                    <span className="text-[11px] font-medium text-[#111827] leading-tight">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Physical Card View */
        <div className="space-y-4">
          <div className="rounded-3xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-4">
            <div className="text-center mb-3">
              <span className="inline-block rounded-full bg-[#E7FBF2] text-[#008A54] text-xs font-bold px-3.5 py-1">
                OPay Verve Classic
              </span>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-[#F8FAFC] to-[#E2E8F0] dark:from-[#1E2430] dark:to-[#131720] p-4 text-[#111827] shadow-sm border border-zinc-200 relative overflow-hidden aspect-[1.6/1] flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <OPayWordmark size="sm" />
                <div className="text-right">
                  <span className="text-base font-extrabold text-[#1B1464]">
                    Verve
                  </span>
                  <p className="text-[8px] font-bold tracking-widest text-zinc-500">
                    DEBIT
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 my-1">
                <div className="w-9 h-7 rounded bg-gradient-to-br from-amber-300 to-amber-500 border border-amber-700/30" />
              </div>

              <svg
                viewBox="0 0 300 60"
                className="w-full h-14 -mb-4"
                aria-hidden="true"
              >
                <path
                  d="M0 55 L40 35 L80 55 M110 55 L110 15 L140 15 L140 55 M170 55 L215 18 L260 55"
                  stroke="#00B875"
                  strokeWidth="2.5"
                  fill="none"
                />
                <rect x="0" y="54" width="300" height="6" fill="#1B1464" />
              </svg>
            </div>

            <div className="mt-5 space-y-4">
              {[
                {
                  icon: <CreditCard className="w-4 h-4 text-[#00B875]" />,
                  title: 'Free Application and Usage',
                  desc: 'Free application and Zero maintenance fees',
                },
                {
                  icon: <Globe className="w-4 h-4 text-[#00B875]" />,
                  title: 'Works Everywhere',
                  desc: 'Accepted globally for online payments, POS, and ATM transactions, including Google Play, Netflix, SHEIN and more',
                },
                {
                  icon: <Wallet className="w-4 h-4 text-[#00B875]" />,
                  title: 'Up to 15% Cashback',
                  desc: 'Earn cashback on card transactions at GooglePlay till Dec 31, 2026',
                },
                {
                  icon: <Shield className="w-4 h-4 text-[#00B875]" />,
                  title: 'Maximum Security',
                  desc: 'CBN licensed, NDIC Insured',
                },
              ].map((feat) => (
                <div key={feat.title} className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#E7FBF2] flex items-center justify-center shrink-0">
                    {feat.icon}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[#111827]">
                      {feat.title}
                    </h3>
                    <p className="text-xs text-zinc-500 leading-relaxed mt-0.5">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-center text-xs text-zinc-600">
              30% Discount expires in{' '}
              <strong className="text-[#00B875]">23 Days 16 h</strong>
            </div>
            <button
              type="button"
              onClick={() => setActiveSheet('order')}
              className="w-full h-12 rounded-full bg-[#00B875] text-white font-extrabold text-sm flex items-center justify-center gap-2 hover:brightness-105 transition"
            >
              <span>
                {cards.physicalCardOrdered
                  ? 'Physical Card Ordered (Simulated)'
                  : 'Get It Now'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Card Detail / Settings / Customize / Order Modals */}
      {activeSheet && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-zinc-200 p-5 text-[#111827] shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold capitalize">
                {activeSheet === 'qa'
                  ? 'OPay Cards Q&A'
                  : activeSheet === 'order'
                    ? 'Order Physical Verve Card'
                    : `Virtual Card ${activeSheet}`}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="p-1.5 rounded-full hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeSheet === 'details' && (
              <div className="space-y-3 text-sm">
                <div className="rounded-xl bg-[#F4F6F8] p-3.5 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Card Number</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(cards.virtualCardNumber);
                        showToast('Simulated card number copied.');
                      }}
                      className="font-mono font-bold inline-flex items-center gap-1.5"
                    >
                      <span>{cards.virtualCardNumber}</span>
                      <Copy className="w-3.5 h-3.5 text-[#00B875]" />
                    </button>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Expiry Date</span>
                    <span className="font-mono font-bold">
                      {cards.virtualCardExpiry}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">CVV</span>
                    <span className="font-mono font-bold">
                      {cards.virtualCardCvv}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Daily Limit</span>
                    <span className="font-bold tabular-nums">
                      {formatNaira(cards.virtualCardLimit)}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-amber-700">
                  Simulated educational card credentials. Not valid for real purchases.
                </p>
              </div>
            )}

            {activeSheet === 'settings' && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCards({
                      ...cards,
                      virtualCardFrozen: !cards.virtualCardFrozen,
                    })
                  }
                  className="w-full flex items-center justify-between rounded-xl bg-[#F4F6F8] px-4 py-3"
                >
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Lock className="w-4 h-4 text-[#00B875]" />
                    Freeze Virtual Card
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      cards.virtualCardFrozen ? 'text-rose-500' : 'text-zinc-500'
                    }`}
                  >
                    {cards.virtualCardFrozen ? 'ON' : 'OFF'}
                  </span>
                </button>

                <div className="rounded-xl bg-[#F4F6F8] px-4 py-3">
                  <div className="flex justify-between text-xs mb-2">
                    <span className="text-zinc-600">Daily Spending Limit</span>
                    <span className="font-bold text-[#00B875] tabular-nums">
                      {formatNaira(cards.virtualCardLimit)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10000}
                    max={500000}
                    step={10000}
                    value={cards.virtualCardLimit}
                    onChange={(e) =>
                      onUpdateCards({
                        ...cards,
                        virtualCardLimit: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#00B875]"
                  />
                </div>
              </div>
            )}

            {activeSheet === 'customize' && (
              <div className="space-y-2.5">
                {(['Classic Bridge', 'Emerald Minimal', 'Midnight Verve'] as const).map(
                  (design) => (
                    <button
                      key={design}
                      type="button"
                      onClick={async () => {
                        await onUpdateCards({...cards, physicalCardDesign: design});
                        setActiveSheet(null);
                        showToast(`Card theme updated to ${design}`);
                      }}
                      className={`w-full flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold ${
                        cards.physicalCardDesign === design
                          ? 'bg-[#E7FBF2] border border-[#00B875] text-[#008A54]'
                          : 'bg-[#F4F6F8]'
                      }`}
                    >
                      <span>{design}</span>
                      {cards.physicalCardDesign === design && (
                        <CheckCircle2 className="w-4 h-4 text-[#00B875]" />
                      )}
                    </button>
                  )
                )}
              </div>
            )}

            {activeSheet === 'order' && (
              <div className="space-y-3 text-xs text-zinc-600">
                <p>
                  Confirm your delivery address:{' '}
                  <strong className="text-[#111827]">{userState.profile.address}</strong>
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateCards({...cards, physicalCardOrdered: true});
                    setActiveSheet(null);
                    showToast('OPay Verve Card order submitted!');
                  }}
                  className="w-full h-11 rounded-full bg-[#00B875] text-white font-bold text-sm"
                >
                  Confirm Card Request (₦0 Fee)
                </button>
              </div>
            )}

            {activeSheet === 'qa' && (
              <p className="text-xs text-zinc-600 leading-relaxed">
                OPay Virtual &amp; Physical Verve cards feature card controls,
                freeze states, spending limits, and secure masked PAN handling.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
