/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  LayoutDashboard,
  Calculator,
  FileDown,
  Info,
  Menu,
  X,
  RotateCcw,
  ArrowRight,
  FileSpreadsheet,
} from 'lucide-react';
import type { NavSection, ProcessedReport } from './types/sales';
import {
  ExcelValidationError,
  exportUpdatedExcel,
  parseExcelFile,
} from './utils/excelProcessor';
import { ExcelUploader } from './components/ExcelUploader';
import { DashboardSummary } from './components/DashboardSummary';
import { TransactionTable } from './components/TransactionTable';
import { ReportsPanel } from './components/ReportsPanel';
import { AboutSection } from './components/AboutSection';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.FC<{ className?: string; 'aria-hidden'?: boolean }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'calculator', label: 'Offer Calculator', icon: Calculator },
  { id: 'reports', label: 'Download Reports', icon: FileDown },
  { id: 'about', label: 'About', icon: Info },
];

const STEPS = [
  {
    step: 'STEP 1',
    title: 'Download Sales Report from the Application.',
    description: 'Export your daily fuel station sales sheet in .xlsx or .xls format.',
  },
  {
    step: 'STEP 2',
    title: 'Upload the Excel Here.',
    description: 'Drop your Excel report below. Sales and Volume columns are detected automatically.',
  },
  {
    step: 'STEP 3',
    title: 'Get the Offer Calculator.',
    description: 'View your total sales, total offer, and total liters, then download or share reports.',
  },
];

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [report, setReport] = useState<ProcessedReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [calculateOffer, setCalculateOffer] = useState(true);
  const [offerPercent, setOfferPercent] = useState(5);

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setError(null);
    // Clear previous results so data from two reports is never mixed
    setReport(null);
  };

  const handleInvalidFile = (message: string) => {
    setError(message);
    setSelectedFile(null);
    setReport(null);
  };

  const processWorkbook = async (
    file: File,
    preferredSheetName?: string,
    overrideOfferEnabled?: boolean,
    overrideOfferPercent?: number
  ) => {
    setIsProcessing(true);
    setError(null);
    try {
      const parsed = await parseExcelFile(file, preferredSheetName, {
        calculateOffer: overrideOfferEnabled ?? calculateOffer,
        offerPercent: overrideOfferPercent ?? offerPercent,
      });
      setReport(parsed);
      setActiveNav('dashboard');
    } catch (err) {
      setReport(null);
      if (err instanceof ExcelValidationError) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred while processing the Excel file. Please verify the file and try again.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCalculateOfferChange = (enabled: boolean) => {
    setCalculateOffer(enabled);
    if (report && selectedFile) {
      void processWorkbook(selectedFile, report.sheetName, enabled, offerPercent);
    }
  };

  const handleOfferPercentChange = (percent: number) => {
    setOfferPercent(percent);
    if (report && selectedFile && calculateOffer) {
      void processWorkbook(selectedFile, report.sheetName, calculateOffer, percent);
    }
  };

  const handleCalculate = () => {
    if (!selectedFile) {
      setError('Please upload an Excel file (.xlsx or .xls) before proceeding.');
      return;
    }
    void processWorkbook(selectedFile);
  };

  const handleSheetChange = (sheetName: string) => {
    if (!selectedFile) return;
    void processWorkbook(selectedFile, sheetName);
  };

  const handleDownloadExcel = () => {
    if (!report) return;
    try {
      exportUpdatedExcel(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate the updated Excel file.');
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setReport(null);
    setError(null);
    setIsProcessing(false);
    setActiveNav('dashboard');
  };

  const handleNavigate = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentNavLabel = NAV_ITEMS.find((item) => item.id === activeNav)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen flex bg-[#F4F6FA] text-[#0F1E36]">
      {/* Desktop Sidebar (Dark Navy) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-[#0F1E36] text-white sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-white/10">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="w-7 h-7 rounded-md bg-[#15803D] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4 text-white" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight text-white">ROUND OFF</span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeNav === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#15803D] text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden={true} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-6 py-5 border-t border-white/10 text-xs text-slate-400 leading-relaxed">
          Your Daily Sales &amp; Offer Calculator.
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-[#0F1E36] text-white flex flex-col h-full">
            <div className="h-14 px-5 flex items-center justify-between border-b border-white/10">
              <span className="text-base font-bold tracking-tight text-white whitespace-nowrap">
                ROUND OFF
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-2 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Mobile navigation">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const isActive = activeNav === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavigate(id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#15803D] text-white'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden={true} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="px-5 py-4 border-t border-white/10 text-xs text-slate-400">
              Your Daily Sales &amp; Offer Calculator.
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar (single-row, compact on mobile) */}
        <header className="h-14 lg:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#0F1E36] hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="lg:hidden text-sm font-bold text-[#0F1E36] whitespace-nowrap shrink-0">
                ROUND OFF
              </span>
              <span className="lg:hidden text-slate-300" aria-hidden="true">/</span>
              <span className="text-sm sm:text-base font-semibold text-[#0F1E36] truncate whitespace-nowrap">
                {currentNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs font-medium text-slate-500 whitespace-nowrap">
              By Harsha
            </span>
            {report || selectedFile ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F1E36] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>RESET</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigate('calculator')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Upload Excel</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {/* DASHBOARD VIEW */}
          {activeNav === 'dashboard' && (
            <>
              {/* Hero / Instructions Banner (shown prominently when no report is loaded yet) */}
              {!report && (
                <section className="space-y-6">
                  <div className="bg-[#0F1E36] text-white rounded-lg p-6 sm:p-8">
                    <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-balance">
                      ROUND OFF
                    </h1>
                    <p className="mt-2 text-base sm:text-lg text-slate-300">
                      Your Daily Sales &amp; Offer Calculator.
                    </p>
                    <p className="mt-3 text-sm text-slate-300/90 max-w-[65ch] leading-relaxed">
                      Upload your daily fuel station Excel sales report to view total sales, total offer, and total liters, download updated Excel/PDF/TXT files, and share summaries on WhatsApp.
                    </p>
                  </div>

                  {/* Prominent 3-Step Instructions */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {STEPS.map((item) => (
                      <div
                        key={item.step}
                        className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col"
                      >
                        <span className="text-xs font-bold tracking-wider text-[#15803D]">
                          {item.step}
                        </span>
                        <h2 className="mt-1.5 text-base font-semibold text-[#0F1E36]">
                          {item.title}
                        </h2>
                        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Direct Excel Uploader on Homepage */}
                  <ExcelUploader
                    selectedFile={selectedFile}
                    error={error}
                    isProcessing={isProcessing}
                    hasProcessedReport={false}
                    calculateOffer={calculateOffer}
                    offerPercent={offerPercent}
                    onFileSelect={handleFileSelect}
                    onInvalidFile={handleInvalidFile}
                    onCalculateOfferChange={handleCalculateOfferChange}
                    onOfferPercentChange={handleOfferPercentChange}
                    onCalculate={handleCalculate}
                    onReset={handleReset}
                  />
                </section>
              )}

              {/* Populated Dashboard View (Strictly from uploaded Excel data) */}
              {report && (
                <div className="space-y-6">
                  <DashboardSummary
                    report={report}
                    onDownloadExcel={handleDownloadExcel}
                    onReset={handleReset}
                  />
                  <TransactionTable report={report} />

                  {/* Next Step Prompt to Download Reports Section */}
                  <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F1E36]">
                        Need PDF, TXT, or WhatsApp preview?
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Open Download Reports to export all three formats and review the WhatsApp message before sending.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNavigate('reports')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F1E36] rounded-lg hover:bg-[#172B4D] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                    >
                      <span>Open Download Reports</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* OFFER CALCULATOR VIEW */}
          {activeNav === 'calculator' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-[#0F1E36] tracking-tight">Offer Calculator</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Upload an Excel sales report (.xlsx or .xls) to calculate your daily totals.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {STEPS.map((item) => (
                  <div key={item.step} className="bg-white border border-slate-200 rounded-lg p-4">
                    <span className="text-xs font-bold tracking-wider text-[#15803D]">
                      {item.step}
                    </span>
                    <p className="mt-1 text-sm font-semibold text-[#0F1E36]">{item.title}</p>
                  </div>
                ))}
              </div>

              <ExcelUploader
                selectedFile={selectedFile}
                error={error}
                isProcessing={isProcessing}
                hasProcessedReport={Boolean(report)}
                calculateOffer={calculateOffer}
                offerPercent={offerPercent}
                sheetNames={report?.sheetNames}
                activeSheetName={report?.sheetName}
                onFileSelect={handleFileSelect}
                onInvalidFile={handleInvalidFile}
                onCalculateOfferChange={handleCalculateOfferChange}
                onOfferPercentChange={handleOfferPercentChange}
                onCalculate={handleCalculate}
                onSheetChange={handleSheetChange}
                onReset={handleReset}
              />
            </div>
          )}

          {/* DOWNLOAD REPORTS VIEW */}
          {activeNav === 'reports' && (
            <ReportsPanel
              report={report}
              onDownloadExcel={handleDownloadExcel}
              onGoToUpload={() => handleNavigate('calculator')}
              onReset={handleReset}
            />
          )}

          {/* ABOUT VIEW */}
          {activeNav === 'about' && <AboutSection />}
        </main>

        {/* Quiet Footer */}
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-[1240px] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
            <span>ROUND OFF · Your Daily Sales &amp; Offer Calculator · By Harsha</span>
            <span>All Excel calculations run locally in your browser.</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
