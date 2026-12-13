import React from 'react';

export const OPayMark: React.FC<{size?: number; inverted?: boolean}> = ({
  size = 28,
  inverted = false,
}) => {
  const ringColor = inverted ? '#00B86B' : '#00D67D';
  const notchColor = inverted ? '#1B1464' : '#1B1464';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle
        cx="20"
        cy="20"
        r="13"
        stroke={ringColor}
        strokeWidth="6.5"
      />
      <rect x="3" y="17.2" width="9.5" height="5.6" rx="1.5" fill={notchColor} />
    </svg>
  );
};

export const OPayWordmark: React.FC<{size?: 'sm' | 'md' | 'lg'}> = ({
  size = 'md',
}) => {
  const iconSize = size === 'lg' ? 34 : size === 'sm' ? 22 : 28;
  const textClass =
    size === 'lg'
      ? 'text-3xl font-extrabold tracking-tight'
      : size === 'sm'
        ? 'text-lg font-extrabold tracking-tight'
        : 'text-2xl font-extrabold tracking-tight';
  return (
    <div className="inline-flex items-center gap-0.5 select-none">
      <OPayMark size={iconSize} />
      <span className={`${textClass} text-white`}>Pay</span>
    </div>
  );
};

export const CbnNdicFooter: React.FC<{darkOnGreen?: boolean}> = ({
  darkOnGreen = false,
}) => {
  return (
    <div
      className={`inline-flex items-center justify-center gap-1.5 text-[11px] font-medium ${
        darkOnGreen ? 'text-[#1B1464]' : 'text-zinc-300'
      }`}
    >
      <span
        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600/20 text-[9px] font-bold"
        aria-hidden="true"
      >
        🏛
      </span>
      <span>
        Licensed by the <strong className="font-bold">CBN</strong> and insured by
        the
      </span>
      <span className="font-extrabold tracking-tight">| NDIC</span>
    </div>
  );
};

export const BankAvatarBadge: React.FC<{
  bankName: string;
  color?: string;
  initials?: string;
  size?: number;
}> = ({bankName, color, initials, size = 36}) => {
  const isOPay = bankName.toLowerCase() === 'opay';
  if (isOPay) {
    return (
      <div
        style={{width: size, height: size}}
        className="rounded-full bg-white flex items-center justify-center shrink-0 shadow-sm"
      >
        <OPayMark size={Math.round(size * 0.68)} inverted />
      </div>
    );
  }
  const bg =
    color ??
    (bankName.toLowerCase().includes('monie')
      ? '#0357F2'
      : bankName.toLowerCase().includes('palm')
        ? '#6E2DFA'
        : bankName.toLowerCase().includes('access')
          ? '#E86100'
          : bankName.toLowerCase().includes('gt')
            ? '#DD4F05'
            : bankName.toLowerCase().includes('zenith')
              ? '#E30613'
              : '#006837');
  const label =
    initials ??
    bankName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();

  return (
    <div
      style={{width: size, height: size}}
      className="rounded-full bg-white flex items-center justify-center shrink-0 p-1 shadow-sm"
    >
      <div
        style={{backgroundColor: bg}}
        className="w-full h-full rounded-full flex items-center justify-center text-white font-extrabold text-[11px] leading-none"
      >
        {label.slice(0, 3)}
      </div>
    </div>
  );
};

export const NetworkBadge: React.FC<{
  network: 'MTN' | 'Airtel' | 'Glo' | '9mobile';
  size?: number;
}> = ({network, size = 32}) => {
  const styles: Record<string, {bg: string; fg: string; text: string}> = {
    MTN: {bg: '#FFCC00', fg: '#111111', text: 'MTN'},
    Airtel: {bg: '#ED1C24', fg: '#FFFFFF', text: 'airtel'},
    Glo: {bg: '#00A859', fg: '#FFFFFF', text: 'glo'},
    '9mobile': {bg: '#006B3F', fg: '#C8F560', text: '9mob'},
  };
  const s = styles[network] ?? styles.MTN;
  return (
    <div
      style={{width: size, height: size, backgroundColor: s.bg, color: s.fg}}
      className="rounded-full flex items-center justify-center font-extrabold text-[9px] tracking-tight shrink-0 shadow-sm"
    >
      {s.text}
    </div>
  );
};
