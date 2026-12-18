import React, {useMemo} from 'react';
import {
  Bell,
  ChevronRight,
  CircleCheck,
  Eye,
  EyeOff,
  Headphones,
  LayoutGrid,
  ShieldCheck,
  Store,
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

/* ---------- Custom SVG Icons matching the updated OPay Dashboard 1:1 ---------- */

const ScanQrOutlineIcon: React.FC<{className?: string}> = ({className = 'w-5 h-5'}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <rect x="7.5" y="7.5" width="3.5" height="3.5" rx="0.7" stroke="currentColor" strokeWidth="1.7" />
    <rect x="13" y="7.5" width="3.5" height="3.5" rx="0.7" stroke="currentColor" strokeWidth="1.7" />
    <rect x="7.5" y="13" width="3.5" height="3.5" rx="0.7" stroke="currentColor" strokeWidth="1.7" />
    <path d="M13.2 13.2h1.6v1.6h1.7v1.7h-3.3v-3.3Z" fill="currentColor" />
  </svg>
);

const ToOPayGlyph: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6 text-[#0C1412]" aria-hidden="true">
    <circle cx="16" cy="16" r="8.2" stroke="currentColor" strokeWidth="4.4" />
    <rect x="5.2" y="13.8" width="6.2" height="4.4" rx="1.2" fill="#1ED794" />
  </svg>
);

const ToBankGlyph: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6 text-[#0C1412]" aria-hidden="true">
    <path
      d="M16 5.5 6.5 11.2a.8.8 0 0 0 .4 1.48h18.2a.8.8 0 0 0 .4-1.48L16 5.5Z"
      fill="currentColor"
    />
    <rect x="9" y="14.2" width="2.8" height="7.6" rx="0.6" fill="currentColor" />
    <rect x="14.6" y="14.2" width="2.8" height="7.6" rx="0.6" fill="currentColor" />
    <rect x="20.2" y="14.2" width="2.8" height="7.6" rx="0.6" fill="currentColor" />
    <rect x="6.5" y="23.2" width="19" height="2.4" rx="1.1" fill="currentColor" />
  </svg>
);

const SaveGlyph: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6 text-[#0C1412]" aria-hidden="true">
    <path
      d="M8.5 14.2c3.5-.7 6.8-2.8 9.2-5.7m0 0h-3.6m3.6 0v3.5"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <ellipse cx="12" cy="18.2" rx="4.2" ry="1.8" fill="currentColor" />
    <path
      d="M7.8 20.4c0 .95 1.88 1.75 4.2 1.75s4.2-.8 4.2-1.75M7.8 23.1c0 .95 1.88 1.75 4.2 1.75s4.2-.8 4.2-1.75"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <ellipse cx="20.2" cy="15.2" rx="4.2" ry="1.8" fill="currentColor" />
    <path
      d="M16 17.6c0 .95 1.88 1.75 4.2 1.75s4.2-.8 4.2-1.75M16 20.4c0 .95 1.88 1.75 4.2 1.75s4.2-.8 4.2-1.75M16 23.1c0 .95 1.88 1.75 4.2 1.75s4.2-.8 4.2-1.75"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const LoanHandsGlyph: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6 text-[#0C1412]" aria-hidden="true">
    <circle cx="16" cy="12" r="5.6" fill="currentColor" />
    <path
      d="M14.2 14.5V9.5l3.6 5V9.5M13.2 11.4h5.6M13.2 12.9h5.6"
      stroke="#1ED794"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M7.2 15.2c0 4.2 2.4 7.3 7.3 8.8l.3-2.6c-2.8-1-4.6-2.9-5-5.7-.1-.6-.8-1-1.4-.9-.6.1-1.2.1-1.2.4Zm17.6 0c0 4.2-2.4 7.3-7.3 8.8l-.3-2.6c2.8-1 4.6-2.9 5-5.7.1-.6.8-1 1.4-.9.6.1 1.2.1 1.2.4Z"
      fill="currentColor"
    />
  </svg>
);

const AirtimeOutlineIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" aria-hidden="true">
    <path
      d="M7.2 4.5h2.2c.6 0 1.1.42 1.22 1l.45 2.2a1.2 1.2 0 0 1-.34 1.1l-1.35 1.35a11.2 11.2 0 0 0 4.47 4.47l1.35-1.35a1.2 1.2 0 0 1 1.1-.34l2.2.45c.58.12 1 .62 1 1.22v2.2a1.5 1.5 0 0 1-1.64 1.49C10.9 18.7 5.3 13.1 5.71 6.14A1.5 1.5 0 0 1 7.2 4.5Z"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <path
      d="M13.5 9.5v-1.2M16 9.5V7M18.5 9.5V5.5"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
  </svg>
);

const DataOutlineIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" aria-hidden="true">
    <rect x="6.5" y="3.5" width="11" height="17" rx="2.3" stroke="currentColor" strokeWidth="1.75" />
    <path
      d="M10.4 15.2V9.2m0 0L8.8 10.8m1.6-1.6 1.6 1.6M13.6 8.8v6m0 0-1.6-1.6m1.6 1.6 1.6-1.6"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const BettingOutlineIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.75" />
    <polygon
      points="12,8.4 15.2,10.7 14,14.4 10,14.4 8.8,10.7"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M12 8.4V3.8M15.2 10.7l4.3-1.4M14 14.4l2.7 3.8M10 14.4l-2.7 3.8M8.8 10.7L4.5 9.3"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

const TvOutlineIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" aria-hidden="true">
    <path
      d="M9 4.5 12 7.5 15 4.5"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect x="4" y="7.5" width="16" height="11.5" rx="2.6" stroke="currentColor" strokeWidth="1.75" />
    <rect x="7" y="10.2" width="10" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.45" />
    <path d="M8.5 20.5h7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);

const OWealthRibbonIcon: React.FC = () => (
  <svg viewBox="0 0 28 24" fill="none" className="w-7 h-6" aria-hidden="true">
    <path
      d="M3 8.5c1.8 0 3.2 7 5.5 7s3.7-7 5.5-7 3.2 7 5.5 7 3.7-7 5.5-7"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
    />
    <path
      d="M3 15.5c1.8 0 3.2-7 5.5-7s3.7 7 5.5 7 3.2-7 5.5-7 3.7 7 5.5 7"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
    />
  </svg>
);

const LoanCenterBagIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" aria-hidden="true">
    <path
      d="M9.5 4.5h5l-1 2.2h-3l-1-2.2Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M10.2 6.8c-2.9 1.2-4.2 3.4-4.2 5.9 0 2 1.1 3.3 3 3.8h6c1.9-.5 3-1.8 3-3.8 0-2.5-1.3-4.7-4.2-5.9"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <path
      d="M10.6 13.6v-3.5l2.8 3.5v-3.5M9.8 11.4h4.4M9.8 12.5h4.4"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M5 19.2c2.2 0 3.7.8 6.8.8h5.7c1.1 0 1.8-.6 1.8-1.3s-.7-1.2-1.8-1.2h-3.8"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
    />
  </svg>
);

const InvitationNairaIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" aria-hidden="true">
    <circle cx="9.2" cy="7.5" r="2.9" stroke="currentColor" strokeWidth="1.7" />
    <path
      d="M4.2 17.5c0-2.7 2.2-4.5 5-4.5 1.4 0 2.6.45 3.5 1.2"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <circle cx="15.2" cy="8.2" r="2.2" stroke="currentColor" strokeWidth="1.55" />
    <path
      d="M15.4 18.8v-4.2l2.8 4.2v-4.2M14.5 16.2h4.6M14.5 17.4h4.6"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* ---------- Custom Illustrations matching Screenshot Promos ---------- */

const BigFridayLogoSvg: React.FC = () => (
  <svg viewBox="0 0 84 48" fill="none" className="w-[68px] h-[40px] shrink-0" aria-hidden="true">
    <rect x="4" y="4" width="66" height="32" rx="8" fill="#1D2261" />
    <text
      x="11"
      y="27"
      fill="#FFFFFF"
      fontSize="21"
      fontWeight="900"
      fontFamily="Plus Jakarta Sans, sans-serif"
      letterSpacing="-0.5"
    >
      BIG
    </text>
    <circle cx="58" cy="14" r="7" fill="#5A67F6" />
    <path d="M55 15h2.2l1.2-2.6c.4-.5 1.2-.2 1.2.4v1.5h1.6c.6 0 .9.5.8 1l-.5 2.1c-.1.4-.4.6-.8.6H55v-3Z" fill="#FFF" />
    <rect x="14" y="29" width="54" height="15" rx="7.5" fill="#1ED794" />
    <text
      x="20"
      y="40"
      fill="#0B1411"
      fontSize="11.5"
      fontWeight="800"
      fontFamily="Plus Jakarta Sans, sans-serif"
    >
      Friday
    </text>
  </svg>
);

const CashPhoneHandIllustration: React.FC = () => (
  <svg viewBox="0 0 76 64" fill="none" className="w-[68px] h-[56px] shrink-0" aria-hidden="true">
    <rect x="26" y="10" width="28" height="44" rx="5" fill="#2A2F36" />
    <rect x="29" y="14" width="22" height="35" rx="2.5" fill="#464E59" />
    <g transform="rotate(-14 38 22)">
      <rect x="16" y="10" width="32" height="16" rx="2.5" fill="#1ED794" />
      <circle cx="32" cy="18" r="4" fill="#9AF0CF" />
    </g>
    <g transform="rotate(14 44 36)">
      <rect x="30" y="26" width="32" height="16" rx="2.5" fill="#0FA96E" />
      <circle cx="46" cy="34" r="4" fill="#8AE6C2" />
    </g>
    <path
      d="M28 45c2.8-2.8 6.5-2.6 8.5-.2l3.8 4.4c1.2 1.4.4 3.8-1.5 3.8H26.5c-2.2 0-3.5-2.5-2-4.3L28 45Z"
      fill="#7A4B34"
    />
  </svg>
);

const SaversGroupIllustration: React.FC = () => (
  <svg viewBox="0 0 112 96" fill="none" className="w-[96px] h-[82px] shrink-0" aria-hidden="true">
    <circle cx="56" cy="54" r="38" fill="#1ED794" fillOpacity="0.14" />
    {/* Back left person */}
    <circle cx="32" cy="36" r="8" fill="#2D8B68" />
    <path d="M18 68c0-9.5 6.2-16 14-16s14 6.5 14 16v12H18V68Z" fill="#0F6B4B" />
    {/* Back right person */}
    <circle cx="80" cy="37" r="8" fill="#2D8B68" />
    <path d="M66 68c0-9.5 6.2-16 14-16s14 6.5 14 16v12H66V68Z" fill="#147D58" />
    {/* Center tall person */}
    <circle cx="56" cy="24" r="9.5" fill="#154D39" />
    <circle cx="56" cy="24" r="7.2" fill="#35A97E" />
    <path d="M39 60c0-10.5 7.4-17.5 17-17.5S73 49.5 73 60v22H39V60Z" fill="#1ED794" />
    {/* Front foreground person */}
    <circle cx="55" cy="50" r="8" fill="#103E2E" />
    <circle cx="55" cy="50" r="6.2" fill="#63E5B5" />
    <path d="M40 82c0-8.5 6.6-14 15-14s15 5.5 15 14v6H40v-6Z" fill="#38D99F" />
    <rect x="46" y="71" width="18" height="12" rx="2" fill="#B5F9E0" />
  </svg>
);

function splitCurrencyParts(amount: number): {major: string; minor: string} {
  const formatted = formatNaira(amount); // e.g. "₦721.78"
  const dotIdx = formatted.lastIndexOf('.');
  if (dotIdx === -1) return {major: formatted, minor: ''};
  return {
    major: formatted.slice(0, dotIdx),
    minor: formatted.slice(dotIdx),
  };
}

export const HomePage: React.FC<HomePageProps> = ({
  userState,
  onToggleHideBalance,
  onNavigateTab,
  onNavigateSub,
}) => {
  const available = getAvailableBalance(userState);
  const unreadCount = userState.notifications.filter((n) => !n.read).length;
  const latestTx = userState.transactions[0];
  const hide = userState.settings.hideBalance;

  const todaysSales = useMemo(() => {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    return userState.transactions
      .filter(
        (tx) =>
          tx.direction === 'in' &&
          tx.status === 'Successful' &&
          tx.createdAt.startsWith(todayPrefix) &&
          tx.id !== 'tx-welcome'
      )
      .reduce((sum, tx) => sum + tx.amount, 0);
  }, [userState.transactions]);

  const balParts = splitCurrencyParts(available);

  return (
    <div className="shrink-0 px-3.5 pt-3 pb-28 space-y-3 bg-[#F4F5F7] dark:bg-[#121315] text-[#111827] dark:text-[#F3F4F6] min-h-full relative">
      {/* Top Bar matching reference 1:1 */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigateSub('profile')}
          className="flex items-center gap-2.5 text-left min-h-[44px] min-w-0 flex-1"
        >
          <div className="relative w-10 h-10 shrink-0">
            <div className="w-9 h-9 rounded-full bg-[#E7FBF2] dark:bg-[#22252A] border border-zinc-200 dark:border-white/15 flex items-center justify-center overflow-hidden">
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
            {/* Tier Badge tucked on bottom-right of avatar */}
            <span
              aria-label={`Tier ${userState.profile.tier}`}
              className="keep-light absolute bottom-0 right-0 w-[18px] h-[18px] rounded-full bg-[#E2E5EA] dark:bg-[#D8DCE3] border-2 border-[#F4F5F7] dark:border-[#121315] text-[#1F2937] text-[9px] font-extrabold flex items-center justify-center shadow-xs"
            >
              {userState.profile.tier}
            </span>
          </div>
          <span className="text-[16px] font-semibold text-[#111827] dark:text-white tracking-tight truncate">
            Hi,{userState.profile.nickname}
          </span>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateSub('security-center')}
            aria-label="Help Center"
            className="relative p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#111827] dark:text-white min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <Headphones className="w-[21px] h-[21px] translate-y-0.5" strokeWidth={1.85} />
            <span className="absolute top-0.5 -right-0.5 rounded-full bg-[#F03E4D] text-white text-[7.5px] font-extrabold px-1.5 py-[1px] leading-tight">
              HELP
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSub('qr-pay')}
            aria-label="Scan QR Code"
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#111827] dark:text-white min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <ScanQrOutlineIcon className="w-[21px] h-[21px]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateSub('notifications')}
            aria-label="Notifications"
            className="relative p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#111827] dark:text-white min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <Bell className="w-[21px] h-[21px]" strokeWidth={1.85} />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1 rounded-full bg-[#F03E4D] text-white text-[9px] font-bold min-w-[16px] h-[16px] px-1 flex items-center justify-center">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Mint Balance Card + Attached Latest Transaction Bar */}
      <section className="rounded-2xl overflow-hidden bg-white dark:bg-[#1E2022] shadow-[0_1px_4px_rgba(0,0,0,0.04)]">
        <div className="rounded-2xl px-4 py-3.5 text-[#0D1613] bg-[#1ED794]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 fill-[#0D1613] text-[#1ED794]" />
              <span className="text-[13px] font-medium text-[#0D1613]">
                Available
              </span>
              <button
                type="button"
                onClick={onToggleHideBalance}
                aria-label={hide ? 'Show balance' : 'Hide balance'}
                className="p-1.5 -m-1 rounded-full hover:bg-black/10 text-[#0D1613] min-h-[32px] min-w-[32px] flex items-center justify-center"
              >
                {hide ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigateSub('add-money')}
              className="rounded-full border border-[#0D1613]/15 bg-[#0D1613]/[0.06] hover:bg-[#0D1613]/[0.12] px-3.5 py-1.5 text-xs font-semibold text-[#0D1613] transition whitespace-nowrap"
            >
              + Add Money
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('wealth')}
            className="mt-1.5 flex items-baseline gap-1.5 text-left group"
          >
            {hide ? (
              <span className="text-[28px] leading-tight font-extrabold tracking-tight tabular-nums text-[#0B1411]">
                ****
              </span>
            ) : (
              <span className="leading-tight font-extrabold tracking-tight tabular-nums text-[#0B1411]">
                <span className="text-[28px]">{balParts.major}</span>
                <span className="text-[20px]">{balParts.minor}</span>
              </span>
            )}
            <ChevronRight className="w-4 h-4 self-center text-[#0D1613]/80 group-hover:translate-x-0.5 transition" />
          </button>

          <p className="mt-2 text-xs text-[#0D1613]/75 tabular-nums">
            Earned{' '}
            <strong className="font-bold text-[#0D1613]">
              {hide
                ? '****'
                : userState.balances.earnedToday > 0
                  ? `+${formatNaira(userState.balances.earnedToday)}`
                  : 'Updating earnings...'}
            </strong>
          </p>
        </div>

        {/* Attached Latest Transaction Row */}
        <button
          type="button"
          onClick={() => onNavigateSub('transactions')}
          className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-xs hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CircleCheck className="w-4 h-4 text-[#00A86B] dark:text-[#1ED794] shrink-0" />
            <span className="text-[#111827] dark:text-zinc-200 font-medium truncate">
              {latestTx
                ? `${latestTx.title} ${hide ? '****' : formatNaira(latestTx.amount)}`
                : 'No transactions yet'}
            </span>
          </div>
          <span className="text-zinc-500 dark:text-zinc-400 font-medium inline-flex items-center gap-0.5 shrink-0">
            Transactions
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </section>

      {/* Business Service - Today's Sales Strip */}
      <button
        type="button"
        onClick={() => onNavigateSub('transactions')}
        className="w-full rounded-2xl bg-white dark:bg-[#1E2022] hover:bg-zinc-50 dark:hover:bg-[#24272A] shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-3.5 py-3 flex items-center justify-between gap-2 text-left transition"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-6 h-6 rounded-full bg-[#E7FBF2] dark:bg-[#1ED794]/15 text-[#00A86B] dark:text-[#1ED794] flex items-center justify-center shrink-0">
            <Store className="w-3.5 h-3.5" />
          </span>
          <p className="text-[13px] font-medium text-[#111827] dark:text-zinc-200 truncate tabular-nums">
            Business Service - Today&apos;s Sales:{' '}
            <span className="font-semibold text-[#00A86B] dark:text-[#1ED794]">
              {hide ? '****' : formatNaira(todaysSales)}
            </span>
          </p>
        </div>
        <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
      </button>

      {/* 4 Primary Action Shortcuts Card */}
      <section className="rounded-2xl bg-white dark:bg-[#1E2022] shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-2.5 py-4 grid grid-cols-4 gap-2">
        {[
          {
            label: 'To OPay',
            icon: <ToOPayGlyph />,
            action: () => onNavigateSub('transfer-opay'),
          },
          {
            label: 'To Bank',
            icon: <ToBankGlyph />,
            action: () => onNavigateSub('transfer-bank'),
          },
          {
            label: 'Save',
            icon: <SaveGlyph />,
            action: () => onNavigateTab('wealth'),
          },
          {
            label: 'Loan',
            icon: <LoanHandsGlyph />,
            action: () => onNavigateSub('loans'),
          },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.action}
            className="flex flex-col items-center gap-2 py-0.5 group"
          >
            <span className="w-12 h-12 rounded-full bg-[#1ED794] group-hover:brightness-95 active:scale-95 flex items-center justify-center transition">
              {item.icon}
            </span>
            <span className="text-xs font-medium text-[#111827] dark:text-[#E8ECEF] whitespace-nowrap">
              {item.label}
            </span>
          </button>
        ))}
      </section>

      {/* 8-Item Utility Services Grid Card */}
      <section className="rounded-2xl bg-white dark:bg-[#1E2022] shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-2.5 py-4 grid grid-cols-4 gap-y-5 gap-x-2">
        {[
          {
            label: 'Airtime',
            icon: <AirtimeOutlineIcon />,
            action: () => onNavigateSub('airtime'),
          },
          {
            label: 'Data',
            icon: <DataOutlineIcon />,
            action: () => onNavigateSub('data'),
          },
          {
            label: 'Betting',
            icon: <BettingOutlineIcon />,
            action: () => onNavigateSub('betting'),
          },
          {
            label: 'TV',
            icon: <TvOutlineIcon />,
            action: () => onNavigateSub('tv'),
          },
          {
            label: 'OWealth',
            icon: <OWealthRibbonIcon />,
            action: () => onNavigateTab('wealth'),
          },
          {
            label: 'Loan Center',
            icon: <LoanCenterBagIcon />,
            action: () => onNavigateSub('loans'),
          },
          {
            label: 'Invitation',
            icon: <InvitationNairaIcon />,
            action: () => onNavigateTab('rewards'),
          },
          {
            label: 'More',
            icon: <LayoutGrid className="w-6 h-6" strokeWidth={1.75} />,
            action: () => onNavigateSub('all-services'),
          },
        ].map((svc) => (
          <button
            key={svc.label}
            type="button"
            onClick={svc.action}
            className="flex flex-col items-center gap-1.5 group min-h-[52px] justify-center"
          >
            <span className="text-[#111827] dark:text-white group-hover:text-[#00A86B] dark:group-hover:text-[#1ED794] transition-colors">
              {svc.icon}
            </span>
            <span className="text-xs font-normal text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
              {svc.label}
            </span>
          </button>
        ))}
      </section>

      {/* Big Friday, Bigger Returns! Card */}
      <section className="rounded-2xl p-4 bg-gradient-to-br from-[#E6FAF1] to-[#D4F4E5] dark:from-[#0E291F] dark:to-[#0B1D16] border border-[#00B875]/15 dark:border-[#1ED794]/15 space-y-3">
        <h2 className="text-[15px] font-semibold text-[#111827] dark:text-white">
          Big Friday, Bigger Returns!
        </h2>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BigFridayLogoSvg />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#111827] dark:text-white truncate">
                Fixed Savings
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-snug mt-0.5">
                Today only: Save &amp; earn 25% p.a. returns.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('wealth')}
            className="rounded-full bg-[#1ED794] hover:brightness-105 px-5 py-1.5 text-xs font-bold text-[#0B1411] shrink-0 transition"
          >
            Go
          </button>
        </div>
      </section>

      {/* Payment Bills Section */}
      <section className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[15px] font-medium text-[#111827] dark:text-white">
            Payment Bills
          </h2>
          <button
            type="button"
            onClick={() => onNavigateSub('all-services')}
            className="inline-flex items-center gap-0.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-[#111827] dark:hover:text-white"
          >
            <span>More</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {/* Left tall card: Airtime Deals */}
          <div className="rounded-2xl bg-white dark:bg-[#1E2022] shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 flex flex-col justify-between min-h-[192px]">
            <div>
              <p className="text-[14px] font-semibold text-[#111827] dark:text-white">
                Airtime Deals 🎉
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                Discover your airtime vouchers and save more!
              </p>
            </div>

            <div className="mt-3 flex items-end justify-between gap-1">
              <button
                type="button"
                onClick={() => onNavigateSub('airtime')}
                className="keep-light rounded-full bg-[#111827] text-white dark:bg-white dark:text-[#111827] px-5 py-1.5 text-xs font-bold shrink-0 hover:opacity-90 transition"
              >
                Go
              </button>
              <CashPhoneHandIllustration />
            </div>
          </div>

          {/* Right stacked cards */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateSub('data')}
              className="w-full flex-1 rounded-2xl bg-white dark:bg-[#1E2022] hover:bg-zinc-50 dark:hover:bg-[#24272A] shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
            >
              <p className="text-[14px] font-semibold text-[#111827] dark:text-white">
                Explore Data Deals
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-snug">
                Find your data vouchers and enjoy more savings!
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSub('betting')}
              className="w-full flex-1 rounded-2xl bg-white dark:bg-[#1E2022] hover:bg-zinc-50 dark:hover:bg-[#24272A] shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
            >
              <p className="text-[14px] font-semibold text-[#111827] dark:text-white">
                EPL Betting ⚽
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-snug">
                Fund your betting wallet quickly and securely!
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* Finance Section */}
      <section className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[15px] font-medium text-[#111827] dark:text-white">
            Finance
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('wealth')}
            className="inline-flex items-center gap-0.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-[#111827] dark:hover:text-white"
          >
            <span>More</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {/* Left tall card: Join 10M+ Savers */}
          <div className="rounded-2xl bg-white dark:bg-[#1E2022] shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 flex flex-col justify-between min-h-[205px] overflow-hidden">
            <div>
              <p className="text-[14px] font-semibold text-[#111827] dark:text-white">
                Join 10M+ Savers
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                Save with OPay and fulfil your dreams with ease.
              </p>
            </div>

            <div className="mt-2 flex items-end justify-between gap-1 -mb-2 -mr-2">
              <button
                type="button"
                onClick={() => onNavigateTab('wealth')}
                className="mb-2 rounded-full bg-[#1ED794] hover:brightness-105 px-5 py-1.5 text-xs font-bold text-[#0B1411] shrink-0 transition"
              >
                Join
              </button>
              <SaversGroupIllustration />
            </div>
          </div>

          {/* Right stacked cards */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('rewards')}
              className="w-full flex-1 rounded-2xl bg-white dark:bg-[#1E2022] hover:bg-zinc-50 dark:hover:bg-[#24272A] shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
            >
              <p className="text-[14px] font-semibold text-[#111827] dark:text-white">
                Savings Vouchers
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-snug">
                Claim vouchers,{' '}
                <strong className="font-semibold text-[#00A86B] dark:text-[#1ED794]">
                  save &amp; earn
                </strong>{' '}
                more.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('wealth')}
              className="w-full flex-1 rounded-2xl bg-white dark:bg-[#1E2022] hover:bg-zinc-50 dark:hover:bg-[#24272A] shadow-[0_1px_4px_rgba(0,0,0,0.04)] p-3.5 text-left transition"
            >
              <p className="text-[14px] font-semibold text-[#111827] dark:text-white">
                Big Friday
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-snug">
                Earn{' '}
                <strong className="font-semibold text-[#00A86B] dark:text-[#1ED794]">
                  25% p.a.
                </strong>{' '}
                on Fixed Savings
              </p>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
