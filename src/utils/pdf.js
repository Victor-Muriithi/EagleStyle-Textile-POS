import jsPDF from 'jspdf';

// ─────────────────────────────────────────────────────────────────────────────
// Eagle Style School Wear Ltd — POS Receipt (80mm thermal)
// ─────────────────────────────────────────────────────────────────────────────

const COMPANY = {
  name:    'EAGLE STYLE SCHOOL WEAR LTD',
  tagline: 'All school uniforms, dust coats, shoes & fabric',
  pobox:   'P.O. BOX 00200-7411, Nairobi',
  email:   'eaglestylewear@gmail.com',
  tel:     '+254 716 689 813 / +254 722 380 367',
};

const PAGE_W = 80;
const MARGIN = 5;

/** Load logo as greyscale, background-stripped base64 via canvas */
async function loadLogoGreyscale(url) {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    const bmp  = await createImageBitmap(blob);

    const canvas = document.createElement('canvas');
    canvas.width  = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext('2d');

    // Draw greyscale
    ctx.filter = 'grayscale(1)';
    ctx.drawImage(bmp, 0, 0);

    // Make near-white pixels transparent (remove white background)
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
      if (r > 220 && g > 220 && b > 220) img.data[i + 3] = 0; // transparent
    }
    ctx.putImageData(img, 0, 0);

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function center(doc, text, y, size = 9, bold = false) {
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  const w = doc.getTextWidth(text);
  doc.text(text, (PAGE_W - w) / 2, y);
}

/** Divider line: thick solid for section breaks, dotted for subtle separators */
function divider(doc, y, thick = false) {
  if (thick) {
    doc.setLineWidth(0.5);
    doc.setDrawColor(0, 0, 0);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  } else {
    // Dotted — 1.5mm dash, 2mm gap, dark grey
    doc.setLineWidth(0.5);
    doc.setDrawColor(80, 80, 80);
    let x = MARGIN;
    while (x < PAGE_W - MARGIN) {
      doc.line(x, y, Math.min(x + 1.5, PAGE_W - MARGIN), y);
      x += 3.5;
    }
  }
  doc.setDrawColor(0, 0, 0);
  return y + 3;
}

/** Format sale unit label */
function unitLabel(item) {
  const mode = item.sale_mode || '';
  if (mode === 'bulk') return item.bulk_label || 'Bulk';
  if (mode.startsWith('R') && mode.length > 1) return mode;
  if (mode === 'meters' || item.is_material) return 'm';
  return item.unit || 'pcs';
}

/** Format quantity display */
function qtyLabel(item) {
  const mode = item.sale_mode || '';
  if (mode === 'bulk') return '1';
  if (mode.startsWith('R') && mode.length > 1) return `${Number(item.quantity).toFixed(1)}m`;
  if (mode === 'meters' || item.is_material) return `${Number(item.quantity).toFixed(1)}`;
  return String(item.quantity);
}

// ─────────────────────────────────────────────────────────────────────────────
// Generate receipt PDF
// ─────────────────────────────────────────────────────────────────────────────
export async function generateReceiptPDF(transaction) {
  const items = transaction.items || [];
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 240] });
  let y = 3;

  // ── Logo (greyscale, no background) ──────────────────────────────────────
  // In the packaged Electron app pages load via file://, so use absolute URL
  const isFile = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const logoBase64 = await loadLogoGreyscale(
    isFile ? 'http://localhost:8765/eagle-style-logo.png' : '/eagle-style-logo.png'
  );
  if (logoBase64) {
    const logoW = 18;
    const logoH = 18;
    doc.addImage(logoBase64, 'PNG', (PAGE_W - logoW) / 2, y, logoW, logoH);
    y += logoH + 4;
  }

  // ── Company header ────────────────────────────────────────────────────────
  center(doc, COMPANY.name, y, 8, true);
  y += 5;
  center(doc, COMPANY.tagline, y, 7);
  y += 3.5;
  center(doc, COMPANY.pobox, y, 7);
  y += 3.5;
  center(doc, COMPANY.email, y, 7);
  y += 3.5;
  center(doc, COMPANY.tel, y, 7);
  y += 2;

  y = divider(doc, y, true);

  // ── Receipt info ──────────────────────────────────────────────────────────
  center(doc, 'OFFICIAL RECEIPT', y, 9, true);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Receipt No: ${transaction.transaction_number}`, MARGIN, y);
  y += 3.5;

  const dateStr = new Date(transaction.transaction_date).toLocaleDateString('en-KE', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
  const timeStr = new Date(transaction.transaction_date).toLocaleTimeString('en-KE', {
    hour: '2-digit', minute: '2-digit',
  });
  doc.text(`Date: ${dateStr}`, MARGIN, y);
  doc.text(timeStr, PAGE_W - MARGIN - doc.getTextWidth(timeStr), y);
  y += 3.5;

  const custName = transaction.customer_name || transaction.customerName;
  if (custName) {
    doc.text(`Customer: ${custName}`, MARGIN, y);
    y += 3.5;
  }

  const refNo = transaction.payment_reference;
  if (refNo) {
    doc.text(`Ref: ${refNo}`, MARGIN, y);
    y += 3.5;
  }

  y += 0.5;

  // ── Column headers (no divider above — clean start) ──────────────────────
  // Cols: Item(5..26) | Unit(27..36) | Qty(37..46) | Rate(right@58) | Amt(right@75)
  const C = { item: MARGIN, unit: 27, qty: 37, rateR: 58, amtR: PAGE_W - MARGIN };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text('Item', C.item, y);
  doc.text('Unit', C.unit, y);
  doc.text('Qty',  C.qty,  y);
  // Right-align "Rate" and "Amt" headers to match their value columns
  const rateHW = doc.getTextWidth('Rate');
  const amtHW  = doc.getTextWidth('Amt');
  doc.text('Rate', C.rateR - rateHW, y);
  doc.text('Amt',  C.amtR  - amtHW,  y);
  y += 1.5;
  y = divider(doc, y);   // dotted line under headers

  // ── Line items ────────────────────────────────────────────────────────────
  doc.setFontSize(7.5);

  for (const item of items) {
    const name  = (item.product_name || '').replace(/\s*Material\s*/gi, '').trim();
    const color = item.color || '';
    const unit  = unitLabel(item);
    const qty   = qtyLabel(item);
    const rate  = Number(item.unit_price  || 0).toFixed(0);
    const amt   = Number(item.line_total  || 0).toFixed(0);

    const nameTrunc = name.length > 16 ? name.substring(0, 15) + '…' : name;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(nameTrunc, C.item, y);
    doc.setFont('helvetica', 'normal');
    doc.text(unit,      C.unit, y);
    doc.text(qty,       C.qty,  y);
    doc.setFont('helvetica', 'bold');
    doc.text(rate, C.rateR - doc.getTextWidth(rate), y);
    doc.text(amt,  C.amtR  - doc.getTextWidth(amt),  y);
    y += 4;

    // Color on its own indented line
    if (color) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(40, 40, 40);
      doc.text(`  \u2192 ${color}`, C.item, y);
      doc.setTextColor(0, 0, 0);
      y += 3.5;
    }
  }

  y += 0.5;
  y = divider(doc, y);   // thin solid line after items

  // ── Totals ────────────────────────────────────────────────────────────────
  const rightCol = PAGE_W - MARGIN; // matches amtR column

  const rightRow = (label, value, size = 7.5, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.text(label, MARGIN, y);
    const vW = doc.getTextWidth(value);
    doc.text(value, rightCol - vW, y);
    y += 4;
  };

  rightRow('Subtotal:', `Ksh ${Number(transaction.subtotal).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

  if (Number(transaction.tax_amount) > 0) {
    rightRow('VAT (16%):', `Ksh ${Number(transaction.tax_amount).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  }

  y = divider(doc, y - 1, true);
  rightRow('TOTAL:', `Ksh ${Number(transaction.total).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 9, true);
  y += 1;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Payment: ${transaction.payment_method}`, MARGIN, y);
  if ((transaction.status || 'completed') === 'pending') {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(220, 80, 0);
    doc.text('PENDING', rightCol - doc.getTextWidth('PENDING'), y);
    doc.setTextColor(0, 0, 0);
  }
  y += 5;

  // ── Footer ────────────────────────────────────────────────────────────────
  y = divider(doc, y, true);
  center(doc, 'Thank you for your business!', y, 8, true);
  y += 4;
  center(doc, 'Goods once sold are not exchangeable', y, 6.5);
  y += 4;
  center(doc, `Printed: ${new Date().toLocaleString('en-KE')}`, y, 6);
  y += 10;

  return doc;
}

// ─────────────────────────────────────────────────────────────────────────────
// Download / Print helpers
// ─────────────────────────────────────────────────────────────────────────────
export async function downloadReceipt(transaction) {
  const doc = await generateReceiptPDF(transaction);
  doc.save(`receipt-${transaction.transaction_number}.pdf`);
}

export async function printReceipt(transaction) {
  const doc = await generateReceiptPDF(transaction);
  doc.autoPrint();
  window.open(doc.output('bloburl'), '_blank');
}
