import { type FeeChallan, type SchoolBankAccount } from '../types/markit';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  const clean = String(text || '');
  if (ctx.measureText(clean).width <= maxWidth) {
    ctx.fillText(clean, x, y);
    return;
  }
  let out = clean;
  while (out.length > 3 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  ctx.fillText(`${out}…`, x, y);
}

export interface VoucherRenderOptions {
  arrearsCount?: number;
  arrearsMonths?: string[];
  arrearsTotal?: number;
}

/**
 * Draws a single voucher column (used 3 times side-by-side: Bank, School, Student/Family Copy).
 */
function drawVoucherColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  copyLabel: string,
  challan: FeeChallan,
  schoolName: string,
  logoImg: HTMLImageElement | null,
  activeAccounts: SchoolBankAccount[],
  options?: VoucherRenderOptions
) {
  const pad = 18;
  const innerW = w - pad * 2;
  const isPaid = challan.status === 'Paid';

  // Outer card frame
  drawRoundedRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#091d4a';
  ctx.stroke();

  // Header band
  drawRoundedRect(ctx, x, y, w, 108, 10);
  ctx.fillStyle = '#091d4a';
  ctx.fill();
  // Square off bottom corners of header
  ctx.fillRect(x, y + 92, w, 16);

  // Gold stripe
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x, y + 108, w, 5);

  // Copy pill label (top-left of header)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(copyLabel.toUpperCase(), x + pad, y + 24);

  // Status badge (top-right of header)
  const statusColor = isPaid
    ? '#10b981'
    : challan.status === 'PendingVerification'
    ? '#38bdf8'
    : '#ef4444';
  const statusText =
    challan.status === 'PendingVerification' ? 'VERIFYING' : challan.status.toUpperCase();
  drawRoundedRect(ctx, x + w - pad - 88, y + 10, 88, 22, 6);
  ctx.fillStyle = statusColor;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(statusText, x + w - pad - 44, y + 25);

  // Logo + School name
  const logoSize = 48;
  drawRoundedRect(ctx, x + pad, y + 44, logoSize, logoSize, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#f59e0b';
  ctx.stroke();
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, x + pad + 2, y + 46, logoSize - 4, logoSize - 4, 6);
    ctx.clip();
    ctx.drawImage(logoImg, x + pad + 2, y + 46, logoSize - 4, logoSize - 4);
    ctx.restore();
  } else {
    ctx.fillStyle = '#091d4a';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((schoolName || 'M').slice(0, 1).toUpperCase(), x + pad + logoSize / 2, y + 75);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  drawTruncatedText(ctx, schoolName || 'MarkIt Model School', x + pad + logoSize + 12, y + 65, innerW - logoSize - 12);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '12px monospace';
  drawTruncatedText(
    ctx,
    `#${challan.challanNo} · ${challan.monthLabel}`,
    x + pad + logoSize + 12,
    y + 84,
    innerW - logoSize - 12
  );

  // Student info block
  let cy = y + 128;
  drawRoundedRect(ctx, x + pad, cy, innerW, 118, 8);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  const row = (label: string, val: string, ry: number, valColor = '#0f172a', mono = false) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(label, x + pad + 10, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = valColor;
    ctx.font = mono ? 'bold 12px monospace' : 'bold 12px sans-serif';
    drawTruncatedText(ctx, val, x + pad + innerW - 10, ry, innerW * 0.62);
  };

  row('STUDENT', challan.studentName, cy + 22);
  row('ID / ROLL', challan.studentId, cy + 42, '#0a2463', true);
  row('CLASS', `${challan.className}${challan.sectionCode ? ` · ${challan.sectionCode}` : ''}`, cy + 62);
  row('GUARDIAN', challan.guardianName || 'Parent / Guardian', cy + 82);
  row('ISSUE / DUE', `${challan.issueDate} → ${challan.dueDate}`, cy + 102, '#b91c1c', true);

  // Fee Breakdown Table
  cy += 132;
  drawRoundedRect(ctx, x + pad, cy, innerW, 28, 6);
  ctx.fillStyle = '#0a2463';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PARTICULARS', x + pad + 10, cy + 18);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT (RS)', x + pad + innerW - 10, cy + 18);
  cy += 28;

  const lines: Array<{ label: string; amount: number; color?: string }> = [
    { label: 'Monthly Tuition Fee', amount: challan.tuitionFee },
  ];
  if (challan.examFee > 0) lines.push({ label: 'Exam & Test Fee', amount: challan.examFee });
  if (challan.otherFee > 0) lines.push({ label: 'Other Charges / Labs', amount: challan.otherFee });
  if ((challan.lateFine || 0) > 0) {
    lines.push({
      label: `Late Fine${challan.daysLate ? ` (${challan.daysLate}d)` : ''}`,
      amount: challan.lateFine,
      color: '#b91c1c',
    });
  }
  if (challan.scholarshipPercent > 0) {
    lines.push({
      label: `Scholarship (${challan.scholarshipPercent}%)`,
      amount: -challan.scholarshipAmount,
      color: '#065f46',
    });
  }

  for (let i = 0; i < lines.length; i++) {
    const it = lines[i];
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(x + pad, cy, innerW, 26);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + pad, cy, innerW, 26);

    ctx.textAlign = 'left';
    ctx.fillStyle = it.color || '#1e293b';
    ctx.font = '11.5px sans-serif';
    drawTruncatedText(ctx, it.label, x + pad + 10, cy + 17, innerW - 105);

    ctx.textAlign = 'right';
    ctx.font = 'bold 11.5px monospace';
    const prefix = it.amount < 0 ? '- ' : '';
    ctx.fillText(`${prefix}${Math.abs(it.amount).toLocaleString()}`, x + pad + innerW - 10, cy + 17);
    cy += 26;
  }

  // Net Payable box
  cy += 6;
  drawRoundedRect(ctx, x + pad, cy, innerW, 42, 8);
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#f59e0b';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#091d4a';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('NET PAYABLE', x + pad + 10, cy + 25);

  ctx.textAlign = 'right';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`Rs. ${challan.netAmount.toLocaleString()}`, x + pad + innerW - 10, cy + 27);
  cy += 52;

  // Previous unpaid months / arrears warning (if any)
  if (options?.arrearsCount && options.arrearsCount > 1) {
    drawRoundedRect(ctx, x + pad, cy, innerW, 38, 6);
    ctx.fillStyle = '#fef2f2';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#fca5a5';
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(`PENDING ARREARS: ${options.arrearsCount} months unpaid`, x + pad + 8, cy + 15);
    ctx.font = '10px monospace';
    drawTruncatedText(
      ctx,
      (options.arrearsMonths || []).slice(0, 4).join(', ') +
        (options.arrearsTotal ? ` · Total Rs. ${options.arrearsTotal.toLocaleString()}` : ''),
      x + pad + 8,
      cy + 30,
      innerW - 16
    );
    cy += 46;
  }

  // Authorized Payment Accounts
  const acctBoxY = Math.max(cy + 4, y + h - 255);
  const acctBoxH = 128;
  drawRoundedRect(ctx, x + pad, acctBoxY, innerW, acctBoxH, 8);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#091d4a';
  ctx.font = 'bold 10px sans-serif';
  const accountHeader =
    activeAccounts.length > 0
      ? `PAYMENT ACCOUNTS (${activeAccounts.slice(0, 3).map((b) => b.bankName).join(' / ')})`
      : 'PAYMENT DETAILS';
  drawTruncatedText(ctx, accountHeader, x + pad + 10, acctBoxY + 18, innerW - 20);

  if (activeAccounts.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = 'italic 11px sans-serif';
    ctx.fillText('Pay directly at the School Accounts Office.', x + pad + 10, acctBoxY + 46);
  } else {
    let ay = acctBoxY + 38;
    for (const b of activeAccounts.slice(0, 3)) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10.5px sans-serif';
      drawTruncatedText(ctx, `${b.bankName} · ${b.accountTitle}`, x + pad + 10, ay, innerW - 20);
      ctx.fillStyle = '#0a2463';
      ctx.font = 'bold 10.5px monospace';
      drawTruncatedText(ctx, `A/C: ${b.accountNumber}`, x + pad + 10, ay + 13, innerW - 20);
      ay += 30;
    }
  }

  // TRX reference line if submitted
  if (challan.paymentReference) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1e40af';
    ctx.font = 'bold 10px monospace';
    drawTruncatedText(
      ctx,
      `TRX: ${challan.paymentReference}${challan.paidAt ? ` (${challan.paidAt})` : ''}`,
      x + pad + 6,
      acctBoxY + acctBoxH + 18,
      innerW - 12
    );
  }

  // Bottom Signatures & Stamp
  const sigY = y + h - 54;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = '9.5px sans-serif';
  ctx.fillText(`Late fine Rs. ${challan.dailyFineRate || 50}/day · Grace ${challan.graceDays || 5}d`, x + pad, y + h - 88);

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + pad, sigY);
  ctx.lineTo(x + pad + innerW * 0.44, sigY);
  ctx.moveTo(x + pad + innerW * 0.56, sigY);
  ctx.lineTo(x + pad + innerW, sigY);
  ctx.stroke();

  ctx.fillStyle = '#091d4a';
  ctx.font = 'bold 9.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Depositor / Parent', x + pad + innerW * 0.22, sigY + 13);
  ctx.fillText('Bank / School Officer', x + pad + innerW * 0.78, sigY + 13);

  // Stamp seal
  const stampColor = isPaid ? '#047857' : '#b91c1c';
  ctx.save();
  ctx.strokeStyle = stampColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x + w / 2, sigY - 12, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = stampColor;
  ctx.font = 'bold 7px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isPaid ? 'PAID' : 'DUE', x + w / 2, sigY - 12);
  ctx.font = '6px monospace';
  ctx.fillText(challan.issueDate.slice(5), x + w / 2, sigY - 4);
  ctx.restore();

  // Footer strip
  ctx.fillStyle = '#091d4a';
  ctx.fillRect(x, y + h - 16, w, 16);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${copyLabel} · Computer Generated Voucher`, x + w / 2, y + h - 5);
}

/**
 * Renders a crisp A4 Landscape 3-Copy Family Fee Voucher:
 * Bank Copy | School Copy | Student / Family Copy
 */
export async function renderVoucherCanvas(
  challan: FeeChallan,
  schoolName: string,
  schoolLogoUrl: string,
  bankAccounts: SchoolBankAccount[],
  options?: VoucherRenderOptions
): Promise<HTMLCanvasElement | null> {
  const width = 1680;
  const height = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  const logoImg = await loadImage(schoolLogoUrl);
  const activeAccounts = bankAccounts.filter((b) => b.isActive);

  const outerPad = 24;
  const gap = 36;
  const colW = Math.floor((width - outerPad * 2 - gap * 2) / 3);
  const colH = height - outerPad * 2;
  const copies = ['Bank Copy', 'School Copy', 'Student / Family Copy'];

  for (let i = 0; i < 3; i++) {
    const cx = outerPad + i * (colW + gap);
    drawVoucherColumn(
      ctx,
      cx,
      outerPad,
      colW,
      colH,
      copies[i],
      challan,
      schoolName,
      logoImg,
      activeAccounts,
      options
    );

    // Dashed vertical cut line between copies
    if (i < 2) {
      const cutX = cx + colW + gap / 2;
      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(cutX, outerPad);
      ctx.lineTo(cutX, height - outerPad);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✂', cutX, outerPad - 6);
      ctx.fillText('✂', cutX, height - outerPad + 14);
      ctx.restore();
    }
  }

  return canvas;
}

export function canvasToPdfBlob(canvas: HTMLCanvasElement): Blob {
  const jpegUrl = canvas.toDataURL('image/jpeg', 0.95);
  const base64Data = jpegUrl.replace(/^data:image\/jpeg;base64,/, '');
  const binaryString = atob(base64Data);
  const jpegBytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    jpegBytes[i] = binaryString.charCodeAt(i);
  }

  // A4 Landscape dimensions when wide (3-copy voucher), otherwise Portrait
  const isLandscape = canvas.width > canvas.height;
  const pageWidth = isLandscape ? 841.89 : 595.28;
  const pageHeight = isLandscape ? 595.28 : 841.89;

  const contentStream = `q\n${pageWidth.toFixed(2)} 0 0 ${pageHeight.toFixed(2)} 0 0 cm\n/Im1 Do\nQ\n`;
  const contentBytes = new TextEncoder().encode(contentStream);

  const parts: Uint8Array[] = [];
  let currentOffset = 0;
  const offsets: number[] = [0];

  function addString(str: string) {
    const b = new TextEncoder().encode(str);
    parts.push(b);
    currentOffset += b.length;
  }

  function addBytes(b: Uint8Array) {
    parts.push(b);
    currentOffset += b.length;
  }

  addString('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  offsets.push(currentOffset);
  addString('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  offsets.push(currentOffset);
  addString('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  offsets.push(currentOffset);
  addString(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Resources << /XObject << /Im1 4 0 R >> /ProcSet [/PDF /ImageC] >> /Contents 5 0 R >>\nendobj\n`
  );
  offsets.push(currentOffset);
  addString(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  addBytes(jpegBytes);
  addString('\nendstream\nendobj\n');
  offsets.push(currentOffset);
  addString(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  addBytes(contentBytes);
  addString('endstream\nendobj\n');

  const xrefOffset = currentOffset;
  addString(`xref\n0 6\n0000000000 65535 f \n`);
  for (let i = 1; i <= 5; i++) {
    addString(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  addString(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return new Blob(parts as unknown as BlobPart[], { type: 'application/pdf' });
}

export async function downloadVoucherAsPng(
  challan: FeeChallan,
  schoolName: string,
  schoolLogoUrl: string,
  bankAccounts: SchoolBankAccount[],
  options?: VoucherRenderOptions
) {
  const canvas = await renderVoucherCanvas(challan, schoolName, schoolLogoUrl, bankAccounts, options);
  if (!canvas) return;
  const dataUrl = canvas.toDataURL('image/png');
  const safeNo = challan.challanNo.replace(/[^A-Za-z0-9_-]/g, '_');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `Fee_Voucher_3Copy_${safeNo}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadVoucherAsPdf(
  challan: FeeChallan,
  schoolName: string,
  schoolLogoUrl: string,
  bankAccounts: SchoolBankAccount[],
  options?: VoucherRenderOptions
) {
  const canvas = await renderVoucherCanvas(challan, schoolName, schoolLogoUrl, bankAccounts, options);
  if (!canvas) return;
  const pdfBlob = canvasToPdfBlob(canvas);
  const blobUrl = URL.createObjectURL(pdfBlob);
  const safeNo = challan.challanNo.replace(/[^A-Za-z0-9_-]/g, '_');
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `Fee_Voucher_3Copy_${safeNo}.pdf`;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(blobUrl);
  }, 1000);
}
