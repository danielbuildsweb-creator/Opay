import {TransactionCategory, TransactionRecord, TransactionStatus} from '../types/opay';

export interface TransactionFilterQuery {
  category: 'All' | TransactionCategory;
  status: 'All' | TransactionStatus;
  monthKey: string; // 'All' or 'YYYY-MM'
  search: string;
}

export function getMonthKeyFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '2026-12';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthShort(monthKey: string): string {
  if (monthKey === 'All') return 'All Months';
  const [y, m] = monthKey.split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = Number(m) - 1;
  return `${names[idx] ?? m} ${y}`;
}

export function filterTransactions(
  records: TransactionRecord[],
  query: TransactionFilterQuery
): TransactionRecord[] {
  const q = query.search.trim().toLowerCase();
  return records.filter((tx) => {
    if (query.category !== 'All' && tx.category !== query.category) return false;
    if (query.status !== 'All' && tx.status !== query.status) return false;
    if (query.monthKey !== 'All' && getMonthKeyFromIso(tx.createdAt) !== query.monthKey) {
      return false;
    }
    if (q) {
      const hay = [
        tx.title,
        tx.recipientName,
        tx.senderName,
        tx.recipientAccount,
        tx.recipientBank,
        tx.reference,
        tx.category,
        tx.remark ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function summarizeTransactions(records: TransactionRecord[]): {
  totalIn: number;
  totalOut: number;
  byCategory: {category: string; total: number}[];
} {
  let totalIn = 0;
  let totalOut = 0;
  const catMap = new Map<string, number>();

  for (const tx of records) {
    if (tx.status !== 'Successful') continue;
    if (tx.direction === 'in') {
      totalIn += tx.amount;
    } else {
      totalOut += tx.amount;
      catMap.set(tx.category, (catMap.get(tx.category) ?? 0) + tx.amount);
    }
  }

  const byCategory = Array.from(catMap.entries())
    .map(([category, total]) => ({category, total: Number(total.toFixed(2))}))
    .sort((a, b) => b.total - a.total);

  return {
    totalIn: Number(totalIn.toFixed(2)),
    totalOut: Number(totalOut.toFixed(2)),
    byCategory,
  };
}
