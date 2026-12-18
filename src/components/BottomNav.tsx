import React from 'react';
import {CreditCard, Gift, TrendingUp, User} from 'lucide-react';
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
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-3 pb-2.5 pt-2">
      <nav
        aria-label="Primary Bottom Navigation"
        className="pointer-events-auto mx-auto w-full rounded-full bg-white/90 dark:bg-[#1C1E21]/85 backdrop-blur-xl border border-zinc-200/80 dark:border-white/[0.09] px-2 py-1.5 shadow-[0_8px_28px_rgba(15,23,42,0.12)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.55)]"
      >
        <div className="grid grid-cols-5 items-center gap-0.5">
          {items.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-full transition-colors ${
                  active
                    ? 'bg-[#E6FAF1] dark:bg-white/[0.13] text-[#00A368] dark:text-white'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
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
                    {active ? (
                      <>
                        <path
                          d="M4.5 10.2C4.5 9.1 5.05 8.1 5.95 7.5L10.35 4.45C11.34 3.76 12.66 3.76 13.65 4.45L18.05 7.5C18.95 8.1 19.5 9.1 19.5 10.2V17C19.5 18.93 17.93 20.5 16 20.5H8C6.07 20.5 4.5 18.93 4.5 17V10.2Z"
                          fill="currentColor"
                        />
                        <path
                          d="M9.2 13.7C10.05 14.85 11.1 15.3 12 15.3C12.9 15.3 13.95 14.85 14.8 13.7"
                          stroke="currentColor"
                          className="text-white dark:text-[#212326]"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                        />
                      </>
                    ) : (
                      <>
                        <path
                          d="M4.5 10.2C4.5 9.1 5.05 8.1 5.95 7.5L10.35 4.45C11.34 3.76 12.66 3.76 13.65 4.45L18.05 7.5C18.95 8.1 19.5 9.1 19.5 10.2V17C19.5 18.93 17.93 20.5 16 20.5H8C6.07 20.5 4.5 18.93 4.5 17V10.2Z"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M9.3 13.8C10.1 14.8 11.1 15.2 12 15.2C12.9 15.2 13.9 14.8 14.7 13.8"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </>
                    )}
                  </svg>
                )}

                {item.id === 'rewards' && (
                  <Gift
                    className="w-[21px] h-[21px]"
                    strokeWidth={active ? 2.2 : 1.85}
                  />
                )}

                {item.id === 'wealth' && (
                  <div className="relative w-[21px] h-[21px] flex items-center justify-center">
                    <span className="w-[19px] h-[19px] rounded-[6px] border-[1.85px] border-current flex items-center justify-center">
                      <TrendingUp className="w-3 h-3" strokeWidth={2.2} />
                    </span>
                  </div>
                )}

                {item.id === 'cards' && (
                  <CreditCard
                    className="w-[21px] h-[21px]"
                    strokeWidth={active ? 2.2 : 1.85}
                  />
                )}

                {item.id === 'me' && (
                  <div className="relative">
                    <User
                      className="w-[21px] h-[21px]"
                      strokeWidth={active ? 2.2 : 1.85}
                    />
                    {hasUnreadAlerts && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#212326]"
                      />
                    )}
                  </div>
                )}

                <span className="text-[11px] mt-0.5 leading-none font-semibold whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
