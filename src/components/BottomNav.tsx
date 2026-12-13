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
      className="sticky bottom-3 z-30 mx-3 mb-2 rounded-full bg-[#242628]/95 backdrop-blur-md border border-white/10 shadow-[0_10px_30px_rgba(0,0,0,0.65)] px-1.5 py-1.5"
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
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-full min-h-[48px] transition-colors ${
                active
                  ? 'bg-white/10 text-[#00D67D]'
                  : 'text-zinc-400 hover:text-zinc-200'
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
                    stroke={active ? '#00D67D' : 'currentColor'}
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
                  fill={active ? '#00D67D' : 'none'}
                />
              )}
              {item.id === 'wealth' && (
                <LineChart className="w-[21px] h-[21px]" />
              )}
              {item.id === 'cards' && (
                <CreditCard
                  className="w-[21px] h-[21px]"
                  fill={active ? '#00D67D' : 'none'}
                />
              )}
              {item.id === 'me' && (
                <div className="relative">
                  <Smile
                    className="w-[21px] h-[21px]"
                    fill={active ? '#00D67D' : 'none'}
                  />
                  {hasUnreadAlerts && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-rose-500"
                    />
                  )}
                </div>
              )}
              <span
                className={`text-[10px] mt-0.5 leading-none font-medium ${
                  active ? 'text-[#00D67D]' : 'text-zinc-400'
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
