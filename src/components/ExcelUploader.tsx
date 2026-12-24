import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Calculator,
  AlertCircle,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { formatFileSize } from '../utils/formatters';
import { validateExcelFile } from '../utils/excelProcessor';

const OFFER_PERCENT_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

interface ExcelUploaderProps {
  selectedFile: File | null;
  error: string | null;
  isProcessing: boolean;
  hasProcessedReport: boolean;
  calculateOffer: boolean;
  offerPercent: number;
  sheetNames?: string[];
  activeSheetName?: string;
  onFileSelect: (file: File) => void;
  onInvalidFile: (message: string) => void;
  onCalculateOfferChange: (enabled: boolean) => void;
  onOfferPercentChange: (percent: number) => void;
  onCalculate: () => void;
  onSheetChange?: (sheetName: string) => void;
  onReset: () => void;
}

export const ExcelUploader: React.FC<ExcelUploaderProps> = ({
  selectedFile,
  error,
  isProcessing,
  hasProcessedReport,
  calculateOffer,
  offerPercent,
  sheetNames,
  activeSheetName,
  onFileSelect,
  onInvalidFile,
  onCalculateOfferChange,
  onOfferPercentChange,
  onCalculate,
  onSheetChange,
  onReset,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleIncomingFile = (file: File | undefined | null) => {
    if (!file) return;
    const validationErr = validateExcelFile(file);
    if (validationErr) {
      onInvalidFile(validationErr);
      return;
    }
    onFileSelect(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    handleIncomingFile(file);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleIncomingFile(file);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-[#0F1E36]">Upload Daily Sales Report</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Accepted formats: .xlsx and .xls · Required columns: Sales, Volume (Liters)
        </p>
      </div>

      {/* Drop Zone */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative rounded-lg border-2 border-dashed transition-colors duration-150 px-5 py-8 sm:py-10 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] ${
          isDragging
            ? 'border-[#15803D] bg-[#ECFDF3]'
            : selectedFile
            ? 'border-[#15803D]/60 bg-[#F6FBF8]'
            : 'border-slate-300 bg-[#F8FAFC] hover:border-[#0F1E36]/40 hover:bg-[#F1F5F9]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          onChange={handleInputChange}
          className="sr-only"
          aria-label="Upload Excel sales report (.xlsx or .xls)"
        />

        <div className="flex flex-col items-center gap-3">
          <div
            className={`w-12 h-12 rounded-lg flex items-center justify-center ${
              selectedFile ? 'bg-[#15803D] text-white' : 'bg-[#0F1E36] text-white'
            }`}
          >
            {selectedFile ? (
              <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />
            ) : (
              <Upload className="w-6 h-6" aria-hidden="true" />
            )}
          </div>

          {selectedFile ? (
            <div className="space-y-1">
              <p className="text-sm sm:text-base font-semibold text-[#0F1E36] break-all">
                {selectedFile.name}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {formatFileSize(selectedFile.size)} · Ready for calculation · Click to replace file
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-sm sm:text-base font-medium text-[#0F1E36]">
                Drag and drop your Excel file here, or{' '}
                <span className="text-[#15803D] underline underline-offset-2">browse</span>
              </p>
              <p className="text-xs text-slate-500">
                Only .xlsx and .xls spreadsheets are accepted (PDF, CSV, and images are rejected)
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Offer Calculation Option & Percentage Dropdown */}
      <div className="mt-4 rounded-lg border border-slate-200 bg-[#F8FAFC] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#0F1E36] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={calculateOffer}
            onChange={(e) => onCalculateOfferChange(e.target.checked)}
            className="w-4 h-4 accent-[#15803D] rounded cursor-pointer"
          />
          <span>Calculate Offer for this report</span>
        </label>

        <div className="flex items-center gap-2.5">
          <label
            htmlFor="offer-percent-select"
            className={`text-xs font-medium whitespace-nowrap ${
              calculateOffer ? 'text-slate-600' : 'text-slate-400'
            }`}
          >
            Offer Percentage
          </label>
          <select
            id="offer-percent-select"
            value={offerPercent}
            disabled={!calculateOffer}
            onChange={(e) => onOfferPercentChange(Number(e.target.value))}
            className="border border-slate-300 rounded-md px-3 py-1.5 text-sm font-mono tabular-nums font-medium text-[#0F1E36] bg-white disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#15803D] min-h-[38px]"
          >
            {OFFER_PERCENT_OPTIONS.map((pct) => (
              <option key={pct} value={pct}>
                {pct}%
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Multi-sheet selector if workbook has more than 1 sheet */}
      {sheetNames && sheetNames.length > 1 && onSheetChange && (
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2 text-sm">
          <label htmlFor="sheet-select" className="text-slate-600 font-medium whitespace-nowrap">
            Active Worksheet:
          </label>
          <select
            id="sheet-select"
            value={activeSheetName}
            onChange={(e) => onSheetChange(e.target.value)}
            className="border border-slate-300 rounded-md px-3 py-1.5 text-sm text-[#0F1E36] bg-white focus-visible:outline-2 focus-visible:outline-[#15803D]"
          >
            {sheetNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
          <p className="leading-snug">{error}</p>
        </div>
      )}

      {/* Action Bar */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-slate-100">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
          <span>Processed locally in your browser. Sales data never leaves your device.</span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {(selectedFile || hasProcessedReport) && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-[#0F1E36] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>RESET</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCalculate}
            disabled={!selectedFile || isProcessing}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] flex-1 sm:flex-initial"
          >
            <Calculator className="w-4 h-4" aria-hidden="true" />
            <span>
              {isProcessing
                ? 'Processing...'
                : calculateOffer
                ? 'Calculate Offer'
                : 'Process Report'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
