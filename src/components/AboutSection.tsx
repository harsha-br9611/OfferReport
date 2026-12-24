import React from 'react';
import { ShieldCheck, Calculator, FileSpreadsheet, MessageCircle } from 'lucide-react';

export const AboutSection: React.FC = () => {
  return (
    <div className="space-y-6 max-w-4xl">
      <section className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8">
        <h2 className="text-2xl font-bold text-[#0F1E36] tracking-tight">About ROUND OFF</h2>
        <p className="mt-1 text-sm font-medium text-[#15803D]">
          Your Daily Sales &amp; Offer Calculator
        </p>
        <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed max-w-[68ch]">
          ROUND OFF is a browser-based utility built for daily fuel station sales management. It turns exported Excel sales sheets into verified daily totals, downloadable reports, and ready-to-share WhatsApp summaries—without manual spreadsheet editing, logins, or external file uploads.
        </p>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
        <div className="p-5 sm:p-6 flex items-start gap-4">
          <ShieldCheck className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h4 className="text-sm font-semibold text-[#0F1E36]">Local Browser Privacy</h4>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              Excel files are parsed, calculated, and exported directly inside your browser. Confidential station sales records are never uploaded to external servers or stored in any database.
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6 flex items-start gap-4">
          <FileSpreadsheet className="w-5 h-5 text-[#0F1E36] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h4 className="text-sm font-semibold text-[#0F1E36]">Supported Excel Reports</h4>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              Accepts <span className="font-mono text-xs">.xlsx</span> and <span className="font-mono text-xs">.xls</span> files containing <span className="font-medium text-[#0F1E36]">Sales</span> and <span className="font-medium text-[#0F1E36]">Volume (Liters)</span> columns. Automatically detects columns, excludes pre-existing summary totals from transaction counts, and preserves original sheets when exporting.
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6 flex items-start gap-4">
          <Calculator className="w-5 h-5 text-[#0F1E36] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h4 className="text-sm font-semibold text-[#0F1E36]">Consistent Daily Totals</h4>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              Totals displayed in the dashboard cards, transaction table footer, updated Excel workbook, PDF summary, TXT report, and WhatsApp message all derive from the same calculation output.
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6 flex items-start gap-4">
          <MessageCircle className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h4 className="text-sm font-semibold text-[#0F1E36]">Safe WhatsApp Sharing</h4>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              Uses the official WhatsApp click-to-chat URL so you always pick your recipient or group and confirm before sending.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
