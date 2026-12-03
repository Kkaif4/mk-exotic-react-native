/**
 * Universal PDF Statement Generator for MK Exotic Fruits
 * Industrial A4 layout matching official specification in sample_pdf.ts.
 * Clean, high-legibility black & white / grayscale accounting format with precise typography.
 */

import { jsPDF } from 'jspdf';
import { Bill, VendorAuditItem } from './types';
import { sumMoney } from './math';
import { compareBillsAscending } from './ledger';

// Palette constants: simple, high-contrast, professional
const BLACK: [number, number, number] = [20, 20, 20];
const DARK: [number, number, number] = [40, 40, 40];
const GREY: [number, number, number] = [100, 100, 100];
const LIGHT_BORDER: [number, number, number] = [220, 224, 230];
const WHITE: [number, number, number] = [255, 255, 255];
const ROW_GRAY: [number, number, number] = [245, 247, 250]; // Alternating gray row background
const HEADER_BG: [number, number, number] = [35, 45, 58];   // Dark slate/navy table header

const PW = 210;
const PH = 297;
const M = 20; // 20mm margin
const CW = PW - M * 2;
const ROW_H = 8;
const HDR_H = 9;

const fmtMonth = (m: string) => {
  const [y, mo] = m.split('-');
  return new Date(Number(y), Number(mo) - 1, 1).toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  });
};

// Use standard ASCII currency formatting without unicode rupee character to prevent WinAnsi font corruption
const fmtCurrency = (n: number) =>
  n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (d: string) => {
  if (!d) return '-';
  const parts = d.split('-');
  if (parts.length === 3) {
    const [y, m, day] = parts;
    return `${day}-${m}-${y}`;
  }
  return d;
};

function drawDocumentHeader(doc: jsPDF, documentTitle: string): number {
  let y = M;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...BLACK);
  doc.text('MK EXOTIC FRUITS', M, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...GREY);
  doc.text('Merchant and Supplier', M, y + 11);
  doc.text('Contact: +917095952746, +919912100889', M, y + 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...GREY);
  doc.text(
    `Date: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`,
    PW - M,
    y + 3,
    { align: 'right' }
  );

  y += 20;

  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.6);
  doc.line(M, y, PW - M, y);

  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...DARK);
  doc.text(documentTitle, M, y);

  return y + 8;
}

interface TableColumnHeader {
  label: string;
  x: number;
  align?: 'left' | 'right';
}

function drawTableHeader(doc: jsPDF, y: number, columns: TableColumnHeader[]): number {
  doc.setFillColor(...HEADER_BG);
  doc.rect(M, y, CW, HDR_H, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...WHITE);

  for (const col of columns) {
    if (col.align === 'right') {
      doc.text(col.label, col.x, y + 6, { align: 'right' });
    } else {
      doc.text(col.label, col.x, y + 6);
    }
  }

  return y + HDR_H;
}

function advancePageWithHeader(
  doc: jsPDF,
  y: number,
  pageNum: number,
  columns: TableColumnHeader[],
  drawTopBorder = true
): { y: number; pageNum: number } {
  if (drawTopBorder) {
    doc.setDrawColor(...DARK);
    doc.setLineWidth(0.4);
    doc.line(M, y, PW - M, y);
  }

  renderFooter(doc, PW, PH, M, pageNum);
  doc.addPage();
  const nextY = drawTableHeader(doc, M, columns);
  return { y: nextY, pageNum: pageNum + 1 };
}

/**
 * Generates an industrial A4 Customer Monthly Statement PDF matching sample_pdf.ts format.
 * Lists bills in ascending chronological order (oldest first).
 */
export async function generateCustomerMonthlyPDF(
  customerName: string,
  monthStr: string,
  bills: Bill[],
  settlementStatus: 'PAID' | 'UNPAID'
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = drawDocumentHeader(doc, 'CUSTOMER MONTHLY STATEMENT');

  // ═══════════════════════════════════════════════════════════════════════════
  // INFO BLOCK — customer name, period, status, total
  // ═══════════════════════════════════════════════════════════════════════════

  const sortedBills = [...bills].sort(compareBillsAscending);
  const total = sumMoney(sortedBills.map((b) => b.amount));

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...GREY);
  doc.text('Customer:', M, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...BLACK);
  doc.text(customerName, M + 22, y);

  // Status Badge on Right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  if (settlementStatus === 'PAID') {
    doc.setTextColor(30, 140, 60); // Green
    doc.text('STATUS: FULLY SETTLED (PAID)', PW - M, y, { align: 'right' });
  } else {
    doc.setTextColor(200, 30, 30); // Red
    doc.text('STATUS: UNPAID', PW - M, y, { align: 'right' });
  }

  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...GREY);
  doc.text('Period:', M, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BLACK);
  doc.text(fmtMonth(monthStr), M + 22, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...GREY);
  doc.text(`Total Amount: Rs. ${fmtCurrency(total)}`, PW - M, y, { align: 'right' });

  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...GREY);
  doc.text('Total Entries:', M, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BLACK);
  doc.text(String(sortedBills.length), M + 22, y);

  y += 10;

  // ═══════════════════════════════════════════════════════════════════════════
  // TABLE
  // ═══════════════════════════════════════════════════════════════════════════

  const COL_NO = M + 2;
  const COL_DATE = M + 14;
  const COL_BILL = M + 46;
  const COL_AMT = PW - M - 3; // right-aligned

  const columns: TableColumnHeader[] = [
    { label: '#', x: COL_NO },
    { label: 'Date', x: COL_DATE },
    { label: 'Bill Number', x: COL_BILL },
    { label: 'Amount (INR)', x: COL_AMT, align: 'right' },
  ];

  // Outer box top line
  doc.setDrawColor(...DARK);
  doc.setLineWidth(0.4);
  doc.line(M, y, PW - M, y);

  y = drawTableHeader(doc, y, columns);

  let pageNum = 1;

  if (sortedBills.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...GREY);
    doc.text('No bills recorded for this period.', M + 4, y + 6);
    y += 12;
  } else {
    sortedBills.forEach((bill, i) => {
      if (y > PH - 45) {
        const next = advancePageWithHeader(doc, y, pageNum, columns);
        y = next.y;
        pageNum = next.pageNum;
      }

      doc.setFillColor(...(i % 2 === 0 ? ROW_GRAY : WHITE));
      doc.rect(M, y, CW, ROW_H, 'F');

      doc.setDrawColor(...LIGHT_BORDER);
      doc.setLineWidth(0.2);
      doc.line(M, y + ROW_H, PW - M, y + ROW_H);
      doc.line(M, y, M, y + ROW_H);
      doc.line(PW - M, y, PW - M, y + ROW_H);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...DARK);

      doc.text(String(i + 1), COL_NO, y + 5.5);
      doc.text(fmtDate(bill.date), COL_DATE, y + 5.5);
      doc.text(bill.billNumber || '-', COL_BILL, y + 5.5);
      doc.text(fmtCurrency(bill.amount), COL_AMT, y + 5.5, { align: 'right' });

      y += ROW_H;
    });
  }

  // Ensure total row never collides with footer
  if (y > PH - 35) {
    const next = advancePageWithHeader(doc, y, pageNum, columns);
    y = next.y;
    pageNum = next.pageNum;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TOTAL ROW
  // ═══════════════════════════════════════════════════════════════════════════

  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.6);
  doc.line(M, y, PW - M, y);

  y += 1;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...BLACK);
  doc.text('TOTAL AMOUNT', M + 4, y + 6);
  doc.text(`Rs. ${fmtCurrency(total)}`, COL_AMT, y + 6, { align: 'right' });

  y += 8;

  doc.setLineWidth(0.6);
  doc.line(M, y, PW - M, y);
  doc.setLineWidth(0.3);
  doc.line(M, y + 1.2, PW - M, y + 1.2);

  renderFooter(doc, PW, PH, M, pageNum);

  const safeName = customerName.replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `MK_${safeName}_${monthStr}.pdf`;
  doc.save(filename);
}

/**
 * Generates an industrial A4 Vendor Lifetime Audit PDF matching sample_pdf.ts format.
 * Lists entries in ascending chronological order (oldest first).
 */
export async function generateVendorLifetimeAuditPDF(
  vendorName: string,
  contactNumber: string | undefined,
  totalPurchases: number,
  totalPaid: number,
  remainingDue: number,
  auditTimeline: VendorAuditItem[]
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = drawDocumentHeader(doc, 'VENDOR LIFETIME AUDIT STATEMENT');

  // ═══════════════════════════════════════════════════════════════════════════
  // INFO BLOCK — vendor name, contact, audit type
  // ═══════════════════════════════════════════════════════════════════════════

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...GREY);
  doc.text('Vendor:', M, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...BLACK);
  doc.text(vendorName, M + 22, y);

  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...GREY);
  doc.text('Contact:', M, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...DARK);
  doc.text(contactNumber || '--', M + 22, y);

  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...GREY);
  doc.text('Audit Type:', M, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BLACK);
  doc.text('Continuous Cumulative Ledger', M + 22, y);

  y += 10;

  // ═══════════════════════════════════════════════════════════════════════════
  // TABLE
  // ═══════════════════════════════════════════════════════════════════════════

  const COL_NO = M + 2;
  const COL_DATE = M + 12;
  const COL_DESC = M + 36;
  const COL_DEBIT = PW - M - 58;  // Purchase (+)
  const COL_CREDIT = PW - M - 30; // Paid (-)
  const COL_BAL = PW - M - 3;     // Running Due

  const columns: TableColumnHeader[] = [
    { label: '#', x: COL_NO },
    { label: 'Date', x: COL_DATE },
    { label: 'Description / Ref', x: COL_DESC },
    { label: 'Purchase (+)', x: COL_DEBIT, align: 'right' },
    { label: 'Paid (-)', x: COL_CREDIT, align: 'right' },
    { label: 'Running Due', x: COL_BAL, align: 'right' },
  ];

  // Outer box top line
  doc.setDrawColor(...DARK);
  doc.setLineWidth(0.4);
  doc.line(M, y, PW - M, y);

  y = drawTableHeader(doc, y, columns);

  // Chronological order: Oldest first for continuous audit history
  const chronological = [...auditTimeline].reverse();

  let pageNum = 1;

  if (chronological.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...GREY);
    doc.text('No ledger transactions recorded for this vendor.', M + 4, y + 6);
    y += 12;
  } else {
    chronological.forEach((item, i) => {
      if (y > PH - 45) {
        const next = advancePageWithHeader(doc, y, pageNum, columns);
        y = next.y;
        pageNum = next.pageNum;
      }

      doc.setFillColor(...(i % 2 === 0 ? ROW_GRAY : WHITE));
      doc.rect(M, y, CW, ROW_H, 'F');

      doc.setDrawColor(...LIGHT_BORDER);
      doc.setLineWidth(0.2);
      doc.line(M, y + ROW_H, PW - M, y + ROW_H);
      doc.line(M, y, M, y + ROW_H);
      doc.line(PW - M, y, PW - M, y + ROW_H);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...DARK);

      doc.text(String(i + 1), COL_NO, y + 5.5);
      doc.text(fmtDate(item.date), COL_DATE, y + 5.5);
      doc.text(item.description.substring(0, 34), COL_DESC, y + 5.5);

      doc.text(item.debit > 0 ? fmtCurrency(item.debit) : '-', COL_DEBIT, y + 5.5, { align: 'right' });
      doc.text(item.credit > 0 ? fmtCurrency(item.credit) : '-', COL_CREDIT, y + 5.5, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.text(fmtCurrency(item.runningBalance), COL_BAL, y + 5.5, { align: 'right' });

      y += ROW_H;
    });
  }

  // Ensure total row never collides with footer
  if (y > PH - 35) {
    const next = advancePageWithHeader(doc, y, pageNum, columns);
    y = next.y;
    pageNum = next.pageNum;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TOTAL SUMMARY ROW
  // ═══════════════════════════════════════════════════════════════════════════

  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.6);
  doc.line(M, y, PW - M, y);

  y += 1;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...BLACK);
  doc.text('LIFETIME TOTALS', M + 4, y + 6);
  doc.text(fmtCurrency(totalPurchases), COL_DEBIT, y + 6, { align: 'right' });
  doc.text(fmtCurrency(totalPaid), COL_CREDIT, y + 6, { align: 'right' });
  doc.text(fmtCurrency(remainingDue), COL_BAL, y + 6, { align: 'right' });

  y += 8;

  doc.setLineWidth(0.6);
  doc.line(M, y, PW - M, y);
  doc.setLineWidth(0.3);
  doc.line(M, y + 1.2, PW - M, y + 1.2);

  renderFooter(doc, PW, PH, M, pageNum);

  const safeName = vendorName.replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `MK_Vendor_${safeName}_Audit.pdf`;
  doc.save(filename);
}

/**
 * Common standardized footer matching sample_pdf.ts
 */
function renderFooter(
  doc: jsPDF,
  PW: number,
  PH: number,
  M: number,
  pageNum: number
) {
  const y = PH - 14;

  doc.setDrawColor(...LIGHT_BORDER);
  doc.setLineWidth(0.3);
  doc.line(M, y - 3, PW - M, y - 3);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...GREY);
  doc.text(
    'MK Exotic Fruits  |  Official Accounting Statement  |  Computer Generated',
    M,
    y + 2
  );
  doc.text(`Page ${pageNum}`, PW - M, y + 2, { align: 'right' });
}
