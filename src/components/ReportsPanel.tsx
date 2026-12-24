import React, { useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  FileDown,
  MessageCircle,
  Copy,
  Check,
  Calendar,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import type { ProcessedReport } from '../types/sales';
import { formatCount, formatINR, formatLiters } from '../utils/formatters';
import {
  buildTxtReport,
  buildWhatsAppMessage,
  exportPdfSummary,
  exportTxtReport,
  getWhatsAppShareUrl,
} from '../utils/reportExports';

interface ReportsPanelProps {
  report: ProcessedReport | null;
  onDownloadExcel: () => void;
  onGoToUpload: () => void;
  onReset: () => void;
}

export const ReportsPanel: React.FC<ReportsPanelProps> = ({
  report,
  onDownloadExcel,
  onGoToUpload,
  onReset,
}) => {
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [copiedTxt, setCopiedTxt] = useState(false);

  if (!report) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 sm:p-12 text-center max-w-2xl mx-auto">
        <div className="w-12 h-12 rounded-lg bg-[#0F1E36] text-white flex items-center justify-center mx-auto mb-4">
          <FileDown className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-semibold text-[#0F1E36]">No Sales Report Loaded</h2>
        <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto leading-relaxed">
          Upload and calculate your daily Excel sales report first. Once processed, you can download the updated Excel file, printable PDF summary, TXT report, and share the summary on WhatsApp.
        </p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer min-h-[42px]"
        >
          <span>Upload Excel Report</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const whatsAppMessage = buildWhatsAppMessage(report);
  const whatsAppUrl = getWhatsAppShareUrl(report);
  const txtContent = buildTxtReport(report);

  const handleCopy = async (text: string, target: 'whatsapp' | 'txt') => {
    try {
      await navigator.clipboard.writeText(text);
      if (target === 'whatsapp') {
        setCopiedWhatsApp(true);
        setTimeout(() => setCopiedWhatsApp(false), 2000);
      } else {
        setCopiedTxt(true);
        setTimeout(() => setCopiedTxt(false), 2000);
      }
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className="space-y-6">
      {/* Report Date & Verification Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#0F1E36]">Download &amp; Share Reports</h2>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {report.fileName} · {formatINR(report.stats.totalSales)} sales
            {report.offerEnabled ? ` · ${formatINR(report.stats.totalOffer)} offer (${report.offerPercent}%)` : ''}
            {' '}· {formatLiters(report.stats.totalLiters)} · {formatCount(report.stats.totalTransactions)} transactions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {report.reportDate && (
            <div className="inline-flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 bg-[#F8FAFC] min-h-[40px]">
              <Calendar className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <span className="text-xs text-slate-500 whitespace-nowrap">Report Date:</span>
              <span className="text-xs font-semibold font-mono tabular-nums text-[#0F1E36] whitespace-nowrap">
                {report.reportDate}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>RESET</span>
          </button>
        </div>
      </div>

      {/* Three Download Options */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* A. Updated Excel */}
        <article className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-[#ECFDF3] text-[#15803D] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Option A</p>
              <h3 className="text-base font-semibold text-[#0F1E36]">Updated Excel Report</h3>
            </div>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed flex-1">
            {report.offerEnabled ? (
              <>
                Preserves your original workbook and data while inserting{' '}
                <span className="font-medium text-[#0F1E36]">{report.offerPercent}%</span> and{' '}
                <span className="font-medium text-[#0F1E36]">OFFER</span> columns immediately next to Sales along with updated summary totals.
              </>
            ) : (
              'Preserves your original workbook and data with updated Sales and Volume totals.'
            )}
          </p>
          <button
            type="button"
            onClick={onDownloadExcel}
            className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer min-h-[42px]"
          >
            <FileDown className="w-4 h-4" aria-hidden="true" />
            <span>DOWNLOAD UPDATED EXCEL</span>
          </button>
        </article>

        {/* B. PDF Summary */}
        <article className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-[#0F1E36]/10 text-[#0F1E36] flex items-center justify-center shrink-0">
              <FileDown className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Option B</p>
              <h3 className="text-base font-semibold text-[#0F1E36]">PDF Summary</h3>
            </div>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed flex-1">
            {report.offerEnabled ? (
              <>
                Generates a clean, printable <span className="font-medium text-[#0F1E36]">ROUND OFF – DAILY SALES REPORT</span> PDF with report date, Total Sales, Total {report.offerPercent}%, Total OFFER, Total LITERS, Total Transactions, and the transaction breakdown table.
              </>
            ) : (
              <>
                Generates a clean, printable <span className="font-medium text-[#0F1E36]">ROUND OFF – DAILY SALES REPORT</span> PDF with report date, Total Sales, Total LITERS, Total Transactions, and the transaction breakdown table.
              </>
            )}
          </p>
          <button
            type="button"
            onClick={() => exportPdfSummary(report)}
            className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F1E36] rounded-lg hover:bg-[#172B4D] transition-colors cursor-pointer min-h-[42px]"
          >
            <FileDown className="w-4 h-4" aria-hidden="true" />
            <span>Download PDF Summary</span>
          </button>
        </article>

        {/* C. TXT Report */}
        <article className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Option C</p>
              <h3 className="text-base font-semibold text-[#0F1E36]">TXT Report</h3>
            </div>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed flex-1">
            Downloads a lightweight plain-text daily summary ready for email, records, or quick copying across station devices. All figures match the dashboard and Excel totals exactly.
          </p>
          <div className="mt-6 flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportTxtReport(report)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F1E36] rounded-lg hover:bg-[#172B4D] transition-colors cursor-pointer min-h-[42px]"
            >
              <FileDown className="w-4 h-4" aria-hidden="true" />
              <span>Download TXT</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopy(txtContent, 'txt')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer min-h-[42px]"
              aria-label="Copy TXT report"
            >
              {copiedTxt ? <Check className="w-4 h-4 text-[#15803D]" /> : <Copy className="w-4 h-4" />}
              <span>{copiedTxt ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </article>
      </div>

      {/* WhatsApp Share Section */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-3 lg:max-w-md">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#ECFDF3] text-[#15803D] flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-[#0F1E36]">WhatsApp Share Report</h3>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Opens WhatsApp Mobile or WhatsApp Web with your verified daily sales summary pre-filled. You choose the contact or group and confirm before sending—nothing is ever sent automatically.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>SHARE REPORT ON WHATSAPP</span>
              </a>
              <button
                type="button"
                onClick={() => handleCopy(whatsAppMessage, 'whatsapp')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#0F1E36] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap min-h-[44px]"
              >
                {copiedWhatsApp ? (
                  <Check className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{copiedWhatsApp ? 'Message Copied' : 'Copy Message'}</span>
              </button>
            </div>
          </div>

          <div className="flex-1 lg:max-w-lg">
            <p className="text-xs font-medium text-slate-500 mb-2">Message Preview</p>
            <pre className="whitespace-pre-wrap font-mono text-xs sm:text-[13px] leading-relaxed text-[#0F1E36] bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 overflow-x-auto">
              {whatsAppMessage}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
};
