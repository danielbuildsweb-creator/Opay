import React, {useState} from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileWarning,
  Globe,
  Lock,
  Palette,
  Settings,
  Shield,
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
  const [tab, setTab] = useState<'physical' | 'virtual'>('physical');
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
    <div className="px-3.5 pt-3 pb-6 space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-white">OPay Cards</h1>
        <button
          type="button"
          onClick={() => setActiveSheet('qa')}
          className="text-sm font-semibold text-[#00D67D]"
        >
          Q&amp;A
        </button>
      </header>

      {/* Physical / Virtual Tab Switch */}
      <div className="flex items-center justify-center gap-8 border-b border-white/5 pb-2">
        <button
          type="button"
          onClick={() => setTab('physical')}
          className={`relative pb-1.5 text-sm font-bold transition ${
            tab === 'physical' ? 'text-white' : 'text-zinc-400'
          }`}
        >
          <span className="absolute -top-3.5 right-0 rounded-full bg-rose-500 text-white text-[9px] font-extrabold px-1.5 py-0.5">
            30% OFF
          </span>
          Physical Card
          {tab === 'physical' && (
            <span className="block h-1 w-8 mx-auto mt-1 rounded-full bg-[#00D67D]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab('virtual')}
          className={`relative pb-1.5 text-sm font-bold transition ${
            tab === 'virtual' ? 'text-white' : 'text-zinc-400'
          }`}
        >
          Virtual Card
          {tab === 'virtual' && (
            <span className="block h-1 w-8 mx-auto mt-1 rounded-full bg-[#00D67D]" />
          )}
        </button>
      </div>

      {toast && (
        <div className="rounded-xl bg-[#153528] border border-[#00D67D]/40 px-3.5 py-2 text-xs text-emerald-200">
          {toast}
        </div>
      )}

      {tab === 'physical' ? (
        <div className="space-y-4">
          <div className="rounded-3xl bg-[#222325] p-4">
            <div className="text-center mb-3">
              <span className="inline-block rounded-full bg-[#153528] text-[#00D67D] text-xs font-bold px-3.5 py-1">
                OPay Verve Classic
              </span>
            </div>

            {/* White Lagos Bridge Verve Card Illustration */}
            <div className="rounded-2xl bg-gradient-to-br from-[#F8FAFC] to-[#E2E8F0] p-4 text-[#111827] shadow-lg relative overflow-hidden aspect-[1.6/1] flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-extrabold text-lg text-[#1B1464]">
                  <span className="w-5 h-5 rounded-full border-4 border-[#00B86B]" />
                  <span>Pay</span>
                </div>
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

              {/* Stylized SVG bridge skyline */}
              <svg
                viewBox="0 0 300 60"
                className="w-full h-14 -mb-4"
                aria-hidden="true"
              >
                <path
                  d="M0 55 L40 35 L80 55 M110 55 L110 15 L140 15 L140 55 M170 55 L215 18 L260 55"
                  stroke="#00B86B"
                  strokeWidth="2.5"
                  fill="none"
                />
                <rect x="0" y="54" width="300" height="6" fill="#1B1464" />
              </svg>
            </div>

            <div className="mt-5 space-y-4">
              {[
                {
                  icon: <CreditCard className="w-4 h-4 text-white" />,
                  title: 'Free Application and Usage',
                  desc: 'Free application and Zero maintenance fees',
                },
                {
                  icon: <Globe className="w-4 h-4 text-white" />,
                  title: 'Works Everywhere',
                  desc: 'Accepted globally for online payments, POS, and ATM transactions, including Google Play, Netflix, SHEIN and more',
                },
                {
                  icon: <Wallet className="w-4 h-4 text-white" />,
                  title: 'Up to 15% Cashback',
                  desc: 'Earn cashback on card transactions at GooglePlay till Dec 31, 2026',
                },
                {
                  icon: <Shield className="w-4 h-4 text-white" />,
                  title: 'Maximum Security',
                  desc: 'CBN licensed, NDIC Insured',
                },
              ].map((feat) => (
                <div key={feat.title} className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#2E3033] flex items-center justify-center shrink-0">
                    {feat.icon}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-white">{feat.title}</h3>
                    <p className="text-xs text-zinc-400 leading-relaxed mt-0.5">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-center text-xs text-zinc-300">
              30% Discount expires in{' '}
              <strong className="text-[#00D67D]">23 Days 16 h</strong>
            </div>
            <button
              type="button"
              onClick={() => setActiveSheet('order')}
              className="w-full h-12 rounded-full bg-[#00D67D] text-[#0B1711] font-extrabold text-sm flex items-center justify-center gap-2 hover:brightness-105 transition"
            >
              <span>
                {cards.physicalCardOrdered
                  ? 'Physical Card Ordered (Simulated)'
                  : 'Get It Now'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        /* Virtual Card View (IMG_2341) */
        <div className="space-y-4">
          <div
            className={`rounded-2xl p-5 text-white shadow-xl relative overflow-hidden aspect-[1.6/1] flex flex-col justify-between transition ${
              cards.virtualCardFrozen ? 'opacity-60 grayscale' : ''
            }`}
            style={{
              background:
                cards.physicalCardDesign === 'Midnight Verve'
                  ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                  : 'linear-gradient(135deg, #27DA91 0%, #0EAE6D 100%)',
            }}
          >
            <div className="flex items-center justify-between">
              <OPayWordmark size="sm" />
              {cards.virtualCardFrozen && (
                <span className="rounded-full bg-black/40 px-2.5 py-0.5 text-[10px] font-bold">
                  FROZEN
                </span>
              )}
            </div>

            {showFullDetails && (
              <div className="font-mono text-sm space-y-1 bg-black/25 rounded-xl p-2.5 backdrop-blur-sm">
                <p className="tracking-widest font-bold">
                  {cards.virtualCardNumber.replace(/(.{4})/g, '$1 ').trim()}
                </p>
                <p className="text-xs">
                  EXP: {cards.virtualCardExpiry} · CVV: {cards.virtualCardCvv}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Virtual Card</span>
              <span className="text-lg font-extrabold tracking-tight">Verve</span>
            </div>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setShowFullDetails((s) => !s)}
              className="inline-flex items-center gap-2 rounded-full bg-[#222325] px-4 py-1.5 text-xs font-semibold text-zinc-200 tabular-nums"
            >
              <span>{maskedNumber}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 6 Card Controls Grid */}
          <div className="rounded-2xl bg-[#222325] p-4 grid grid-cols-3 gap-y-5 gap-x-2">
            {[
              {
                label: 'Details',
                icon: <Eye className="w-4 h-4 text-white" />,
                onClick: () => setActiveSheet('details'),
              },
              {
                label: 'Card Settings',
                icon: <Settings className="w-4 h-4 text-white" />,
                onClick: () => setActiveSheet('settings'),
              },
              {
                label: 'Manage Dispute',
                icon: <FileWarning className="w-4 h-4 text-white" />,
                onClick: () =>
                  showToast('No open card disputes in educational simulator.'),
              },
              {
                label: 'Customize Card',
                badge: 'New',
                icon: <Palette className="w-4 h-4 text-white" />,
                onClick: () => setActiveSheet('customize'),
              },
              {
                label: 'Manage Online Merchant',
                badge: 'New',
                icon: <Store className="w-4 h-4 text-white" />,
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
                icon: <CreditCard className="w-4 h-4 text-white" />,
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
                <span className="w-11 h-11 rounded-full bg-[#2E3033] flex items-center justify-center">
                  {item.icon}
                </span>
                <span className="text-[11px] text-zinc-200 leading-tight">
                  {item.label}
                </span>
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-gradient-to-r from-[#21DF93] to-[#68EBB2] p-4 text-[#0A1F14]">
            <h3 className="text-sm font-extrabold">Global Online Payments</h3>
            <p className="text-xs mt-0.5 max-w-[75%]">
              Pay for your SHEIN, Glovo, and Codashop orders easily with your OPay card
            </p>
            <button
              type="button"
              onClick={() => setActiveSheet('details')}
              className="mt-2.5 rounded-full bg-[#0A1F14] text-white px-3.5 py-1 text-[11px] font-bold"
            >
              Explore Now
            </button>
          </div>
        </div>
      )}

      {/* Card Detail / Settings / Customize / Order Modals */}
      {activeSheet && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#222325] border border-white/10 p-5 text-white">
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
                className="p-1.5 rounded-full hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeSheet === 'details' && (
              <div className="space-y-3 text-sm">
                <div className="rounded-xl bg-[#2B2D30] p-3.5 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Card Number</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(cards.virtualCardNumber);
                        showToast('Simulated card number copied.');
                      }}
                      className="font-mono font-bold inline-flex items-center gap-1.5"
                    >
                      <span>{cards.virtualCardNumber}</span>
                      <Copy className="w-3.5 h-3.5 text-[#00D67D]" />
                    </button>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Expiry Date</span>
                    <span className="font-mono font-bold">{cards.virtualCardExpiry}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">CVV</span>
                    <span className="font-mono font-bold">{cards.virtualCardCvv}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Daily Limit</span>
                    <span className="font-bold tabular-nums">
                      {formatNaira(cards.virtualCardLimit)}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-amber-300">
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
                  className="w-full flex items-center justify-between rounded-xl bg-[#2B2D30] px-4 py-3"
                >
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Lock className="w-4 h-4 text-[#00D67D]" />
                    Freeze Virtual Card
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      cards.virtualCardFrozen ? 'text-rose-400' : 'text-zinc-400'
                    }`}
                  >
                    {cards.virtualCardFrozen ? 'ON' : 'OFF'}
                  </span>
                </button>

                <div className="rounded-xl bg-[#2B2D30] px-4 py-3">
                  <div className="flex justify-between text-xs mb-2">
                    <span className="text-zinc-300">Daily Spending Limit</span>
                    <span className="font-bold text-[#00D67D] tabular-nums">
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
                    className="w-full accent-[#00D67D]"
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
                          ? 'bg-[#153528] border border-[#00D67D]'
                          : 'bg-[#2B2D30]'
                      }`}
                    >
                      <span>{design}</span>
                      {cards.physicalCardDesign === design && (
                        <CheckCircle2 className="w-4 h-4 text-[#00D67D]" />
                      )}
                    </button>
                  )
                )}
              </div>
            )}

            {activeSheet === 'order' && (
              <div className="space-y-3 text-xs text-zinc-300">
                <p>
                  Confirm your simulated delivery address:{' '}
                  <strong className="text-white">{userState.profile.address}</strong>
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateCards({...cards, physicalCardOrdered: true});
                    setActiveSheet(null);
                    showToast('Simulated OPay Verve Card order submitted!');
                  }}
                  className="w-full h-11 rounded-full bg-[#00D67D] text-[#0B1711] font-bold text-sm"
                >
                  Confirm Simulated Card Request (₦0 Fee)
                </button>
              </div>
            )}

            {activeSheet === 'qa' && (
              <p className="text-xs text-zinc-300 leading-relaxed">
                OPay Virtual &amp; Physical Verve cards in this application are
                educational simulations demonstrating card controls, freeze
                states, spending limits, and masked PAN handling.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
