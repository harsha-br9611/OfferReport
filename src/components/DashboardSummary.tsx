import React from 'react';
import {
  IndianRupee,
  Gift,
  Fuel,
  Receipt,
  FileDown,
  MessageCircle,
  AlertTriangle,
  Info,
  RotateCcw,
  Calendar,
} from 'lucide-react';
import type { ProcessedReport } from '../types/sales';
import {
  formatCount,
  formatINR,
  formatLiters,
} from '../utils/formatters';
import { getWhatsAppShareUrl } from '../utils/reportExports';

interface DashboardSummaryProps {
  report: ProcessedReport;
  onDownloadExcel: () => void;
  onReset: () => void;
}

export const DashboardSummary: React.FC<DashboardSummaryProps> = ({
  report,
  onDownloadExcel,
  onReset,
}) => {
  const {
    stats,
    columns,
    warnings,
    reportDate,
    fileName,
    sheetName,
    processedAt,
    offerEnabled,
    offerPercent,
  } = report;
  const whatsappUrl = getWhatsAppShareUrl(report);

  return (
    <div className="space-y-6">
      {/* Report Context & Primary Actions Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="font-medium text-[#0F1E36] truncate max-w-[260px]">{fileName}</span>
            <span aria-hidden="true">·</span>
            <span>Sheet: {sheetName}</span>
            <span aria-hidden="true">·</span>
            <span>Processed {processedAt}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span>Detected Sales column: {columns.salesHeader}</span>
            <span aria-hidden="true">·</span>
            <span>Volume column: {columns.volumeHeader}</span>
            {offerEnabled && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#15803D] font-medium">Offer: {offerPercent}%</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {reportDate && (
            <div className="inline-flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] min-h-[40px]">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <span className="text-xs text-slate-500 whitespace-nowrap">Date:</span>
              <span className="text-xs font-semibold text-[#0F1E36] font-mono tabular-nums whitespace-nowrap">
                {reportDate}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onDownloadExcel}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0F1E36] rounded-lg hover:bg-[#172B4D] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <FileDown className="w-4 h-4" aria-hidden="true" />
            <span>DOWNLOAD UPDATED EXCEL</span>
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>SHARE REPORT ON WHATSAPP</span>
          </a>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            aria-label="Reset report"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>RESET</span>
          </button>
        </div>
      </div>

      {/* Validation Warnings */}
      {warnings.length > 0 && (
        <div className="space-y-2.5">
          {warnings.map((w) => {
            const isInfo = w.type === 'info';
            return (
              <div
                key={w.id}
                role="status"
                className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${
                  isInfo
                    ? 'border-slate-200 bg-white text-slate-700'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                {isInfo ? (
                  <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#0F1E36]" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
                )}
                <p className="leading-snug">{w.message}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Primary Summary Cards */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          offerEnabled ? 'xl:grid-cols-4' : 'xl:grid-cols-3'
        } gap-4`}
      >
        {/* TOTAL SALES with A Side / B Side breakdown below */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-slate-500">
              TOTAL SALES
            </span>
            <IndianRupee className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-[#0F1E36] tracking-tight break-words">
            {formatINR(stats.totalSales)}
          </p>

          {stats.hasNozzleSides ? (
            <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>A Side (NZ1)</span>
                <span className="font-mono tabular-nums font-medium text-[#0F1E36]">
                  {formatINR(stats.aSide.sales)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>B Side (NZ2)</span>
                <span className="font-mono tabular-nums font-medium text-[#0F1E36]">
                  {formatINR(stats.bSide.sales)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-100 font-semibold text-[#15803D]">
                <span>NZ1 + NZ2 Total</span>
                <span className="font-mono tabular-nums">
                  {formatINR(stats.combinedSideSales)}
                </span>
              </div>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-slate-500">Sum of valid transaction sales</p>
          )}
        </div>

        {/* TOTAL OFFER (only when offer calculation is opted in) */}
        {offerEnabled && (
          <div className="bg-[#ECFDF3] border border-[#86EFAC] rounded-lg p-5 flex flex-col">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[#15803D]">
                TOTAL OFFER
              </span>
              <Gift className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
            </div>
            <p className="mt-3 text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-[#14532D] tracking-tight break-words">
              {formatINR(stats.totalOffer)}
            </p>
            <p className="mt-3 pt-3 border-t border-[#86EFAC]/60 text-xs text-[#166534] flex items-center justify-between">
              <span>Total {offerPercent}%</span>
              <span className="font-mono tabular-nums font-semibold">
                {formatINR(stats.totalFivePercent)}
              </span>
            </p>
          </div>
        )}

        {/* TOTAL LITERS with A Side / B Side breakdown below */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-slate-500">
              TOTAL LITERS
            </span>
            <Fuel className="w-4 h-4 text-[#0F1E36]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-[#0F1E36] tracking-tight break-words">
            {formatLiters(stats.totalLiters)}
          </p>

          {stats.hasNozzleSides ? (
            <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>A Side (NZ1)</span>
                <span className="font-mono tabular-nums font-medium text-[#0F1E36]">
                  {formatLiters(stats.aSide.liters)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>B Side (NZ2)</span>
                <span className="font-mono tabular-nums font-medium text-[#0F1E36]">
                  {formatLiters(stats.bSide.liters)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-100 font-semibold text-[#15803D]">
                <span>NZ1 + NZ2 Total</span>
                <span className="font-mono tabular-nums">
                  {formatLiters(stats.combinedSideLiters)}
                </span>
              </div>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-slate-500">Sum of numeric fuel volume</p>
          )}
        </div>

        {/* TOTAL TRANSACTIONS */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-slate-500">
              TOTAL TRANSACTIONS
            </span>
            <Receipt className="w-4 h-4 text-[#0F1E36]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-[#0F1E36] tracking-tight">
            {formatCount(stats.totalTransactions)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Completed sales transactions</p>
        </div>
      </div>

      {/* Nozzle Side Summary Strip (NZ1 = A Side, NZ2 = B Side) */}
      {stats.hasNozzleSides && (
        <div className="bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 grid grid-cols-1 sm:grid-cols-3">
          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">A Side Total (NZ1)</p>
            <p className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#0F1E36]">
              {formatINR(stats.aSide.sales)}
            </p>
            <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-500">
              {formatLiters(stats.aSide.liters)}
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">B Side Total (NZ2)</p>
            <p className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#0F1E36]">
              {formatINR(stats.bSide.sales)}
            </p>
            <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-500">
              {formatLiters(stats.bSide.liters)}
            </p>
          </div>

          <div className="p-4 sm:p-5 bg-[#F6FBF8]">
            <p className="text-xs font-medium text-[#15803D]">NZ1 + NZ2 Total</p>
            <p className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#14532D]">
              {formatINR(stats.combinedSideSales)}
            </p>
            <p className="mt-0.5 text-xs font-mono tabular-nums text-[#166534]">
              {formatLiters(stats.combinedSideLiters)}
            </p>
          </div>
        </div>
      )}

      {/* Disclaimer Note */}
      <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#0F1E36]" aria-hidden="true" />
        <p className="leading-relaxed">
          <span className="font-semibold text-[#0F1E36]">Note:</span> These calculations are based on the spreadsheet and information provided. Subject to recheck and confirmation.
        </p>
      </div>
    </div>
  );
};
