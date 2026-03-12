import jsPDF from 'jspdf';

/**
 * Generate a receipt PDF
 * @param {Object} transaction - The transaction data
 * @returns {jsPDF} The PDF document
 */
export function generateReceiptPDF(transaction) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [80, 200],
  });

  const pageWidth = 80;
  const margin = 5;
  const contentWidth = pageWidth - margin * 2;
  let y = 10;

  // Helper to center text
  const centerText = (text, yPos, size = 10) => {
    doc.setFontSize(size);
    const textWidth = doc.getTextWidth(text);
    doc.text(text, (pageWidth - textWidth) / 2, yPos);
  };

  // Header
  doc.setFont('helvetica', 'bold');
  centerText('TEXTILE POS SYSTEM', y, 12);
  y += 6;
  doc.setFont('helvetica', 'normal');
  centerText('Eagle Style Textile', y, 9);
  y += 5;

  // Divider
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  // Transaction info
  doc.setFontSize(8);
  doc.text(`Receipt #: ${transaction.transaction_number}`, margin, y);
  y += 4;
  doc.text(`Date: ${new Date(transaction.transaction_date).toLocaleString()}`, margin, y);
  y += 4;
  doc.text(`Payment: ${transaction.payment_method}`, margin, y);
  y += 5;

  // Divider
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  // Items header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Item', margin, y);
  doc.text('Qty', margin + 40, y);
  doc.text('Price', margin + 50, y);
  doc.text('Total', margin + 60, y);
  y += 4;
  doc.setFont('helvetica', 'normal');

  // Items
  if (transaction.items) {
    for (const item of transaction.items) {
      doc.setFontSize(7);
      const name = item.product_name.length > 22
        ? item.product_name.substring(0, 22) + '...'
        : item.product_name;
      doc.text(name, margin, y);
      doc.text(String(item.quantity), margin + 42, y);
      doc.text(`₹${item.unit_price}`, margin + 50, y);
      doc.text(`₹${item.line_total}`, margin + 60, y);
      y += 4;
    }
  }

  y += 2;
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  // Totals
  doc.setFontSize(8);
  doc.text('Subtotal:', margin, y);
  doc.text(`₹${Number(transaction.subtotal).toFixed(2)}`, margin + 50, y);
  y += 4;
  doc.text('Tax (8%):', margin, y);
  doc.text(`₹${Number(transaction.tax_amount).toFixed(2)}`, margin + 50, y);
  y += 4;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('TOTAL:', margin, y);
  doc.text(`₹${Number(transaction.total).toFixed(2)}`, margin + 50, y);
  y += 6;

  // Footer
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  centerText('Thank you for your purchase!', y, 8);
  y += 4;
  centerText(`Printed: ${new Date().toLocaleString()}`, y, 6);

  return doc;
}

/**
 * Download receipt as PDF
 */
export function downloadReceipt(transaction) {
  const doc = generateReceiptPDF(transaction);
  doc.save(`receipt-${transaction.transaction_number}.pdf`);
}

/**
 * Print receipt
 */
export function printReceipt(transaction) {
  const doc = generateReceiptPDF(transaction);
  doc.autoPrint();
  window.open(doc.output('bloburl'), '_blank');
}
