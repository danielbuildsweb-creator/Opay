import React from 'react';
import {CreditCard, Gem, LineChart, Smile} from 'lucide-react';
import {MainTab} from '../types/opay';

interface BottomNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  hasUnreadAlerts?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  hasUnreadAlerts = false,
}) => {
  const items: {id: MainTab; label: string}[] = [
    {id: 'home', label: 'Home'},
    {id: 'rewards', label: 'Rewards'},
    {id: 'wealth', label: 'Wealth'},
    {id: 'cards', label: 'Cards'},
    {id: 'me', label: 'Me'},
  ];

  return (
    <nav
      aria-label="Primary Bottom Navigation"
      className="sticky bottom-0 z-30 w-full bg-white border-t border-zinc-100 px-2 pt-1.5 pb-2 shadow-[0_-2px_10px_rgba(0,0,0,0.03)]"
    >
      <div className="grid grid-cols-5 items-center">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center py-1 min-h-[48px] transition-colors ${
                active
                  ? 'text-[#00B875]'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {item.id === 'home' && (
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="7.5"
                    stroke={active ? '#00B875' : 'currentColor'}
                    strokeWidth="2.8"
                  />
                  {active && (
                    <rect
                      x="3"
                      y="10.5"
                      width="5"
                      height="3"
                      rx="1"
                      fill="#1B1464"
                    />
                  )}
                </svg>
              )}
              {item.id === 'rewards' && (
                <Gem
                  className="w-[21px] h-[21px]"
                  strokeWidth={active ? 2.2 : 1.8}
                  fill={active ? '#00B875' : 'none'}
                  stroke={active ? '#00B875' : 'currentColor'}
                />
              )}
              {item.id === 'wealth' && (
                <LineChart
                  className="w-[21px] h-[21px]"
                  strokeWidth={active ? 2.4 : 1.8}
                />
              )}
              {item.id === 'cards' && (
                <CreditCard
                  className="w-[21px] h-[21px]"
                  strokeWidth={active ? 2.2 : 1.8}
                  fill={active ? '#00B875' : 'none'}
                  stroke={active ? '#00B875' : 'currentColor'}
                />
              )}
              {item.id === 'me' && (
                <div className="relative">
                  <Smile
                    className="w-[21px] h-[21px]"
                    strokeWidth={active ? 2.2 : 1.8}
                    fill={active ? '#00B875' : 'none'}
                    stroke={active ? '#00B875' : 'currentColor'}
                  />
                  {hasUnreadAlerts && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white"
                    />
                  )}
                </div>
              )}
              <span
                className={`text-[11px] mt-1 leading-none font-semibold ${
                  active ? 'text-[#00B875]' : 'text-zinc-500'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
