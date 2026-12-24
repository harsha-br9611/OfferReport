import React, { useMemo, useState } from 'react';
import { Search, ArrowUpDown, ArrowUp, ArrowDown, X } from 'lucide-react';
import type { ProcessedReport } from '../types/sales';
import { formatAmount, formatCount, formatINR, formatLiters } from '../utils/formatters';

type SortKey = 'seq' | 'time' | 'sales' | 'volume' | 'offer';
type SortDirection = 'asc' | 'desc';

interface TransactionTableProps {
  report: ProcessedReport;
}

export const TransactionTable: React.FC<TransactionTableProps> = ({ report }) => {
  const { transactions, stats, offerEnabled, offerPercent } = report;
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('seq');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [pageSize, setPageSize] = useState<number>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'seq' || key === 'time' ? 'asc' : 'desc');
    }
    setCurrentPage(1);
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = transactions.filter((txn) => {
      if (!q) return true;
      return (
        txn.transactionLabel.toLowerCase().includes(q) ||
        (txn.dateLabel && txn.dateLabel.toLowerCase().includes(q)) ||
        (txn.timeLabel && txn.timeLabel.toLowerCase().includes(q)) ||
        (txn.nozzleSide && txn.nozzleSide.toLowerCase().includes(q)) ||
        txn.sales.toFixed(2).includes(q) ||
        txn.volume.toFixed(2).includes(q) ||
        (offerEnabled && txn.offer.toFixed(2).includes(q))
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sortKey === 'time') {
        const tA = a.timeSortKey ?? Number.MAX_SAFE_INTEGER;
        const tB = b.timeSortKey ?? Number.MAX_SAFE_INTEGER;
        if (tA !== tB) return sortDir === 'asc' ? tA - tB : tB - tA;
        return a.seq - b.seq;
      }
      const valA = a[sortKey];
      const valB = b[sortKey];
      return sortDir === 'asc' ? valA - valB : valB - valA;
    });

    return sorted;
  }, [transactions, searchQuery, sortKey, sortDir, offerEnabled]);

  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const visibleRows = useMemo(() => {
    if (pageSize === 0) return filteredAndSorted;
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, pageSize, safePage]);

  const filteredTotals = useMemo(() => {
    return filteredAndSorted.reduce(
      (acc, t) => ({
        sales: acc.sales + t.sales,
        volume: acc.volume + t.volume,
        fivePercent: acc.fivePercent + t.fivePercent,
        offer: acc.offer + t.offer,
      }),
      { sales: 0, volume: 0, fivePercent: 0, offer: 0 }
    );
  }, [filteredAndSorted]);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
    );
  };

  const isFiltered = searchQuery.trim().length > 0;
  const colCount = offerEnabled ? 6 : 4;

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      {/* Header & Controls */}
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#0F1E36]">Transaction-wise Details</h3>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Showing {formatCount(filteredAndSorted.length)} of {formatCount(stats.totalTransactions)} transactions · Sorted by time ascending
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial min-w-[210px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search transaction, time, amount..."
              aria-label="Search transactions"
              className="w-full pl-9 pr-8 py-2 text-sm border border-slate-300 rounded-lg bg-white text-[#0F1E36] placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#15803D] min-h-[38px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            aria-label="Transactions per page"
            className="border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-medium text-[#0F1E36] bg-white focus-visible:outline-2 focus-visible:outline-[#15803D] min-h-[38px]"
          >
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
            <option value={250}>250 / page</option>
            <option value={0}>Show all</option>
          </select>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse min-w-[640px]">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="text-left px-4 sm:px-5 py-3">
                <button
                  type="button"
                  onClick={() => handleSort('seq')}
                  className="inline-flex items-center gap-1.5 hover:text-[#0F1E36] cursor-pointer whitespace-nowrap"
                >
                  <span>Transaction</span>
                  {renderSortIcon('seq')}
                </button>
              </th>
              <th className="text-left px-4 py-3">
                <button
                  type="button"
                  onClick={() => handleSort('time')}
                  className="inline-flex items-center gap-1.5 hover:text-[#0F1E36] cursor-pointer whitespace-nowrap"
                >
                  <span>Time</span>
                  {renderSortIcon('time')}
                </button>
              </th>
              <th className="text-right px-4 py-3">
                <button
                  type="button"
                  onClick={() => handleSort('sales')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-[#0F1E36] cursor-pointer whitespace-nowrap"
                >
                  <span>Sales</span>
                  {renderSortIcon('sales')}
                </button>
              </th>
              <th className="text-right px-4 sm:px-5 py-3">
                <button
                  type="button"
                  onClick={() => handleSort('volume')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-[#0F1E36] cursor-pointer whitespace-nowrap"
                >
                  <span>Volume</span>
                  {renderSortIcon('volume')}
                </button>
              </th>
              {offerEnabled && (
                <>
                  <th className="text-right px-4 py-3 whitespace-nowrap">{offerPercent}%</th>
                  <th className="text-right px-4 sm:px-5 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('offer')}
                      className="inline-flex items-center justify-end gap-1.5 hover:text-[#0F1E36] cursor-pointer whitespace-nowrap"
                    >
                      <span>OFFER</span>
                      {renderSortIcon('offer')}
                    </button>
                  </th>
                </>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={colCount} className="px-5 py-10 text-center text-sm text-slate-500">
                  No transactions match the current filter.
                </td>
              </tr>
            ) : (
              visibleRows.map((txn) => (
                <tr
                  key={`${txn.excelRow}-${txn.seq}`}
                  className="transition-colors hover:bg-[#F8FAFC]"
                >
                  <td className="px-4 sm:px-5 py-2.5 text-[#0F1E36] font-medium whitespace-nowrap">
                    <span>{txn.transactionLabel}</span>
                    {txn.nozzleSide && (
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        · {txn.nozzleSide}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                    {txn.timeLabel || '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F1E36] whitespace-nowrap">
                    {formatINR(txn.sales)}
                  </td>
                  <td className="px-4 sm:px-5 py-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatAmount(txn.volume)} L
                  </td>
                  {offerEnabled && (
                    <>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatINR(txn.fivePercent)}
                      </td>
                      <td className="px-4 sm:px-5 py-2.5 text-right font-mono tabular-nums font-semibold text-[#15803D] whitespace-nowrap">
                        {formatINR(txn.offer)}
                      </td>
                    </>
                  )}
                </tr>
              ))
            )}
          </tbody>

          <tfoot>
            <tr className="bg-[#ECFDF3] border-t border-[#86EFAC] font-semibold text-[#14532D]">
              <td colSpan={2} className="px-4 sm:px-5 py-3 whitespace-nowrap">
                {isFiltered
                  ? `Filtered Total (${formatCount(filteredAndSorted.length)})`
                  : `Total (${formatCount(stats.totalTransactions)})`}
              </td>
              <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                {formatINR(isFiltered ? filteredTotals.sales : stats.totalSales)}
              </td>
              <td className="px-4 sm:px-5 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                {formatLiters(isFiltered ? filteredTotals.volume : stats.totalLiters)}
              </td>
              {offerEnabled && (
                <>
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatINR(isFiltered ? filteredTotals.fivePercent : stats.totalFivePercent)}
                  </td>
                  <td className="px-4 sm:px-5 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatINR(isFiltered ? filteredTotals.offer : stats.totalOffer)}
                  </td>
                </>
              )}
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Pagination Bar */}
      {pageSize !== 0 && totalPages > 1 && (
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span className="tabular-nums">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
