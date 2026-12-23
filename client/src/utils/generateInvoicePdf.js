import jsPDF from 'jspdf';
import { formatDateTime } from './dateUtils.js';

// jsPDF default fonts don't support ₹ glyph cleanly, so use "INR " prefix in PDFs.
const pdfMoney = (amount) => {
  const num = Number(amount ?? 0);
  return `INR ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export function downloadInvoicePdf(invoice, business = {}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;

  const espresso = [73, 53, 43]; // #49352B
  const terracotta = [198, 107, 78]; // #C66B4E
  const sage = [82, 122, 98]; // #527A62
  const muted = [110, 88, 77];
  const border = [222, 208, 193];
  const ivoryBar = [234, 223, 210];

  // Top Header Band
  doc.setFillColor(...espresso);
  doc.rect(0, 0, pageWidth, 88, 'F');

  doc.setFillColor(...terracotta);
  doc.rect(0, 84, pageWidth, 4, 'F');

  doc.setTextColor(255, 251, 245);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(business.business_name || 'StayDine Boutique Hotel & Kitchen', margin, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const subParts = [];
  if (business.business_address) subParts.push(business.business_address);
  if (business.business_phone) subParts.push(`Tel: ${business.business_phone}`);
  if (business.business_gstin) subParts.push(`GSTIN: ${business.business_gstin}`);
  doc.text(
    subParts.length ? subParts.join('  |  ') : 'Restaurant & Lodging Tax Invoice',
    margin,
    64
  );

  let y = 122;

  // Invoice Title & Meta
  doc.setTextColor(...espresso);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(`${invoice.invoiceType} INVOICE`, margin, y);

  // Status badge text
  const statusColor = invoice.status === 'PAID' ? sage : terracotta;
  doc.setTextColor(...statusColor);
  doc.setFontSize(11);
  doc.text(`STATUS: ${invoice.status.replace('_', ' ')}`, pageWidth - margin, y, { align: 'right' });

  y += 22;
  doc.setDrawColor(...border);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  doc.setTextColor(...muted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('INVOICE NUMBER', margin, y);
  doc.text('BILLED TO', margin + 190, y);
  doc.text('DATE & TIME', pageWidth - margin, y, { align: 'right' });

  y += 15;
  doc.setTextColor(...espresso);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(invoice.invoiceNumber, margin, y);
  doc.text(invoice.billedToName || 'Guest', margin + 190, y);
  doc.setFont('helvetica', 'normal');
  doc.text(formatDateTime(invoice.finalizedAt || invoice.createdAt), pageWidth - margin, y, {
    align: 'right',
  });

  if (invoice.tableOrRoomSnapshot) {
    y += 16;
    doc.setTextColor(...muted);
    doc.setFontSize(9.5);
    doc.text(`Location: ${invoice.tableOrRoomSnapshot}`, margin + 190, y);
  }

  y += 28;

  // Table Header
  doc.setFillColor(...ivoryBar);
  doc.rect(margin, y, contentWidth, 26, 'F');
  doc.setTextColor(...espresso);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('DESCRIPTION', margin + 10, y + 17);
  doc.text('QTY', margin + 310, y + 17, { align: 'right' });
  doc.text('UNIT PRICE', margin + 400, y + 17, { align: 'right' });
  doc.text('LINE TOTAL', pageWidth - margin - 10, y + 17, { align: 'right' });

  y += 26;

  // Line items
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  (invoice.items || []).forEach((item) => {
    if (y > 700) {
      doc.addPage();
      y = 60;
    }

    y += 20;
    doc.setTextColor(...espresso);
    const label = doc.splitTextToSize(item.description || 'Item', 260);
    doc.text(label, margin + 10, y);
    doc.text(String(item.quantity), margin + 310, y, { align: 'right' });
    doc.text(pdfMoney(item.unitPriceSnapshot), margin + 400, y, { align: 'right' });
    doc.text(pdfMoney(item.lineTotal), pageWidth - margin - 10, y, { align: 'right' });

    const extraLines = Math.max(0, label.length - 1);
    y += extraLines * 12 + 8;
    doc.setDrawColor(...border);
    doc.line(margin, y, pageWidth - margin, y);
  });

  y += 24;

  // Totals Box
  const totalsX = pageWidth - margin - 230;
  const printTotalRow = (label, value, bold = false, color = espresso) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 11.5 : 9.8);
    doc.setTextColor(...muted);
    if (bold) doc.setTextColor(...color);
    doc.text(label, totalsX, y);
    doc.setTextColor(...color);
    doc.text(value, pageWidth - margin - 6, y, { align: 'right' });
    y += bold ? 22 : 17;
  };

  printTotalRow('Subtotal', pdfMoney(invoice.subtotal));

  if (Number(invoice.discountAmount) > 0) {
    const reason = invoice.discountReason ? ` (${invoice.discountReason})` : '';
    printTotalRow(`Discount${reason}`, `- ${pdfMoney(invoice.discountAmount)}`, false, sage);
  }

  printTotalRow(
    `GST / Tax (${Number(invoice.taxRateSnapshot)}%)`,
    pdfMoney(invoice.taxAmount)
  );

  doc.setDrawColor(...espresso);
  doc.line(totalsX, y - 6, pageWidth - margin, y - 6);
  y += 6;

  printTotalRow('TOTAL AMOUNT', pdfMoney(invoice.totalAmount), true, terracotta);
  printTotalRow('Amount Paid', pdfMoney(invoice.paidAmount), false, sage);
  printTotalRow(
    'Balance Due',
    pdfMoney(invoice.balanceAmount),
    true,
    Number(invoice.balanceAmount) > 0 ? terracotta : sage
  );

  // Payments Section
  if (invoice.payments?.length > 0) {
    y += 14;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...espresso);
    doc.text('Payment History', margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    invoice.payments.forEach((payment) => {
      const line = `${payment.paymentNumber}  ·  ${payment.method}  ·  ${formatDateTime(payment.paidAt)}  ·  ${pdfMoney(payment.amount)}`;
      doc.text(line, margin, y);
      y += 14;
    });
  }

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 40;
  doc.setDrawColor(...border);
  doc.line(margin, footerY - 14, pageWidth - margin, footerY - 14);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(...muted);
  doc.text('Thank you for dining and staying with StayDine!', pageWidth / 2, footerY, {
    align: 'center',
  });

  doc.save(`${invoice.invoiceNumber}.pdf`);
}
