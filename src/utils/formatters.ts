const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const intFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

/** Format a number as Indian Rupees with two decimal places: ₹1,23,456.78 */
export function formatINR(value: number): string {
  if (!Number.isFinite(value)) return '₹0.00';
  const sign = value < 0 ? '-' : '';
  return `${sign}₹${inrFormatter.format(Math.abs(value))}`;
}

/** Format a number as plain Indian-formatted amount (no symbol) with two decimals */
export function formatAmount(value: number): string {
  if (!Number.isFinite(value)) return '0.00';
  return inrFormatter.format(value);
}

/** Format a number as plain ASCII Rs. amount for PDF compatibility with standard fonts */
export function formatRsPdf(value: number): string {
  if (!Number.isFinite(value)) return 'Rs. 0.00';
  const sign = value < 0 ? '-' : '';
  return `${sign}Rs. ${inrFormatter.format(Math.abs(value))}`;
}

/** Format fuel volume in liters with two decimal places: 1,234.50 L */
export function formatLiters(value: number): string {
  if (!Number.isFinite(value)) return '0.00 L';
  return `${inrFormatter.format(value)} L`;
}

/** Format integer counts with Indian grouping */
export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return intFormatter.format(Math.round(value));
}

/** Format file size for readable display */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Format a Date object into DD/MM/YYYY */
export function formatDateDDMMYYYY(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

/** Safe filename slug from a report date string */
export function sanitizeFilenameSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'report';
}

/**
 * Exact transaction-wise percentage and FLOOR(amount, 5) offer calculation.
 * Rounds intermediate value to 10 decimal places before flooring to prevent
 * IEEE-754 floating-point drift (e.g., 4.999999999999999 -> 5.00).
 */
export function calculateOfferFromSales(
  sales: number,
  offerPercent: number = 5
): {
  fivePercent: number;
  offer: number;
} {
  const safePercent = Number.isFinite(offerPercent) && offerPercent > 0 ? offerPercent : 0;
  const exactPercentAmount = Number((sales * (safePercent / 100)).toFixed(10));
  const offer = exactPercentAmount >= 0 && safePercent > 0 ? Math.floor(exactPercentAmount / 5) * 5 : 0;
  return {
    fivePercent: exactPercentAmount,
    offer,
  };
}

