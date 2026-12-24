import type { WorkBook } from 'xlsx';

export type NavSection = 'dashboard' | 'calculator' | 'reports' | 'about';

export type WarningType = 'invalid-value' | 'info' | 'negative-value';

export type NozzleSide = 'NZ1' | 'NZ2' | null;

export interface OfferOptions {
  calculateOffer: boolean;
  offerPercent: number;
}

export interface ReportWarning {
  id: string;
  type: WarningType;
  message: string;
}

export interface TransactionRow {
  /** 1-indexed sequential number among valid transactions after sorting */
  seq: number;
  /** 1-indexed row number in the original Excel sheet */
  excelRow: number;
  /** 0-indexed row index in the original Excel sheet */
  sheetRowIndex: number;
  /** Transaction ID/label extracted from sheet */
  transactionLabel: string;
  /** Optional date string from the sheet */
  dateLabel?: string;
  /** Optional time string extracted from the sheet */
  timeLabel?: string;
  /** Numeric sort key combining date and time (ms or seconds) */
  timeSortKey?: number;
  /** Detected nozzle side from Column D (NZ1 = A Side, NZ2 = B Side) */
  nozzleSide: NozzleSide;
  /** Numeric sales value in INR */
  sales: number;
  /** Numeric volume value in Liters */
  volume: number;
  /** Selected percentage of Sales (0 if offer calculation is disabled) */
  fivePercent: number;
  /** Rounded down to nearest multiple of 5 (0 if offer calculation is disabled) */
  offer: number;
}

export interface DetectedColumns {
  headerRowIndex: number;
  salesColIndex: number;
  salesHeader: string;
  volumeColIndex: number;
  volumeHeader: string;
  transactionColIndex: number | null;
  transactionHeader: string | null;
  dateColIndex: number | null;
  dateHeader: string | null;
  timeColIndex: number | null;
  timeHeader: string | null;
  nozzleColIndex: number | null;
  nozzleColLetter: string | null;
  /** Original Excel column letter for Sales (e.g., "I") */
  salesColLetter: string;
  /** Column letter where percentage will be inserted (e.g., "J") */
  fivePercentColLetter: string;
  /** Column letter where OFFER will be inserted (e.g., "K") */
  offerColLetter: string;
}

export interface NozzleSideTotal {
  liters: number;
  sales: number;
  count: number;
}

export interface SummaryStats {
  totalSales: number;
  totalFivePercent: number;
  totalOffer: number;
  totalLiters: number;
  totalTransactions: number;
  hasNozzleSides: boolean;
  aSide: NozzleSideTotal;
  bSide: NozzleSideTotal;
  combinedSideLiters: number;
  combinedSideSales: number;
  invalidRowCount: number;
}

export interface ProcessedReport {
  fileName: string;
  fileSize: number;
  sheetName: string;
  sheetNames: string[];
  reportDate: string | null;
  processedAt: string;
  offerEnabled: boolean;
  offerPercent: number;
  columns: DetectedColumns;
  transactions: TransactionRow[];
  stats: SummaryStats;
  warnings: ReportWarning[];
  summaryRowIndices: number[];
  /** Retained in memory solely for client-side Updated Excel generation */
  workbook: WorkBook;
  /** Original raw row count in worksheet */
  rawRowCount: number;
}
