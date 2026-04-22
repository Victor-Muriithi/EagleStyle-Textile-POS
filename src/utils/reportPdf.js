import jsPDF from 'jspdf';

// ─────────────────────────────────────────────────────────────────────────────
// Eagle Style School Wear Ltd — Report PDFs
// Daily: 80mm thermal  |  Monthly: A4 full report
// ─────────────────────────────────────────────────────────────────────────────

const COMPANY = {
  name:    'EAGLE STYLE SCHOOL WEAR LTD',
  tagline: 'All school uniforms, dust coats, shoes & fabric',
  pobox:   'P.O. BOX 00200-7411, Nairobi',
  email:   'eaglestylewear@gmail.com / eaglestyle2014@gmail.com',
  tel:     '+254 716 689 813  |  +254 722 380 367  |  +254 722 380 365',
};

// ─── Shared helpers ───────────────────────────────────────────────────────────

function formatKsh(n) {
  return `Ksh ${Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatKshCompact(n) {
  return `Ksh ${Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function formatQty(item) {
  if (item.is_material) return `${Number(item.total_qty).toFixed(1)} m`;
  return `${Number(item.total_qty)} pcs`;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-KE', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
}

function formatDateShort(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-KE', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

function formatMonth(monthStr) {
  if (!monthStr) return '';
  const [y, m] = monthStr.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-KE', {
    month: 'long', year: 'numeric',
  });
}

async function loadLogoBase64() {
  try {
    const isFile = typeof window !== 'undefined' && window.location.protocol === 'file:';
    const resp = await fetch(isFile ? 'http://localhost:8765/eagle-style-logo.png' : '/eagle-style-logo.png');
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror  = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 80mm DAILY report (thermal, unchanged format)
// ─────────────────────────────────────────────────────────────────────────────

const PAGE_W_80 = 80;
const M_80      = 5;

function make80() {
  return new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 297] });
}
function center80(doc, text, y, size = 9) {
  doc.setFontSize(size);
  const w = doc.getTextWidth(text);
  doc.text(text, (PAGE_W_80 - w) / 2, y);
}
function divider80(doc, y) {
  doc.setLineWidth(0.2);
  doc.line(M_80, y, PAGE_W_80 - M_80, y);
  return y + 3.5;
}
function sectionHeader80(doc, text, y) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text(text.toUpperCase(), M_80, y);
  doc.setFont('helvetica', 'normal');
  return y + 4;
}
function row80(doc, left, right, y, size = 7.5, bold = false) {
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  doc.text(left, M_80, y);
  const rw = doc.getTextWidth(right);
  doc.text(right, PAGE_W_80 - M_80 - rw, y);
  doc.setFont('helvetica', 'normal');
  return y + 4;
}

export async function generateDailyReportPDF(data) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoBase64 = await loadLogoBase64();
  let y = A4_MT;

  // Blue top bar
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, A4_W, 14, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('DAILY SALES REPORT', A4_ML, 9);
  doc.setTextColor(200, 220, 255);
  const dStr = formatDate(data.date);
  const dW = doc.getTextWidth(dStr);
  doc.text(dStr, A4_W - A4_MR - dW, 9);
  doc.setTextColor(0, 0, 0);
  y = 18;

  // Logo + company
  if (logoBase64) {
    doc.addImage(logoBase64, 'PNG', A4_ML, y, 22, 22);
    const txtX = A4_ML + 28;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(20, 30, 80);
    doc.text(COMPANY.name, txtX, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text(COMPANY.tagline, txtX, y + 10);
    doc.text(COMPANY.pobox,   txtX, y + 15);
    doc.text(COMPANY.email,   txtX, y + 19.5);
    doc.setTextColor(0, 0, 0);
    y += 25;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(20, 30, 80);
    doc.text(COMPANY.name, A4_ML, y + 8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    doc.text(COMPANY.pobox, A4_ML, y + 14);
    doc.text(COMPANY.email, A4_ML, y + 19);
    doc.setTextColor(0, 0, 0);
    y += 26;
  }

  y = a4Divider(doc, y, true);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(80, 80, 80);
  doc.text(`Report Date: ${formatDate(data.date)}`, A4_ML, y);
  const pDate = `Printed: ${new Date().toLocaleString('en-KE')}`;
  doc.text(pDate, A4_W - A4_MR - doc.getTextWidth(pDate), y);
  doc.setTextColor(0, 0, 0);
  y += 8;

  // KPI boxes
  const kpis = [
    { label: 'Transactions',  value: String(data.transaction_count || 0) },
    { label: 'Gross Revenue', value: formatKshCompact(data.subtotal) },
    { label: 'VAT Collected', value: formatKshCompact(data.tax_amount) },
    { label: 'Total Collected',value: formatKshCompact(data.total) },
  ];
  const boxW = (A4_CW - 6) / 4;
  for (let i = 0; i < kpis.length; i++) {
    const bx = A4_ML + i * (boxW + 2);
    const by = y;
    doc.setFillColor(240, 245, 255);
    doc.setDrawColor(200, 215, 255);
    doc.setLineWidth(0.3);
    doc.roundedRect(bx, by, boxW, 16, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(80, 100, 150);
    doc.text(kpis[i].label, bx + 3, by + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(20, 30, 80);
    const vLines = doc.splitTextToSize(kpis[i].value, boxW - 4);
    doc.text(vLines, bx + 3, by + 12);
    doc.setTextColor(0, 0, 0);
  }
  doc.setDrawColor(0, 0, 0);
  y += 22;

  // Payment breakdown
  if (data.by_payment?.length) {
    y = checkPage(doc, y, 30);
    y = a4SectionTitle(doc, 'Payment Breakdown', y);
    const colW = [60, 30, 50];
    doc.setFillColor(37, 99, 235);
    doc.rect(A4_ML, y - 4, A4_CW, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text('Method',  A4_ML + 2, y);
    doc.text('Count',   A4_ML + colW[0] + 2, y);
    doc.text('Total',   A4_ML + colW[0] + colW[1] + 2, y);
    doc.setTextColor(0, 0, 0);
    y += 4;
    let alt = false;
    for (const p of data.by_payment) {
      if (alt) { doc.setFillColor(248, 249, 250); doc.rect(A4_ML, y - 4, A4_CW, 5.5, 'F'); }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(p.payment_method,   A4_ML + 2, y);
      doc.text(String(p.count),    A4_ML + colW[0] + 2, y);
      doc.text(formatKsh(p.total), A4_ML + colW[0] + colW[1] + 2, y);
      y += 5.5;
      alt = !alt;
    }
    y += 3;
    y = a4Divider(doc, y);
  }

  // Items sold
  if (data.top_items?.length) {
    y = checkPage(doc, y, 30);
    y = a4SectionTitle(doc, 'Items Sold Today', y);
    const colW = [70, 35, 35, 34];
    doc.setFillColor(37, 99, 235);
    doc.rect(A4_ML, y - 4, A4_CW, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    let cx = A4_ML + 2;
    ['Product', 'Qty Sold', 'Revenue', ''].forEach((h, i) => { doc.text(h, cx, y); cx += colW[i]; });
    doc.setTextColor(0, 0, 0);
    y += 4;
    let alt = false;
    for (const item of data.top_items) {
      y = checkPage(doc, y, 6);
      const name = item.color ? `${item.product_name} ${item.color}` : item.product_name;
      const short = name.length > 30 ? name.substring(0, 29) + '…' : name;
      if (alt) { doc.setFillColor(248, 249, 250); doc.rect(A4_ML, y - 4, A4_CW, 5.5, 'F'); }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      cx = A4_ML + 2;
      doc.text(short, cx, y); cx += colW[0];
      doc.text(formatQty(item), cx, y); cx += colW[1];
      doc.text(formatKsh(item.total_revenue), cx, y);
      y += 5.5;
      alt = !alt;
    }
    y += 3;
    y = a4Divider(doc, y);
  }

  // Transaction list
  if (data.transactions?.length) {
    y = checkPage(doc, y, 30);
    y = a4SectionTitle(doc, 'Transactions', y);
    const colW = [45, 35, 35, 30, 29];
    doc.setFillColor(37, 99, 235);
    doc.rect(A4_ML, y - 4, A4_CW, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    let cx = A4_ML + 2;
    ['Ref No.', 'Time', 'Customer', 'Method', 'Total'].forEach((h, i) => { doc.text(h, cx, y); cx += colW[i]; });
    doc.setTextColor(0, 0, 0);
    y += 4;
    let alt = false;
    for (const txn of data.transactions) {
      y = checkPage(doc, y, 6);
      const time = new Date(txn.transaction_date).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' });
      const cust = txn.customer_name || '—';
      if (alt) { doc.setFillColor(248, 249, 250); doc.rect(A4_ML, y - 4, A4_CW, 5.5, 'F'); }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      cx = A4_ML + 2;
      doc.text(txn.transaction_number || '—', cx, y); cx += colW[0];
      doc.text(time, cx, y); cx += colW[1];
      const custShort = cust.length > 14 ? cust.substring(0, 13) + '…' : cust;
      doc.text(custShort, cx, y); cx += colW[2];
      doc.text(txn.payment_method || '—', cx, y); cx += colW[3];
      doc.text(formatKsh(txn.total), cx, y);
      y += 5.5;
      alt = !alt;
    }
    y += 3;
  }

  // Footer
  y = checkPage(doc, y, 20);
  a4Divider(doc, y, true);
  y += 5;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  const footerLine = `${COMPANY.name}  |  ${COMPANY.tel}`;
  const fW = doc.getTextWidth(footerLine);
  doc.text(footerLine, (A4_W - fW) / 2, y);
  doc.setTextColor(0, 0, 0);

  return doc;
}

// ─────────────────────────────────────────────────────────────────────────────
// A4 MONTHLY report — full professional layout
// ─────────────────────────────────────────────────────────────────────────────

const A4_W  = 210;
const A4_H  = 297;
const A4_ML = 18;   // left margin
const A4_MR = 18;   // right margin
const A4_MT = 20;   // top margin
const A4_CW = A4_W - A4_ML - A4_MR;  // 174mm content width

/** Returns the active doc + updated y after adding a new A4 page if needed */
function checkPage(doc, y, spaceNeeded = 10) {
  if (y + spaceNeeded > A4_H - 20) {
    doc.addPage();
    return A4_MT;
  }
  return y;
}

function a4Divider(doc, y, thick = false) {
  doc.setLineWidth(thick ? 0.5 : 0.2);
  doc.setDrawColor(thick ? 30 : 180, thick ? 30 : 180, thick ? 30 : 180);
  doc.line(A4_ML, y, A4_W - A4_MR, y);
  doc.setDrawColor(0, 0, 0);
  return y + 4;
}

function a4SectionTitle(doc, text, y) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(37, 99, 235);  // primary blue
  doc.text(text.toUpperCase(), A4_ML, y);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  return y + 5;
}

function a4Row(doc, left, right, y, size = 9, bold = false, altBg = false) {
  if (altBg) {
    doc.setFillColor(248, 249, 250);
    doc.rect(A4_ML, y - 4, A4_CW, 5.5, 'F');
  }
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  doc.text(left, A4_ML + 2, y);
  const rw = doc.getTextWidth(right);
  doc.text(right, A4_W - A4_MR - rw, y);
  doc.setFont('helvetica', 'normal');
  return y + 5.5;
}

export async function generateMonthlyReportPDF(data) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoBase64 = await loadLogoBase64();
  let y = A4_MT;

  // ── Header band ─────────────────────────────────────────────────────────
  // Blue top bar
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, A4_W, 14, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('MONTHLY SALES REPORT', A4_ML, 9);
  doc.setTextColor(200, 220, 255);
  const mStr = formatMonth(data.month);
  const mW   = doc.getTextWidth(mStr);
  doc.text(mStr, A4_W - A4_MR - mW, 9);
  doc.setTextColor(0, 0, 0);
  y = 18;

  // Logo + company name
  if (logoBase64) {
    doc.addImage(logoBase64, 'PNG', A4_ML, y, 22, 22);
    // Company details right of logo (logo is 22mm wide + 6mm gap)
    const txtX = A4_ML + 28;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(20, 30, 80);
    doc.text(COMPANY.name, txtX, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text(COMPANY.tagline, txtX, y + 10);
    doc.text(COMPANY.pobox,   txtX, y + 15);
    doc.text(COMPANY.email,   txtX, y + 19.5);
    doc.setTextColor(0, 0, 0);
    y += 25;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(20, 30, 80);
    doc.text(COMPANY.name, A4_ML, y + 8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    doc.text(COMPANY.pobox, A4_ML, y + 14);
    doc.text(COMPANY.email, A4_ML, y + 19);
    doc.setTextColor(0, 0, 0);
    y += 26;
  }

  y = a4Divider(doc, y, true);

  // Report period + printed date
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(80, 80, 80);
  doc.text(`Report Period: ${formatMonth(data.month)}`, A4_ML, y);
  const pDate = `Printed: ${new Date().toLocaleString('en-KE')}`;
  doc.text(pDate, A4_W - A4_MR - doc.getTextWidth(pDate), y);
  doc.setTextColor(0, 0, 0);
  y += 8;

  // ── KPI summary boxes ─────────────────────────────────────────────────────
  const kpis = [
    { label: 'Transactions',    value: String(data.transaction_count || 0) },
    { label: 'Gross Revenue',   value: formatKshCompact(data.subtotal) },
    { label: 'VAT Collected',   value: formatKshCompact(data.tax_amount) },
    { label: 'Net Total',       value: formatKshCompact(data.total) },
  ];
  const boxW = (A4_CW - 6) / 4;
  for (let i = 0; i < kpis.length; i++) {
    const bx = A4_ML + i * (boxW + 2);
    const by = y;
    doc.setFillColor(240, 245, 255);
    doc.setDrawColor(200, 215, 255);
    doc.setLineWidth(0.3);
    doc.roundedRect(bx, by, boxW, 16, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(80, 100, 150);
    doc.text(kpis[i].label, bx + 3, by + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(20, 30, 80);
    const vStr = kpis[i].value;
    // wrap if needed
    const vLines = doc.splitTextToSize(vStr, boxW - 4);
    doc.text(vLines, bx + 3, by + 12);
    doc.setTextColor(0, 0, 0);
  }
  doc.setDrawColor(0, 0, 0);
  y += 22;

  // ── Payment Breakdown ─────────────────────────────────────────────────────
  if (data.by_payment?.length) {
    y = checkPage(doc, y, 30);
    y = a4SectionTitle(doc, 'Payment Breakdown', y);
    const colW = [60, 30, 50];
    doc.setFillColor(37, 99, 235);
    doc.rect(A4_ML, y - 4, A4_CW, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text('Method',      A4_ML + 2,                    y);
    doc.text('Count',       A4_ML + colW[0] + 2,          y);
    doc.text('Total',       A4_ML + colW[0] + colW[1] + 2,y);
    doc.setTextColor(0, 0, 0);
    y += 4;
    let alt = false;
    for (const p of data.by_payment) {
      if (alt) { doc.setFillColor(248, 249, 250); doc.rect(A4_ML, y - 4, A4_CW, 5.5, 'F'); }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(p.payment_method,   A4_ML + 2,                    y);
      doc.text(String(p.count),    A4_ML + colW[0] + 2,          y);
      doc.text(formatKsh(p.total), A4_ML + colW[0] + colW[1] + 2,y);
      y += 5.5;
      alt = !alt;
    }
    y += 3;
    y = a4Divider(doc, y);
  }

  // ── Day-by-Day ────────────────────────────────────────────────────────────
  if (data.daily_totals?.length) {
    y = checkPage(doc, y, 30);
    y = a4SectionTitle(doc, 'Day-by-Day Summary', y);
    const colW = [45, 35, 50, 44];
    doc.setFillColor(37, 99, 235);
    doc.rect(A4_ML, y - 4, A4_CW, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    let cx = A4_ML + 2;
    ['Date', 'Transactions', 'Total', ''].forEach((h, i) => {
      doc.text(h, cx, y);
      cx += colW[i];
    });
    doc.setTextColor(0, 0, 0);
    y += 4;
    let alt = false;
    for (const d of data.daily_totals) {
      y = checkPage(doc, y, 6);
      if (alt) { doc.setFillColor(248, 249, 250); doc.rect(A4_ML, y - 4, A4_CW, 5.5, 'F'); }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      cx = A4_ML + 2;
      doc.text(formatDateShort(d.date),      cx, y); cx += colW[0];
      doc.text(String(d.transaction_count),  cx, y); cx += colW[1];
      doc.text(formatKsh(d.total),           cx, y);
      y += 5.5;
      alt = !alt;
    }
    y += 3;
    y = a4Divider(doc, y);
  }

  // ── Top Products ──────────────────────────────────────────────────────────
  if (data.top_items?.length) {
    y = checkPage(doc, y, 30);
    y = a4SectionTitle(doc, 'Top Products This Month', y);
    const colW = [70, 35, 35, 34];
    doc.setFillColor(37, 99, 235);
    doc.rect(A4_ML, y - 4, A4_CW, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    let cx = A4_ML + 2;
    ['Product', 'Qty Sold', 'Revenue', ''].forEach((h, i) => {
      doc.text(h, cx, y);
      cx += colW[i];
    });
    doc.setTextColor(0, 0, 0);
    y += 4;
    let alt = false;
    for (const item of data.top_items) {
      y = checkPage(doc, y, 6);
      const name = item.color ? `${item.product_name} ${item.color}` : item.product_name;
      const short = name.length > 30 ? name.substring(0, 29) + '…' : name;
      if (alt) { doc.setFillColor(248, 249, 250); doc.rect(A4_ML, y - 4, A4_CW, 5.5, 'F'); }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      cx = A4_ML + 2;
      doc.text(short,               cx, y); cx += colW[0];
      doc.text(formatQty(item),     cx, y); cx += colW[1];
      doc.text(formatKsh(item.total_revenue), cx, y);
      y += 5.5;
      alt = !alt;
    }
    y += 3;
    y = a4Divider(doc, y);
  }

  // ── Footer on last page ───────────────────────────────────────────────────
  y = checkPage(doc, y, 20);
  a4Divider(doc, y, true);
  y += 5;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  const footerLine = `${COMPANY.name}  |  ${COMPANY.tel}`;
  const fW = doc.getTextWidth(footerLine);
  doc.text(footerLine, (A4_W - fW) / 2, y);
  doc.setTextColor(0, 0, 0);

  return doc;
}

// ─────────────────────────────────────────────────────────────────────────────
// Download / Print helpers
// ─────────────────────────────────────────────────────────────────────────────

export async function downloadDailyReport(data) {
  const doc = await generateDailyReportPDF(data);
  doc.save(`daily-report-${data.date}.pdf`);
}

export async function printDailyReport(data) {
  const doc = await generateDailyReportPDF(data);
  doc.autoPrint();
  window.open(doc.output('bloburl'), '_blank');
}

export async function downloadMonthlyReport(data) {
  const doc = await generateMonthlyReportPDF(data);
  doc.save(`monthly-report-${data.month}.pdf`);
}

export async function printMonthlyReport(data) {
  const doc = await generateMonthlyReportPDF(data);
  doc.autoPrint();
  window.open(doc.output('bloburl'), '_blank');
}
