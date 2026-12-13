import React, {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  FileText,
  Percent,
  Search,
  Smartphone,
  X,
} from 'lucide-react';
import {PersistedUserState, TransactionCategory, TransactionRecord, TransactionStatus} from '../types/opay';
import {
  filterTransactions,
  formatMonthShort,
  getMonthKeyFromIso,
  summarizeTransactions,
} from '../services/transactionFilter';
import {formatNaira, formatOPayDateTime} from '../utils/format';
import {downloadTransactionsCsv} from '../utils/receiptExport';

interface TransactionsPageProps {
  userState: PersistedUserState;
  onBack: () => void;
  onSelectTransaction: (tx: TransactionRecord) => void;
}

export const TransactionsPage: React.FC<TransactionsPageProps> = ({
  userState,
  onBack,
  onSelectTransaction,
}) => {
  const [category, setCategory] = useState<'All' | TransactionCategory>('All');
  const [status, setStatus] = useState<'All' | TransactionStatus>('All');
  const [monthKey, setMonthKey] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [showAnalysis, setShowAnalysis] = useState(false);

  const monthOptions = useMemo(() => {
    const set = new Set<string>(['All']);
    userState.transactions.forEach((tx) =>
      set.add(getMonthKeyFromIso(tx.createdAt))
    );
    return Array.from(set);
  }, [userState.transactions]);

  const filtered = useMemo(
    () =>
      filterTransactions(userState.transactions, {
        category,
        status,
        monthKey,
        search,
      }),
    [userState.transactions, category, status, monthKey, search]
  );

  const summary = useMemo(() => summarizeTransactions(filtered), [filtered]);

  return (
    <div className="min-h-full bg-[#F4F5F7] text-[#111827] pb-8">
      <header className="px-4 py-3 flex items-center justify-between bg-white border-b border-zinc-100 sticky top-0 z-20">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="p-2 -ml-2 rounded-full hover:bg-zinc-100 text-[#111827]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-bold text-[#111827]">Transactions</h1>
        <button
          type="button"
          onClick={() => downloadTransactionsCsv(filtered)}
          className="text-sm font-semibold text-[#00A86B] hover:underline"
        >
          Download
        </button>
      </header>

      <div className="px-3.5 pt-3 space-y-3">
        {/* Search & Dropdown Filters */}
        <div className="flex items-center gap-2 rounded-xl bg-white border border-zinc-200 px-3 h-10 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recipient, reference, or title..."
            aria-label="Search transactions"
            className="w-full bg-transparent text-xs text-[#111827] placeholder:text-zinc-400 outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="text-zinc-400 hover:text-zinc-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as 'All' | TransactionCategory)
            }
            className="h-10 rounded-xl bg-white px-3 text-xs font-medium text-[#111827] outline-none border border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
          >
            <option value="All">All Categories</option>
            <option value="Transfer">Transfer</option>
            <option value="Airtime">Airtime</option>
            <option value="Data">Data</option>
            <option value="Electricity">Electricity</option>
            <option value="TV">TV</option>
            <option value="Betting">Betting</option>
            <option value="OWealth">OWealth</option>
            <option value="Bonus">Bonus</option>
            <option value="AddMoney">AddMoney</option>
            <option value="Loan">Loan</option>
          </select>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as 'All' | TransactionStatus)
            }
            className="h-10 rounded-xl bg-white px-3 text-xs font-medium text-[#111827] outline-none border border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
          >
            <option value="All">All Status</option>
            <option value="Successful">Successful</option>
            <option value="Failed">Failed</option>
            <option value="Pending">Pending</option>
          </select>
        </div>

        {/* Summary & Transaction List Card */}
        <section className="rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.04)] overflow-hidden">
          <div className="p-4 border-b border-zinc-100">
            <div className="flex items-center justify-between">
              <select
                aria-label="Filter by month"
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="bg-transparent text-base font-bold text-[#111827] outline-none"
              >
                {monthOptions.map((m) => (
                  <option key={m} value={m} className="bg-white text-[#111827]">
                    {formatMonthShort(m)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowAnalysis(true)}
                className="rounded-full bg-[#00B875] px-4 py-1 text-xs font-bold text-white hover:brightness-95 transition"
              >
                Analysis
              </button>
            </div>

            <div className="mt-2 flex items-center gap-4 text-xs text-zinc-500 tabular-nums">
              <span>
                In <strong className="text-[#111827]">{formatNaira(summary.totalIn)}</strong>
              </span>
              <span>
                Out <strong className="text-[#111827]">{formatNaira(summary.totalOut)}</strong>
              </span>
            </div>
          </div>

          <div className="divide-y divide-zinc-100">
            {filtered.length === 0 ? (
              <div className="py-12 text-center text-xs text-zinc-500">
                No transactions match your current filter.
              </div>
            ) : (
              filtered.map((tx) => {
                const isIn = tx.direction === 'in';
                const isInterest = tx.category === 'OWealth' && isIn;
                const isBonusOrAirtime =
                  tx.category === 'Bonus' ||
                  tx.category === 'Airtime' ||
                  tx.category === 'Data';

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onSelectTransaction(tx)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          isInterest
                            ? 'bg-violet-100 text-violet-600'
                            : 'bg-[#E7FBF2] text-[#00A86B]'
                        }`}
                      >
                        {isInterest ? (
                          <Percent className="w-4 h-4" />
                        ) : isBonusOrAirtime ? (
                          tx.category === 'Bonus' ? (
                            <FileText className="w-4 h-4" />
                          ) : (
                            <Smartphone className="w-4 h-4" />
                          )
                        ) : isIn ? (
                          <ArrowDown className="w-4 h-4" />
                        ) : (
                          <ArrowUp className="w-4 h-4" />
                        )}
                      </span>

                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#111827] truncate">
                          {tx.title}
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                          {formatOPayDateTime(tx.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          isIn ? 'text-[#00A86B]' : 'text-[#111827]'
                        }`}
                      >
                        {isIn ? '+' : '-'}
                        {formatNaira(tx.amount)}
                      </p>
                      <span
                        className={`inline-block mt-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          tx.status === 'Successful'
                            ? 'bg-[#E7FBF2] text-[#00A86B]'
                            : tx.status === 'Failed'
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-amber-50 text-amber-600'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Analysis Modal */}
      {showAnalysis && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-zinc-100 p-5 text-[#111827] shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#00B875]" />
                <h3 className="text-base font-bold">Spending Analysis</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAnalysis(false)}
                className="p-1.5 rounded-full hover:bg-zinc-100 text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="rounded-xl bg-[#E7FBF2] p-3">
                <p className="text-xs text-zinc-600">Total Inflow</p>
                <p className="text-base font-extrabold text-[#00A86B] tabular-nums mt-0.5">
                  {formatNaira(summary.totalIn)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F4F5F7] p-3">
                <p className="text-xs text-zinc-600">Total Outflow</p>
                <p className="text-base font-extrabold text-[#111827] tabular-nums mt-0.5">
                  {formatNaira(summary.totalOut)}
                </p>
              </div>
            </div>
            <div className="space-y-2.5">
              {summary.byCategory.map((item) => {
                const pct =
                  summary.totalOut > 0
                    ? Math.round((item.total / summary.totalOut) * 100)
                    : 0;
                return (
                  <div key={item.category}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-700 font-medium">{item.category}</span>
                      <span className="font-semibold text-[#111827] tabular-nums">
                        {formatNaira(item.total)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className="h-full bg-[#00B875] rounded-full"
                        style={{width: `${pct}%`}}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
