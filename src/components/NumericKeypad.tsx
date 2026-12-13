import React from 'react';
import {Delete, ShieldCheck} from 'lucide-react';

interface NumericKeypadProps {
  onKey: (digit: string) => void;
  onBackspace: () => void;
  onDone?: () => void;
  showDecimal?: boolean;
  showSubLetters?: boolean;
  title?: string;
}

const KEYS: {digit: string; sub: string}[] = [
  {digit: '1', sub: ''},
  {digit: '2', sub: 'ABC'},
  {digit: '3', sub: 'DEF'},
  {digit: '4', sub: 'GHI'},
  {digit: '5', sub: 'JKL'},
  {digit: '6', sub: 'MNO'},
  {digit: '7', sub: 'PQRS'},
  {digit: '8', sub: 'TUV'},
  {digit: '9', sub: 'WXYZ'},
];

export const NumericKeypad: React.FC<NumericKeypadProps> = ({
  onKey,
  onBackspace,
  onDone,
  showDecimal = false,
  showSubLetters = true,
  title = 'OPay Secure Numeric Keypad',
}) => {
  return (
    <div className="bg-[#1E1F21] border-t border-white/5 pt-2.5 pb-4 px-2.5 select-none">
      <div className="flex items-center justify-between px-2 pb-2.5">
        <div className="w-10" />
        <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
          <ShieldCheck className="w-4 h-4 text-[#00D67D]" />
          <span>{title}</span>
        </div>
        {onDone ? (
          <button
            type="button"
            onClick={onDone}
            className="text-xs font-semibold text-[#00D67D] min-h-[32px] px-2 rounded-lg hover:bg-white/5"
          >
            Done
          </button>
        ) : (
          <div className="w-10" />
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((k) => (
          <button
            key={k.digit}
            type="button"
            onClick={() => onKey(k.digit)}
            aria-label={`Key ${k.digit}`}
            className="h-12 rounded-xl bg-[#2F3033] hover:bg-[#3A3B3F] active:scale-[0.97] active:bg-[#44464A] transition flex flex-col items-center justify-center text-white"
          >
            <span className="text-xl font-semibold leading-none tabular-nums">
              {k.digit}
            </span>
            {showSubLetters && k.sub && (
              <span className="text-[9px] tracking-widest text-zinc-400 mt-0.5">
                {k.sub}
              </span>
            )}
          </button>
        ))}

        {showDecimal ? (
          <button
            type="button"
            onClick={() => onKey('.')}
            aria-label="Decimal point"
            className="h-12 rounded-xl bg-[#252628] hover:bg-[#2F3033] active:scale-[0.97] transition flex items-center justify-center text-xl font-bold text-white"
          >
            .
          </button>
        ) : (
          <div className="h-12" />
        )}

        <button
          type="button"
          onClick={() => onKey('0')}
          aria-label="Key 0"
          className="h-12 rounded-xl bg-[#2F3033] hover:bg-[#3A3B3F] active:scale-[0.97] transition flex items-center justify-center text-xl font-semibold text-white tabular-nums"
        >
          0
        </button>

        <button
          type="button"
          onClick={onBackspace}
          aria-label="Backspace"
          className="h-12 rounded-xl bg-[#252628] hover:bg-[#2F3033] active:scale-[0.97] transition flex items-center justify-center text-zinc-200"
        >
          <Delete className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
