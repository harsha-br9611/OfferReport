import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ProcessedReport } from '../types/sales';
import {
  formatAmount,
  formatCount,
  formatRsPdf,
  sanitizeFilenameSegment,
} from './formatters';

const CALCULATION_NOTE =
  'Note: These calculations are based on the spreadsheet and information provided. Subject to recheck and confirmation.';

/**
 * Generates a clean, printable PDF summary report.
 * Uses ASCII "Rs." prefix so standard PDF Helvetica embeds cleanly with zero missing glyphs.
 */
export function exportPdfSummary(report: ProcessedReport): void {
  const {
    stats,
    reportDate,
    fileName,
    sheetName,
    transactions,
    warnings,
    offerEnabled,
    offerPercent,
  } = report;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;

  // Header band (Dark Navy)
  doc.setFillColor(15, 30, 54);
  doc.rect(0, 0, pageWidth, 88, 'F');

  // Subtle green bottom rule under header
  doc.setFillColor(21, 128, 61);
  doc.rect(0, 88, pageWidth, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('ROUND OFF - DAILY SALES REPORT', margin, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text('Your Daily Sales & Offer Calculator', margin, 60);

  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  if (reportDate) {
    doc.text(`Date: ${reportDate}`, pageWidth - margin, 42, { align: 'right' });
  }
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(9);
  doc.text(`Sheet: ${sheetName}`, pageWidth - margin, reportDate ? 60 : 48, { align: 'right' });

  // Report meta line
  let cursorY = 114;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Source File: ${fileName}`, margin, cursorY);

  // Summary metrics 2x2 primary highlight blocks
  cursorY += 18;
  const cardGap = 12;
  const cardWidth = (contentWidth - cardGap) / 2;
  const cardHeight = 56;

  const primaryCards = offerEnabled
    ? [
        { label: 'TOTAL SALES', value: formatRsPdf(stats.totalSales), accent: false },
        { label: 'TOTAL OFFER', value: formatRsPdf(stats.totalOffer), accent: true },
        { label: 'TOTAL LITERS', value: `${formatAmount(stats.totalLiters)} L`, accent: false },
        { label: 'TOTAL TRANSACTIONS', value: formatCount(stats.totalTransactions), accent: false },
      ]
    : [
        { label: 'TOTAL SALES', value: formatRsPdf(stats.totalSales), accent: false },
        { label: 'TOTAL LITERS', value: `${formatAmount(stats.totalLiters)} L`, accent: true },
        { label: 'TOTAL TRANSACTIONS', value: formatCount(stats.totalTransactions), accent: false },
        ...(stats.hasNozzleSides
          ? [{ label: 'NZ1 + NZ2 TOTAL', value: formatRsPdf(stats.combinedSideSales), accent: false }]
          : [{ label: 'REPORT SHEET', value: sheetName, accent: false }]),
      ];

  primaryCards.forEach((card, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = margin + col * (cardWidth + cardGap);
    const y = cursorY + row * (cardHeight + cardGap);

    doc.setFillColor(card.accent ? 236 : 248, card.accent ? 253 : 250, card.accent ? 243 : 252);
    doc.setDrawColor(card.accent ? 134 : 226, card.accent ? 239 : 232, card.accent ? 172 : 240);
    doc.setLineWidth(1);
    doc.roundedRect(x, y, cardWidth, cardHeight, 4, 4, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(card.accent ? 21 : 71, card.accent ? 128 : 85, card.accent ? 61 : 105);
    doc.text(card.label, x + 14, y + 20);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(card.accent ? 20 : 15, card.accent ? 83 : 30, card.accent ? 45 : 54);
    doc.text(card.value, x + 14, y + 42);
  });

  cursorY += cardHeight * 2 + cardGap + 22;

  // Detailed summary table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 30, 54);
  doc.text('Summary Breakdown', margin, cursorY);

  const summaryBody: Array<[string, string]> = [
    ...(reportDate ? [['Report Date', reportDate] as [string, string]] : []),
    ['Total Sales', formatRsPdf(stats.totalSales)],
    ...(offerEnabled
      ? [
          [`Total ${offerPercent}% Amount`, formatRsPdf(stats.totalFivePercent)] as [string, string],
          ['Total OFFER', formatRsPdf(stats.totalOffer)] as [string, string],
        ]
      : []),
    ['Total LITERS', `${formatAmount(stats.totalLiters)} L`],
    ...(stats.hasNozzleSides
      ? [
          [
            'A Side (NZ1) Total',
            `${formatRsPdf(stats.aSide.sales)}  |  ${formatAmount(stats.aSide.liters)} L`,
          ] as [string, string],
          [
            'B Side (NZ2) Total',
            `${formatRsPdf(stats.bSide.sales)}  |  ${formatAmount(stats.bSide.liters)} L`,
          ] as [string, string],
          [
            'NZ1 + NZ2 Total',
            `${formatRsPdf(stats.combinedSideSales)}  |  ${formatAmount(stats.combinedSideLiters)} L`,
          ] as [string, string],
        ]
      : []),
    ['Total Transactions', formatCount(stats.totalTransactions)],
  ];

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: [15, 30, 54],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      cellPadding: 7,
    },
    bodyStyles: {
      fontSize: 9.5,
      textColor: [30, 41, 59],
      cellPadding: 7,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: contentWidth * 0.5 },
      1: { cellWidth: contentWidth * 0.5, halign: 'right', fontStyle: 'bold' },
    },
    head: [['Metric', 'Total Value']],
    body: summaryBody,
  });

  const afterSummaryY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 220;

  let nextY = afterSummaryY + 18;
  if (nextY < pageHeight - 90) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(CALCULATION_NOTE, contentWidth);
    doc.text(noteLines, margin, nextY);
    nextY += noteLines.length * 11 + 8;
  }

  if (warnings.length > 0 && nextY < pageHeight - 120) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 30, 54);
    doc.text('Validation Notes', margin, nextY);
    nextY += 12;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    for (const w of warnings.slice(0, 4)) {
      const lines = doc.splitTextToSize(`- ${w.message}`, contentWidth);
      doc.text(lines, margin, nextY);
      nextY += lines.length * 10 + 3;
    }
  }

  if (nextY > pageHeight - 160) {
    doc.addPage();
    nextY = 44;
  } else {
    nextY += 14;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 30, 54);
  doc.text(`Transaction-wise Details (${formatCount(transactions.length)} transactions)`, margin, nextY);

  const tableHead = offerEnabled
    ? [['Transaction', 'Time', 'Sales (Rs.)', 'Volume (L)', `${offerPercent}% (Rs.)`, 'OFFER (Rs.)']]
    : [['Transaction', 'Time', 'Sales (Rs.)', 'Volume (L)']];

  const tableBody = transactions.map((t) => {
    const label = t.nozzleSide ? `${t.transactionLabel} (${t.nozzleSide})` : t.transactionLabel;
    const base = [label, t.timeLabel || '-', formatAmount(t.sales), formatAmount(t.volume)];
    return offerEnabled
      ? [...base, formatAmount(t.fivePercent), formatAmount(t.offer)]
      : base;
  });

  const tableFoot = offerEnabled
    ? [[
        `Total (${formatCount(stats.totalTransactions)})`,
        '',
        formatAmount(stats.totalSales),
        formatAmount(stats.totalLiters),
        formatAmount(stats.totalFivePercent),
        formatAmount(stats.totalOffer),
      ]]
    : [[
        `Total (${formatCount(stats.totalTransactions)})`,
        '',
        formatAmount(stats.totalSales),
        formatAmount(stats.totalLiters),
      ]];

  autoTable(doc, {
    startY: nextY + 8,
    margin: { left: margin, right: margin, bottom: 42 },
    theme: 'striped',
    headStyles: {
      fillColor: [15, 30, 54],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: 6,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59],
      cellPadding: 5,
    },
    footStyles: {
      fillColor: [236, 253, 243],
      textColor: [20, 83, 45],
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: 6,
    },
    columnStyles: offerEnabled
      ? {
          0: { cellWidth: contentWidth * 0.24 },
          1: { cellWidth: contentWidth * 0.12 },
          2: { halign: 'right', cellWidth: contentWidth * 0.16 },
          3: { halign: 'right', cellWidth: contentWidth * 0.16 },
          4: { halign: 'right', cellWidth: contentWidth * 0.16 },
          5: { halign: 'right', cellWidth: contentWidth * 0.16 },
        }
      : {
          0: { cellWidth: contentWidth * 0.36 },
          1: { cellWidth: contentWidth * 0.2 },
          2: { halign: 'right', cellWidth: contentWidth * 0.22 },
          3: { halign: 'right', cellWidth: contentWidth * 0.22 },
        },
    head: tableHead,
    body: tableBody,
    foot: tableFoot,
  });

  // Page footers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(margin, pageHeight - 30, pageWidth - margin, pageHeight - 30);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Generated by ROUND OFF · By Harsha', margin, pageHeight - 18);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 18, {
      align: 'right',
    });
  }

  const safeDate = sanitizeFilenameSegment(reportDate ?? 'report');
  doc.save(`ROUND_OFF_Summary_${safeDate}.pdf`);
}

/** TXT report format with totals and optional NZ1/NZ2 sides & offer */
export function buildTxtReport(report: ProcessedReport): string {
  const { stats, reportDate, offerEnabled } = report;
  const lines = [
    'ROUND OFF – DAILY SALES REPORT',
    ...(reportDate ? ['', `Date: ${reportDate}`] : []),
    '',
    `Total Sales: ₹${formatAmount(stats.totalSales)}`,
    ...(offerEnabled ? ['', `Total OFFER: ₹${formatAmount(stats.totalOffer)}`] : []),
    '',
    `Total LITERS: ${formatAmount(stats.totalLiters)} L`,
    ...(stats.hasNozzleSides
      ? [
          '',
          `A Side (NZ1): ₹${formatAmount(stats.aSide.sales)} | ${formatAmount(stats.aSide.liters)} L`,
          `B Side (NZ2): ₹${formatAmount(stats.bSide.sales)} | ${formatAmount(stats.bSide.liters)} L`,
          `NZ1 + NZ2 Total: ₹${formatAmount(stats.combinedSideSales)} | ${formatAmount(stats.combinedSideLiters)} L`,
        ]
      : []),
    '',
    `Total Transactions: ${formatCount(stats.totalTransactions)}`,
    '',
    CALCULATION_NOTE,
  ];
  return lines.join('\n');
}

export function exportTxtReport(report: ProcessedReport): void {
  const content = buildTxtReport(report);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const safeDate = sanitizeFilenameSegment(report.reportDate ?? 'report');
  anchor.href = url;
  anchor.download = `ROUND_OFF_Report_${safeDate}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/** WhatsApp click-to-chat message with totals and optional NZ1/NZ2 sides & offer */
export function buildWhatsAppMessage(report: ProcessedReport): string {
  const { stats, reportDate, offerEnabled } = report;
  return [
    'ROUND OFF – DAILY SALES REPORT',
    ...(reportDate ? ['', `📅 Date: ${reportDate}`] : []),
    '',
    `💰 Total Sales: ₹${formatAmount(stats.totalSales)}`,
    ...(offerEnabled ? ['', `🎁 OFFER: ₹${formatAmount(stats.totalOffer)}`] : []),
    '',
    `⛽ Total LITERS: ${formatAmount(stats.totalLiters)} L`,
    ...(stats.hasNozzleSides
      ? [
          '',
          `A Side (NZ1): ₹${formatAmount(stats.aSide.sales)} | ${formatAmount(stats.aSide.liters)} L`,
          `B Side (NZ2): ₹${formatAmount(stats.bSide.sales)} | ${formatAmount(stats.bSide.liters)} L`,
          `NZ1 + NZ2 Total: ₹${formatAmount(stats.combinedSideSales)} | ${formatAmount(stats.combinedSideLiters)} L`,
        ]
      : []),
    '',
    `🧾 Total Transactions: ${formatCount(stats.totalTransactions)}`,
    '',
    `_${CALCULATION_NOTE}_`,
    '',
    '*Report generated by ROUND OFF.*',
  ].join('\n');
}

export function getWhatsAppShareUrl(report: ProcessedReport): string {
  const message = buildWhatsAppMessage(report);
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
