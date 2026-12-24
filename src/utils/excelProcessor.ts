import * as XLSX from 'xlsx';
import type { WorkBook, WorkSheet, CellObject, Range } from 'xlsx';
import type {
  DetectedColumns,
  NozzleSide,
  OfferOptions,
  ProcessedReport,
  ReportWarning,
  SummaryStats,
  TransactionRow,
} from '../types/sales';
import {
  calculateOfferFromSales,
  formatDateDDMMYYYY,
  sanitizeFilenameSegment,
} from './formatters';

const ALLOWED_EXTENSIONS = ['.xlsx', '.xls'];
const DEFAULT_OFFER_OPTIONS: OfferOptions = {
  calculateOffer: true,
  offerPercent: 5,
};

export class ExcelValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExcelValidationError';
  }
}

export function validateExcelFile(file: File): string | null {
  if (!file) return 'Please select an Excel file (.xlsx or .xls) to upload.';

  const lowerName = file.name.toLowerCase();
  const isValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

  if (!isValidExt) {
    const parts = file.name.split('.');
    const ext = parts.length > 1 ? `.${parts[parts.length - 1].toLowerCase()}` : 'unknown';
    return `Unsupported file format (${ext}). ROUND OFF only accepts Excel files (.xlsx or .xls). PDF, CSV, images, and other formats are not supported.`;
  }

  if (file.size === 0) {
    return 'The uploaded Excel file is empty (0 bytes). Please upload a valid sales report.';
  }

  return null;
}

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[₹]/g, ' rs ')
    .replace(/[_\-.:/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Match score for Sales column (higher is more specific) */
function scoreSalesHeader(raw: string): number {
  const h = normalizeHeader(raw);
  if (!h) return 0;

  if (
    /\b(rate|price|per liter|per litre|\/l|\/ltr|unit price|discount|offer|tax|gst|vat|cgst|sgst|volume|liter|litre|qty|quantity|count|no\.?|id|5%)\b/.test(
      h
    )
  ) {
    return 0;
  }

  if (h === 'sales' || h === 'sale') return 100;
  if (h === 'sales amount' || h === 'sale amount' || h === 'total sales') return 95;
  if (h === 'net sales' || h === 'gross sales' || h === 'sales rs' || h === 'sales inr') return 90;
  if (h.includes('sales') && (h.includes('amount') || h.includes('value') || h.includes('rs') || h.includes('inr'))) {
    return 85;
  }
  if (h.includes('sales') || h.includes('sale amount')) return 80;
  if (h === 'amount' || h === 'total amount' || h === 'bill amount' || h === 'net amount') return 60;
  if (h === 'value' || h === 'total value') return 45;
  return 0;
}

/** Match score for Volume (Liters) column */
function scoreVolumeHeader(raw: string): number {
  const h = normalizeHeader(raw);
  if (!h) return 0;

  if (/\b(rate|price|per liter|per litre|\/l|\/ltr|sales|amount|offer|discount|value)\b/.test(h)) {
    return 0;
  }

  if (h === 'volume (liters)' || h === 'volume (litres)' || h === 'volume liters' || h === 'volume litres') return 100;
  if (h === 'volume' || h === 'liters' || h === 'litres') return 95;
  if (h.includes('volume') && (h.includes('l') || h.includes('ltr'))) return 92;
  if (h.includes('volume')) return 88;
  if (h.includes('liter') || h.includes('litre')) return 85;
  if (h === 'qty (l)' || h === 'qty (ltr)' || h === 'qty l' || h === 'qty ltr' || h === 'quantity (liters)') return 82;
  if (h === 'ltr' || h === 'ltrs' || h === 'vol') return 75;
  if (h === 'quantity' || h === 'qty' || h === 'fuel qty') return 60;
  return 0;
}

/** Match score for Transaction ID column */
function scoreTransactionHeader(raw: string): number {
  const h = normalizeHeader(raw);
  if (!h) return 0;
  if (/\b(date|time|sales|amount|volume|liter|litre|qty|offer|rate|price)\b/.test(h)) return 0;

  if (h === 'transaction' || h === 'transaction id' || h === 'txn id' || h === 'txn no') return 100;
  if (h === 'txn' || h === 'transaction no' || h === 'transaction number') return 95;
  if (h === 'bill no' || h === 'invoice no' || h === 'receipt no' || h === 'voucher no') return 85;
  if (h === 's no' || h === 'sr no' || h === 'sl no' || h === 'serial no' || h === 'no' || h === 'id') return 70;
  if (h.includes('transaction') || h.includes('txn') || h.includes('invoice') || h.includes('receipt') || h.includes('bill')) {
    return 65;
  }
  return 0;
}

/** Match score for Date column */
function scoreDateHeader(raw: string): number {
  const h = normalizeHeader(raw);
  if (!h) return 0;
  if (h === 'date' || h === 'txn date' || h === 'transaction date' || h === 'sale date' || h === 'bill date' || h === 'date time' || h === 'datetime') return 100;
  if (h.includes('date')) return 75;
  return 0;
}

/** Match score for Time column */
function scoreTimeHeader(raw: string): number {
  const h = normalizeHeader(raw);
  if (!h) return 0;
  if (h === 'time' || h === 'txn time' || h === 'transaction time' || h === 'sale time' || h === 'bill time' || h === 'timestamp') return 100;
  if (h.includes('time') && !h.includes('date')) return 80;
  return 0;
}

/** Parse NZ1 / NZ2 nozzle identifier from a cell */
function parseNozzleSide(value: unknown): NozzleSide {
  if (value === null || value === undefined) return null;
  const text = String(value).trim().toUpperCase();
  if (!text) return null;

  if (/^NZ\s*[-_]?\s*0?1\b/.test(text) || /\bNZ\s*[-_]?\s*0?1$/.test(text) || /^NOZZLE\s*[-_]?\s*0?1\b/.test(text)) {
    return 'NZ1';
  }
  if (/^NZ\s*[-_]?\s*0?2\b/.test(text) || /\bNZ\s*[-_]?\s*0?2$/.test(text) || /^NOZZLE\s*[-_]?\s*0?2\b/.test(text)) {
    return 'NZ2';
  }
  if (/\bNZ1\b/.test(text)) return 'NZ1';
  if (/\bNZ2\b/.test(text)) return 'NZ2';
  return null;
}

/** Match score for Nozzle column (used as fallback if Column D does not hold NZ1/NZ2) */
function scoreNozzleHeader(raw: string): number {
  const h = normalizeHeader(raw);
  if (!h) return 0;
  if (h === 'nozzle' || h === 'nozzle id' || h === 'nozzle no' || h === 'nz' || h === 'nz id' || h === 'side') return 100;
  if (h.includes('nozzle') || h.includes('nz')) return 80;
  return 0;
}

/** Convert Excel cell value into a finite number, or null if non-numeric/empty */
function parseNumericCell(value: unknown): { kind: 'empty' } | { kind: 'number'; value: number } | { kind: 'invalid' } {
  if (value === null || value === undefined) return { kind: 'empty' };
  if (typeof value === 'number') {
    return Number.isFinite(value) ? { kind: 'number', value } : { kind: 'invalid' };
  }
  if (typeof value === 'boolean') return { kind: 'invalid' };

  const str = String(value).trim();
  if (!str || str === '-' || str === '--' || str.toUpperCase() === 'N/A') {
    return { kind: 'empty' };
  }

  const cleaned = str
    .replace(/₹/g, '')
    .replace(/\b(rs\.?|inr|liters?|litres?|ltrs?|l)\b/gi, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '')
    .trim();

  if (!cleaned) return { kind: 'empty' };
  if (!/^[-+]?(\d+(\.\d+)?|\.\d+)$/.test(cleaned)) {
    return { kind: 'invalid' };
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? { kind: 'number', value: parsed } : { kind: 'invalid' };
}

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

/** Format an Excel serial date or date string cleanly */
function parseDateValue(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return formatDateDDMMYYYY(value);
  }

  if (typeof value === 'number' && value > 25000 && value < 70000) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${String(parsed.d).padStart(2, '0')}/${String(parsed.m).padStart(2, '0')}/${parsed.y}`;
    }
  }

  const str = String(value).trim();
  if (!str) return null;

  const dmy = str.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (dmy) {
    return `${dmy[1].padStart(2, '0')}/${dmy[2].padStart(2, '0')}/${dmy[3]}`;
  }

  const ymd = str.match(/\b(\d{4})[/-](\d{1,2})[/-](\d{1,2})\b/);
  if (ymd) {
    return `${ymd[3].padStart(2, '0')}/${ymd[2].padStart(2, '0')}/${ymd[1]}`;
  }

  const dMonY = str.match(/\b(\d{1,2})[\s\-/,.]+([A-Za-z]{3,9})[\s\-/,.]+(\d{4})\b/);
  if (dMonY) {
    const m = MONTH_MAP[dMonY[2].toLowerCase()];
    if (m) return `${dMonY[1].padStart(2, '0')}/${m}/${dMonY[3]}`;
  }

  const monDY = str.match(/\b([A-Za-z]{3,9})[\s\-/]+(\d{1,2})[\s\-/,.]+(\d{4})\b/);
  if (monDY) {
    const m = MONTH_MAP[monDY[1].toLowerCase()];
    if (m) return `${monDY[2].padStart(2, '0')}/${m}/${monDY[3]}`;
  }

  const dmyShort = str.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2})\b/);
  if (dmyShort) {
    const yr = Number(dmyShort[3]);
    const fullYear = yr >= 70 ? 1900 + yr : 2000 + yr;
    return `${dmyShort[1].padStart(2, '0')}/${dmyShort[2].padStart(2, '0')}/${fullYear}`;
  }

  return null;
}

/** Format HH:mm or HH:mm:ss cleanly */
function formatClockTime(hours: number, minutes: number, seconds: number = 0): string {
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  if (seconds > 0) {
    return `${hh}:${mm}:${String(seconds).padStart(2, '0')}`;
  }
  return `${hh}:${mm}`;
}

/** Extract time string and numeric sort value (seconds since midnight) from a cell */
function parseTimeValue(
  value: unknown,
  allowZeroTime: boolean
): { label: string; seconds: number } | null {
  if (value === null || value === undefined || value === '') return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const h = value.getHours();
    const m = value.getMinutes();
    const s = value.getSeconds();
    if (!allowZeroTime && h === 0 && m === 0 && s === 0) return null;
    return {
      label: formatClockTime(h, m, s),
      seconds: h * 3600 + m * 60 + s,
    };
  }

  if (typeof value === 'number') {
    // Fraction of day (0..1) or Excel serial date with time component
    const fraction = value >= 0 && value < 1 ? value : value > 25000 && value < 70000 ? value - Math.floor(value) : -1;
    if (fraction >= 0) {
      if (!allowZeroTime && fraction === 0) return null;
      const totalSeconds = Math.round(fraction * 86400) % 86400;
      const h = Math.floor(totalSeconds / 3600);
      const m = Math.floor((totalSeconds % 3600) / 60);
      const s = totalSeconds % 60;
      return {
        label: formatClockTime(h, m, s),
        seconds: totalSeconds,
      };
    }
    return null;
  }

  const str = String(value).trim();
  if (!str) return null;

  // Match HH:mm(:ss) with optional AM/PM
  const match = str.match(/\b(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?\b/i);
  if (match) {
    let h = Number(match[1]);
    const m = Number(match[2]);
    const s = match[3] ? Number(match[3]) : 0;
    const ampm = match[4]?.toUpperCase();

    if (m >= 0 && m < 60 && s >= 0 && s < 60) {
      if (ampm === 'PM' && h >= 1 && h < 12) h += 12;
      if (ampm === 'AM' && h === 12) h = 0;
      if (h >= 0 && h < 24) {
        return {
          label: formatClockTime(h, m, s),
          seconds: h * 3600 + m * 60 + s,
        };
      }
    }
  }

  return null;
}

/** Convert DD/MM/YYYY + seconds into a numeric chronological sort key */
function buildSortKey(dateLabel?: string, timeSeconds?: number): number | undefined {
  let dayMs = 0;
  let hasDate = false;
  if (dateLabel) {
    const parts = dateLabel.split('/');
    if (parts.length === 3) {
      const d = Number(parts[0]);
      const m = Number(parts[1]) - 1;
      const y = Number(parts[2]);
      if (Number.isFinite(d) && Number.isFinite(m) && Number.isFinite(y)) {
        dayMs = Date.UTC(y, m, d);
        hasDate = true;
      }
    }
  }
  if (!hasDate && timeSeconds === undefined) return undefined;
  return dayMs + (timeSeconds ?? 0) * 1000;
}

/** Check if a row represents a summary/total row rather than an individual transaction */
function isSummaryRow(row: unknown[], headerRowIndex: number, rowIndex: number): boolean {
  if (rowIndex <= headerRowIndex) return false;
  for (const cell of row) {
    if (typeof cell !== 'string') continue;
    const norm = normalizeHeader(cell);
    if (!norm) continue;
    if (
      /^(grand total|sub total|subtotal|total|net total|overall total|daily total|summary|average|avg|sum|total sales|total offer|total volume|total liters|total litres|total transactions|count)$/.test(
        norm
      )
    ) {
      return true;
    }
    if (/^(grand total|total)\b/.test(norm) && norm.length <= 28) {
      return true;
    }
  }
  return false;
}

/** Check if a row is completely blank */
function isRowBlank(row: unknown[]): boolean {
  return row.every((cell) => cell === null || cell === undefined || String(cell).trim() === '');
}

/** Scan rows to detect header row and required columns */
function detectColumns(rows: unknown[][]): {
  columns: DetectedColumns | null;
  hasSalesAnywhere: boolean;
  hasVolumeAnywhere: boolean;
} {
  let bestScore = 0;
  let best: DetectedColumns | null = null;
  let hasSalesAnywhere = false;
  let hasVolumeAnywhere = false;

  const scanLimit = Math.min(rows.length, 30);

  for (let r = 0; r < scanLimit; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;

    let bestSalesIdx = -1;
    let bestSalesScore = 0;
    let bestVolIdx = -1;
    let bestVolScore = 0;
    let bestTxnIdx = -1;
    let bestTxnScore = 0;
    let bestDateIdx = -1;
    let bestDateScore = 0;
    let bestTimeIdx = -1;
    let bestTimeScore = 0;
    let bestNozzleIdx = -1;
    let bestNozzleScore = 0;

    for (let c = 0; c < row.length; c++) {
      const raw = row[c];
      if (raw === null || raw === undefined || String(raw).trim() === '') continue;

      const sScore = scoreSalesHeader(String(raw));
      const vScore = scoreVolumeHeader(String(raw));
      const tScore = scoreTransactionHeader(String(raw));
      const dScore = scoreDateHeader(String(raw));
      const tmScore = scoreTimeHeader(String(raw));
      const nzScore = scoreNozzleHeader(String(raw));

      if (sScore > 0) hasSalesAnywhere = true;
      if (vScore > 0) hasVolumeAnywhere = true;

      if (sScore > bestSalesScore) {
        bestSalesScore = sScore;
        bestSalesIdx = c;
      }
      if (vScore > bestVolScore) {
        bestVolScore = vScore;
        bestVolIdx = c;
      }
      if (tScore > bestTxnScore) {
        bestTxnScore = tScore;
        bestTxnIdx = c;
      }
      if (dScore > bestDateScore) {
        bestDateScore = dScore;
        bestDateIdx = c;
      }
      if (tmScore > bestTimeScore) {
        bestTimeScore = tmScore;
        bestTimeIdx = c;
      }
      if (nzScore > bestNozzleScore) {
        bestNozzleScore = nzScore;
        bestNozzleIdx = c;
      }
    }

    if (bestSalesIdx >= 0 && bestSalesIdx === bestVolIdx) {
      if (bestSalesScore >= bestVolScore) {
        bestVolIdx = -1;
        bestVolScore = 0;
      } else {
        bestSalesIdx = -1;
        bestSalesScore = 0;
      }
    }

    if (bestSalesIdx >= 0 && bestVolIdx >= 0) {
      const combined =
        bestSalesScore + bestVolScore + bestTxnScore * 0.1 + bestDateScore * 0.05 + bestTimeScore * 0.05;
      if (combined > bestScore) {
        bestScore = combined;
        const safeTxnIdx =
          bestTxnIdx >= 0 && bestTxnIdx !== bestSalesIdx && bestTxnIdx !== bestVolIdx ? bestTxnIdx : null;
        const safeDateIdx =
          bestDateIdx >= 0 && bestDateIdx !== bestSalesIdx && bestDateIdx !== bestVolIdx ? bestDateIdx : null;
        const safeTimeIdx =
          bestTimeIdx >= 0 && bestTimeIdx !== bestSalesIdx && bestTimeIdx !== bestVolIdx ? bestTimeIdx : null;
        const safeNozzleHeaderIdx =
          bestNozzleIdx >= 0 && bestNozzleIdx !== bestSalesIdx && bestNozzleIdx !== bestVolIdx ? bestNozzleIdx : null;

        best = {
          headerRowIndex: r,
          salesColIndex: bestSalesIdx,
          salesHeader: String(row[bestSalesIdx]).trim(),
          volumeColIndex: bestVolIdx,
          volumeHeader: String(row[bestVolIdx]).trim(),
          transactionColIndex: safeTxnIdx,
          transactionHeader: safeTxnIdx !== null ? String(row[safeTxnIdx]).trim() : null,
          dateColIndex: safeDateIdx,
          dateHeader: safeDateIdx !== null ? String(row[safeDateIdx]).trim() : null,
          timeColIndex: safeTimeIdx,
          timeHeader: safeTimeIdx !== null ? String(row[safeTimeIdx]).trim() : null,
          nozzleColIndex: safeNozzleHeaderIdx,
          nozzleColLetter: safeNozzleHeaderIdx !== null ? XLSX.utils.encode_col(safeNozzleHeaderIdx) : null,
          salesColLetter: XLSX.utils.encode_col(bestSalesIdx),
          fivePercentColLetter: XLSX.utils.encode_col(bestSalesIdx + 1),
          offerColLetter: XLSX.utils.encode_col(bestSalesIdx + 2),
        };
      }
    }
  }

  // Strictly prioritize Column D (index 3) for NZ1 / NZ2 values
  if (best) {
    const colDIndex = 3;
    let colDHasNozzle = false;
    for (let r = best.headerRowIndex + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || colDIndex >= row.length) continue;
      if (parseNozzleSide(row[colDIndex]) !== null) {
        colDHasNozzle = true;
        break;
      }
    }

    if (colDHasNozzle) {
      best.nozzleColIndex = colDIndex;
      best.nozzleColLetter = 'D';
    } else if (best.nozzleColIndex !== null) {
      // Confirm fallback nozzle header actually contains NZ1/NZ2 values
      let found = false;
      for (let r = best.headerRowIndex + 1; r < rows.length; r++) {
        const row = rows[r];
        if (!row || best.nozzleColIndex >= row.length) continue;
        if (parseNozzleSide(row[best.nozzleColIndex]) !== null) {
          found = true;
          break;
        }
      }
      if (!found) {
        best.nozzleColIndex = null;
        best.nozzleColLetter = null;
      }
    }
  }

  return { columns: best, hasSalesAnywhere, hasVolumeAnywhere };
}

/** Try to extract report date from metadata rows above the header */
function extractMetadataDate(rows: unknown[][], headerRowIndex: number): string | null {
  for (let r = 0; r < headerRowIndex; r++) {
    const row = rows[r] || [];
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      if (cell === null || cell === undefined) continue;
      const str = String(cell);
      if (/date/i.test(str)) {
        const direct = parseDateValue(str);
        if (direct) return direct;
        const nextCell = row[c + 1];
        const nextParsed = parseDateValue(nextCell);
        if (nextParsed) return nextParsed;
      }
    }
  }

  for (let r = 0; r < headerRowIndex; r++) {
    const row = rows[r] || [];
    for (const cell of row) {
      const parsed = parseDateValue(cell);
      if (parsed) return parsed;
    }
  }

  return null;
}

/** Read workbook metadata and sheets in browser without uploading anywhere */
export async function parseExcelFile(
  file: File,
  preferredSheetName?: string,
  options: OfferOptions = DEFAULT_OFFER_OPTIONS
): Promise<ProcessedReport> {
  const fileError = validateExcelFile(file);
  if (fileError) {
    throw new ExcelValidationError(fileError);
  }

  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new ExcelValidationError('Could not read the selected file. Please try selecting it again.');
  }

  let workbook: WorkBook;
  try {
    workbook = XLSX.read(buffer, {
      type: 'array',
      cellFormula: true,
      cellNF: true,
      cellDates: true,
      cellStyles: true,
    });
  } catch {
    throw new ExcelValidationError(
      'The uploaded file appears to be corrupted or is not a valid Excel workbook (.xlsx / .xls).'
    );
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new ExcelValidationError('The Excel workbook contains no sheets.');
  }

  const sheetName =
    preferredSheetName && workbook.SheetNames.includes(preferredSheetName)
      ? preferredSheetName
      : workbook.SheetNames[0];

  const sheet = workbook.Sheets[sheetName];
  if (!sheet || !sheet['!ref']) {
    throw new ExcelValidationError(`The sheet "${sheetName}" is empty. Please upload a sheet containing sales transactions.`);
  }

  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (rows.length === 0 || rows.every(isRowBlank)) {
    throw new ExcelValidationError(`The sheet "${sheetName}" contains no data.`);
  }

  const { columns, hasSalesAnywhere, hasVolumeAnywhere } = detectColumns(rows);

  if (!columns) {
    const missing: string[] = [];
    if (!hasSalesAnywhere) missing.push('Sales');
    if (!hasVolumeAnywhere) missing.push('Volume (Liters)');
    if (missing.length > 0) {
      throw new ExcelValidationError(
        `Missing required column${missing.length > 1 ? 's' : ''}: ${missing.join(' and ')}. Ensure the Excel sheet includes clearly labeled "Sales" and "Volume (Liters)" columns.`
      );
    }
    throw new ExcelValidationError(
      'Could not find both "Sales" and "Volume (Liters)" columns together. Please check the Excel layout and try again.'
    );
  }

  const offerEnabled = Boolean(options.calculateOffer);
  const offerPercent = offerEnabled && Number.isFinite(options.offerPercent) && options.offerPercent > 0
    ? options.offerPercent
    : 0;

  const transactions: TransactionRow[] = [];
  const summaryRowIndices: number[] = [];
  const invalidSalesRows: number[] = [];
  const invalidVolumeRows: number[] = [];
  const negativeRows: number[] = [];
  const warnings: ReportWarning[] = [];

  for (let r = columns.headerRowIndex + 1; r < rows.length; r++) {
    const row = rows[r] || [];
    if (isRowBlank(row)) continue;

    if (isSummaryRow(row, columns.headerRowIndex, r)) {
      summaryRowIndices.push(r);
      continue;
    }

    const salesRaw = row[columns.salesColIndex];
    const volumeRaw = row[columns.volumeColIndex];

    const salesParsed = parseNumericCell(salesRaw);
    const volumeParsed = parseNumericCell(volumeRaw);
    const excelRow = r + 1;

    if (salesParsed.kind === 'empty' && volumeParsed.kind === 'empty') {
      continue;
    }

    if (salesParsed.kind !== 'number') {
      invalidSalesRows.push(excelRow);
      continue;
    }

    if (volumeParsed.kind !== 'number') {
      invalidVolumeRows.push(excelRow);
      continue;
    }

    const salesVal = salesParsed.value;
    const volumeVal = volumeParsed.value;

    if (salesVal < 0 || volumeVal < 0) {
      negativeRows.push(excelRow);
      continue;
    }

    const txnRaw =
      columns.transactionColIndex !== null ? row[columns.transactionColIndex] : '';
    const txnString = String(txnRaw ?? '').trim();
    const transactionLabel = txnString || `TXN ${transactions.length + 1}`;

    const dateCell = columns.dateColIndex !== null ? row[columns.dateColIndex] : undefined;
    const dateRaw = dateCell !== undefined ? parseDateValue(dateCell) : null;

    // Extract time from dedicated Time column, or embedded inside Date column
    let timeInfo =
      columns.timeColIndex !== null ? parseTimeValue(row[columns.timeColIndex], true) : null;
    if (!timeInfo && dateCell !== undefined) {
      timeInfo = parseTimeValue(dateCell, false);
    }

    const timeSortKey = buildSortKey(dateRaw || undefined, timeInfo?.seconds);
    const nozzleSide =
      columns.nozzleColIndex !== null ? parseNozzleSide(row[columns.nozzleColIndex]) : null;

    const { fivePercent, offer } = offerEnabled
      ? calculateOfferFromSales(salesVal, offerPercent)
      : { fivePercent: 0, offer: 0 };

    transactions.push({
      seq: transactions.length + 1,
      excelRow,
      sheetRowIndex: r,
      transactionLabel,
      dateLabel: dateRaw || undefined,
      timeLabel: timeInfo?.label,
      timeSortKey,
      nozzleSide,
      sales: salesVal,
      volume: volumeVal,
      fivePercent,
      offer,
    });
  }

  if (transactions.length === 0) {
    throw new ExcelValidationError(
      'No valid numeric sales transactions were found. Verify that the Sales and Volume columns contain numeric values.'
    );
  }

  // Sort transactions strictly in time-wise ascending order
  transactions.sort((a, b) => {
    const hasA = a.timeSortKey !== undefined;
    const hasB = b.timeSortKey !== undefined;
    if (hasA && hasB && a.timeSortKey !== b.timeSortKey) {
      return a.timeSortKey! - b.timeSortKey!;
    }
    if (hasA !== hasB) {
      return hasA ? -1 : 1;
    }
    return a.excelRow - b.excelRow;
  });

  // Assign transaction numbers strictly based on time-wise ascending order
  transactions.forEach((txn, idx) => {
    txn.seq = idx + 1;
    txn.transactionLabel = `TXN ${idx + 1}`;
  });

  if (invalidSalesRows.length > 0) {
    warnings.push({
      id: 'invalid-sales',
      type: 'invalid-value',
      message: `Skipped ${invalidSalesRows.length} entr${invalidSalesRows.length > 1 ? 'ies' : 'y'} with missing or non-numeric Sales values.`,
    });
  }

  if (invalidVolumeRows.length > 0) {
    warnings.push({
      id: 'invalid-volume',
      type: 'invalid-value',
      message: `Skipped ${invalidVolumeRows.length} entr${invalidVolumeRows.length > 1 ? 'ies' : 'y'} with missing or non-numeric Volume values.`,
    });
  }

  if (negativeRows.length > 0) {
    warnings.push({
      id: 'negative-values',
      type: 'negative-value',
      message: `Skipped ${negativeRows.length} entr${negativeRows.length > 1 ? 'ies' : 'y'} containing negative Sales or Volume values.`,
    });
  }

  // Aggregate strictly from individual transactions
  const totalSales = Number(transactions.reduce((acc, t) => acc + t.sales, 0).toFixed(2));
  const totalFivePercent = offerEnabled
    ? Number(transactions.reduce((acc, t) => acc + t.fivePercent, 0).toFixed(2))
    : 0;
  const totalOffer = offerEnabled
    ? Number(transactions.reduce((acc, t) => acc + t.offer, 0).toFixed(2))
    : 0;
  const totalLiters = Number(transactions.reduce((acc, t) => acc + t.volume, 0).toFixed(2));
  const totalTransactions = transactions.length;

  // Calculate NZ1 (A Side) and NZ2 (B Side) totals from Column D (or detected nozzle column)
  const aSideRaw = { liters: 0, sales: 0, count: 0 };
  const bSideRaw = { liters: 0, sales: 0, count: 0 };

  for (const t of transactions) {
    if (t.nozzleSide === 'NZ1') {
      aSideRaw.liters += t.volume;
      aSideRaw.sales += t.sales;
      aSideRaw.count += 1;
    } else if (t.nozzleSide === 'NZ2') {
      bSideRaw.liters += t.volume;
      bSideRaw.sales += t.sales;
      bSideRaw.count += 1;
    }
  }

  const aSide = {
    liters: Number(aSideRaw.liters.toFixed(2)),
    sales: Number(aSideRaw.sales.toFixed(2)),
    count: aSideRaw.count,
  };
  const bSide = {
    liters: Number(bSideRaw.liters.toFixed(2)),
    sales: Number(bSideRaw.sales.toFixed(2)),
    count: bSideRaw.count,
  };
  const hasNozzleSides = aSide.count > 0 || bSide.count > 0;
  const combinedSideLiters = Number((aSide.liters + bSide.liters).toFixed(2));
  const combinedSideSales = Number((aSide.sales + bSide.sales).toFixed(2));

  const stats: SummaryStats = {
    totalSales,
    totalFivePercent,
    totalOffer,
    totalLiters,
    totalTransactions,
    hasNozzleSides,
    aSide,
    bSide,
    combinedSideLiters,
    combinedSideSales,
    invalidRowCount: invalidSalesRows.length + invalidVolumeRows.length + negativeRows.length,
  };

  // Report date extracted strictly from Excel (no fallback to today's date)
  const metadataDate = extractMetadataDate(rows, columns.headerRowIndex);
  const firstTxnDate = transactions.find((t) => t.dateLabel)?.dateLabel ?? null;
  let reportDate: string | null = metadataDate ?? firstTxnDate ?? null;

  if (!reportDate) {
    for (let r = 0; r < rows.length && !reportDate; r++) {
      const row = rows[r] || [];
      for (let c = 0; c < row.length; c++) {
        const cell = row[c];
        if (cell === null || cell === undefined) continue;
        const parsed = parseDateValue(cell);
        if (parsed && (cell instanceof Date || typeof cell === 'string')) {
          reportDate = parsed;
          break;
        }
      }
    }
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    sheetName,
    sheetNames: workbook.SheetNames,
    reportDate,
    processedAt: new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    offerEnabled,
    offerPercent,
    columns,
    transactions,
    stats,
    warnings,
    summaryRowIndices,
    workbook,
    rawRowCount: rows.length,
  };
}

/** Shift column references inside an Excel formula when columns are inserted */
function shiftFormulaColumns(formula: string, insertColIndex: number, delta: number): string {
  return formula.replace(/(\$?)([A-Z]{1,3})(\$?)(\d+)/g, (match, colAbs, colLetters, rowAbs, rowDigits) => {
    const colIdx = XLSX.utils.decode_col(colLetters);
    if (colIdx >= insertColIndex) {
      return `${colAbs}${XLSX.utils.encode_col(colIdx + delta)}${rowAbs}${rowDigits}`;
    }
    return match;
  });
}

function cloneCell(cell: CellObject): CellObject {
  return { ...cell };
}

/**
 * Generates an updated Excel workbook preserving original sheets, data, widths,
 * and merges. When offerEnabled is true, inserts "<percent>%" and "OFFER" immediately
 * next to Sales with live formulas AND pre-calculated cached values.
 */
export function exportUpdatedExcel(report: ProcessedReport): void {
  const {
    workbook,
    sheetName,
    columns,
    transactions,
    stats,
    summaryRowIndices,
    offerEnabled,
    offerPercent,
  } = report;

  const originalSheet = workbook.Sheets[sheetName];
  if (!originalSheet || !originalSheet['!ref']) {
    throw new ExcelValidationError('Original worksheet data is unavailable.');
  }

  const origRange = XLSX.utils.decode_range(originalSheet['!ref']);
  const insertAt = columns.salesColIndex + 1;
  const shiftDelta = offerEnabled ? 2 : 0;

  const newSheet: WorkSheet = {};

  for (const key of Object.keys(originalSheet)) {
    if (key.startsWith('!')) continue;
    const addr = XLSX.utils.decode_cell(key);
    const cell = cloneCell(originalSheet[key] as CellObject);

    if (shiftDelta > 0 && cell.f) {
      cell.f = shiftFormulaColumns(cell.f, insertAt, shiftDelta);
    }

    const newCol = shiftDelta > 0 && addr.c >= insertAt ? addr.c + shiftDelta : addr.c;
    const newAddr = XLSX.utils.encode_cell({ r: addr.r, c: newCol });
    newSheet[newAddr] = cell;
  }

  const newMaxCol = origRange.e.c + shiftDelta;
  let newMaxRow = origRange.e.r;

  if (originalSheet['!merges']) {
    newSheet['!merges'] = (originalSheet['!merges'] as Range[]).map((merge) => {
      if (shiftDelta > 0 && merge.s.c >= insertAt) {
        return {
          s: { r: merge.s.r, c: merge.s.c + shiftDelta },
          e: { r: merge.e.r, c: merge.e.c + shiftDelta },
        };
      }
      if (shiftDelta > 0 && merge.s.c <= columns.salesColIndex && merge.e.c >= insertAt) {
        return {
          s: { r: merge.s.r, c: merge.s.c },
          e: { r: merge.e.r, c: merge.e.c + shiftDelta },
        };
      }
      return {
        s: { r: merge.s.r, c: merge.s.c },
        e: { r: merge.e.r, c: merge.e.c },
      };
    });
  }

  if (originalSheet['!cols']) {
    const newCols = [...originalSheet['!cols']];
    if (offerEnabled) {
      newCols.splice(insertAt, 0, { wch: 13 }, { wch: 13 });
    }
    newSheet['!cols'] = newCols;
  } else {
    const cols: Array<{ wch: number }> = [];
    for (let c = 0; c <= newMaxCol; c++) {
      if (offerEnabled && (c === insertAt || c === insertAt + 1)) {
        cols.push({ wch: 13 });
      } else if (c === columns.salesColIndex) {
        cols.push({ wch: 15 });
      } else {
        cols.push({ wch: 14 });
      }
    }
    newSheet['!cols'] = cols;
  }

  if (originalSheet['!rows']) {
    newSheet['!rows'] = [...originalSheet['!rows']];
  }
  if (originalSheet['!margins']) {
    newSheet['!margins'] = originalSheet['!margins'];
  }

  const salesColLetter = columns.salesColLetter;
  const pctColLetter = columns.fivePercentColLetter;
  const offerColLetter = columns.offerColLetter;
  const shiftedVolumeColIndex =
    shiftDelta > 0 && columns.volumeColIndex >= insertAt
      ? columns.volumeColIndex + shiftDelta
      : columns.volumeColIndex;
  const shiftedVolumeColLetter = XLSX.utils.encode_col(shiftedVolumeColIndex);

  if (offerEnabled) {
    const salesHeaderCell = newSheet[
      XLSX.utils.encode_cell({ r: columns.headerRowIndex, c: columns.salesColIndex })
    ] as CellObject | undefined;
    const headerStyle = salesHeaderCell?.s ? JSON.parse(JSON.stringify(salesHeaderCell.s)) : undefined;

    newSheet[XLSX.utils.encode_cell({ r: columns.headerRowIndex, c: insertAt })] = {
      t: 's',
      v: `${offerPercent}%`,
      ...(headerStyle ? { s: headerStyle } : {}),
    };
    newSheet[XLSX.utils.encode_cell({ r: columns.headerRowIndex, c: insertAt + 1 })] = {
      t: 's',
      v: 'OFFER',
      ...(headerStyle ? { s: headerStyle } : {}),
    };
  }

  let firstTxnExcelRow = Infinity;
  let lastTxnExcelRow = 0;

  for (const txn of transactions) {
    const excelRow = txn.excelRow;
    if (excelRow < firstTxnExcelRow) firstTxnExcelRow = excelRow;
    if (excelRow > lastTxnExcelRow) lastTxnExcelRow = excelRow;

    if (offerEnabled) {
      const refSalesCell = newSheet[
        XLSX.utils.encode_cell({ r: txn.sheetRowIndex, c: columns.salesColIndex })
      ] as CellObject | undefined;
      const cellStyle = refSalesCell?.s ? JSON.parse(JSON.stringify(refSalesCell.s)) : undefined;

      newSheet[XLSX.utils.encode_cell({ r: txn.sheetRowIndex, c: insertAt })] = {
        t: 'n',
        f: `${salesColLetter}${excelRow}*${offerPercent}%`,
        v: txn.fivePercent,
        z: '0.00',
        ...(cellStyle ? { s: cellStyle } : {}),
      };

      newSheet[XLSX.utils.encode_cell({ r: txn.sheetRowIndex, c: insertAt + 1 })] = {
        t: 'n',
        f: `FLOOR(${pctColLetter}${excelRow},5)`,
        v: txn.offer,
        z: '0.00',
        ...(cellStyle ? { s: cellStyle } : {}),
      };
    }
  }

  const isContiguous = lastTxnExcelRow - firstTxnExcelRow + 1 === transactions.length;
  const makeSumFormula = (colLetter: string): string => {
    if (isContiguous && firstTxnExcelRow <= lastTxnExcelRow) {
      return `SUM(${colLetter}${firstTxnExcelRow}:${colLetter}${lastTxnExcelRow})`;
    }
    const refs = transactions.map((t) => `${colLetter}${t.excelRow}`);
    return refs.length <= 200
      ? `SUM(${refs.join(',')})`
      : `SUM(${colLetter}${firstTxnExcelRow}:${colLetter}${lastTxnExcelRow})`;
  };

  if (summaryRowIndices.length > 0) {
    const targetSummaryIdx = summaryRowIndices[summaryRowIndices.length - 1];
    newSheet[XLSX.utils.encode_cell({ r: targetSummaryIdx, c: columns.salesColIndex })] = {
      t: 'n',
      f: makeSumFormula(salesColLetter),
      v: stats.totalSales,
      z: '0.00',
    };
    if (offerEnabled) {
      newSheet[XLSX.utils.encode_cell({ r: targetSummaryIdx, c: insertAt })] = {
        t: 'n',
        f: makeSumFormula(pctColLetter),
        v: stats.totalFivePercent,
        z: '0.00',
      };
      newSheet[XLSX.utils.encode_cell({ r: targetSummaryIdx, c: insertAt + 1 })] = {
        t: 'n',
        f: makeSumFormula(offerColLetter),
        v: stats.totalOffer,
        z: '0.00',
      };
    }
    newSheet[XLSX.utils.encode_cell({ r: targetSummaryIdx, c: shiftedVolumeColIndex })] = {
      t: 'n',
      f: makeSumFormula(shiftedVolumeColLetter),
      v: stats.totalLiters,
      z: '0.00',
    };
  } else {
    const totalRowIdx = Math.max(origRange.e.r + 1, lastTxnExcelRow);
    const labelCol =
      columns.transactionColIndex !== null
        ? shiftDelta > 0 && columns.transactionColIndex >= insertAt
          ? columns.transactionColIndex + shiftDelta
          : columns.transactionColIndex
        : 0;

    newSheet[XLSX.utils.encode_cell({ r: totalRowIdx, c: labelCol })] = {
      t: 's',
      v: 'TOTAL',
    };
    newSheet[XLSX.utils.encode_cell({ r: totalRowIdx, c: columns.salesColIndex })] = {
      t: 'n',
      f: makeSumFormula(salesColLetter),
      v: stats.totalSales,
      z: '0.00',
    };
    if (offerEnabled) {
      newSheet[XLSX.utils.encode_cell({ r: totalRowIdx, c: insertAt })] = {
        t: 'n',
        f: makeSumFormula(pctColLetter),
        v: stats.totalFivePercent,
        z: '0.00',
      };
      newSheet[XLSX.utils.encode_cell({ r: totalRowIdx, c: insertAt + 1 })] = {
        t: 'n',
        f: makeSumFormula(offerColLetter),
        v: stats.totalOffer,
        z: '0.00',
      };
    }
    newSheet[XLSX.utils.encode_cell({ r: totalRowIdx, c: shiftedVolumeColIndex })] = {
      t: 'n',
      f: makeSumFormula(shiftedVolumeColLetter),
      v: stats.totalLiters,
      z: '0.00',
    };
    if (totalRowIdx > newMaxRow) newMaxRow = totalRowIdx;
  }

  newSheet['!ref'] = XLSX.utils.encode_range({
    s: { r: origRange.s.r, c: origRange.s.c },
    e: { r: newMaxRow, c: newMaxCol },
  });

  const outWorkbook: WorkBook = XLSX.utils.book_new();
  for (const name of workbook.SheetNames) {
    if (name === sheetName) {
      XLSX.utils.book_append_sheet(outWorkbook, newSheet, name);
    } else {
      XLSX.utils.book_append_sheet(outWorkbook, workbook.Sheets[name], name);
    }
  }

  const baseName = report.fileName.replace(/\.(xlsx|xls)$/i, '');
  const safeDate = sanitizeFilenameSegment(report.reportDate ?? 'report');
  XLSX.writeFile(outWorkbook, `${baseName}_ROUND_OFF_${safeDate}.xlsx`);
}
