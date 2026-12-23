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
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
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
 * Draws one tall, spacious, B&W-print-friendly portrait bank challan column.
 * Placed 3-across on one single A4 sheet: Bank Copy | School Copy | Student / Family Copy.
 * Zero barcode. Clean white background with crisp high-contrast ink borders.
 */
function drawPortraitBankColumn(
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
  const pad = 20;
  const innerW = w - pad * 2;
  const isPaid = challan.status === 'Paid';
  const isPending = challan.status === 'PendingVerification';
  const isOverdue = challan.status === 'Overdue';
  const dailyFine = Number(challan.dailyFineRate || 50);
  const netAfterDue = Number(challan.netAmount || 0) + dailyFine * 5;

  // Clean outer white sheet with sharp dark border (prints razor-sharp in B&W)
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#111827';
  ctx.stroke();

  // Top light-tinted header bar (no heavy ink flood — crisp in B&W photocopiers)
  const copyBarH = 38;
  ctx.save();
  drawRoundedRect(ctx, x, y, w, copyBarH, 8);
  ctx.clip();
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(x, y, w, copyBarH);
  ctx.restore();

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y + copyBarH);
  ctx.lineTo(x + w, y + copyBarH);
  ctx.stroke();

  // Copy badge (outlined crisp black box)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(copyLabel.toUpperCase(), x + pad, y + 24);

  // Status pill on right of top bar (high contrast outlined)
  const statusText = isPaid ? 'PAID' : isPending ? 'VERIFYING' : isOverdue ? 'OVERDUE' : 'UNPAID';
  const badgeW = 92;
  drawRoundedRect(ctx, x + w - pad - badgeW, y + 8, badgeW, 22, 4);
  ctx.fillStyle = isPaid ? '#e2e8f0' : '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#111827';
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 10.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(statusText, x + w - pad - badgeW / 2, y + 23);

  // School Emblem + Name section
  let cy = y + copyBarH + 18;
  const logoSize = 58;
  drawRoundedRect(ctx, x + pad, cy, logoSize, logoSize, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#111827';
  ctx.stroke();
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, x + pad + 3, cy + 3, logoSize - 6, logoSize - 6, 6);
    ctx.clip();
    ctx.drawImage(logoImg, x + pad + 3, cy + 3, logoSize - 6, logoSize - 6);
    ctx.restore();
  } else {
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((schoolName || 'S').slice(0, 1).toUpperCase(), x + pad + logoSize / 2, cy + 38);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 19px sans-serif';
  drawTruncatedText(ctx, schoolName || 'School Accounts Office', x + pad + logoSize + 14, cy + 23, innerW - logoSize - 14);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 10.5px sans-serif';
  ctx.fillText('OFFICIAL FEE CHALLAN  ·  BANK DEPOSIT SLIP', x + pad + logoSize + 14, cy + 41);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 11px monospace';
  drawTruncatedText(ctx, `Challan #${challan.challanNo}  |  Month: ${challan.monthLabel}`, x + pad + logoSize + 14, cy + 56, innerW - logoSize - 14);

  // Double horizontal divider line (classic bank voucher detail)
  cy += logoSize + 14;
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + pad, cy);
  ctx.lineTo(x + w - pad, cy);
  ctx.stroke();
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x + pad, cy + 4);
  ctx.lineTo(x + w - pad, cy + 4);
  ctx.stroke();

  // Student Details Box (clean airy rows)
  cy += 16;
  const infoH = 196;
  drawRoundedRect(ctx, x + pad, cy, innerW, infoH, 6);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#475569';
  ctx.stroke();

  const infoRows: Array<[string, string, boolean?]> = [
    ['Student Name', challan.studentName, false],
    ['Father / Guardian', challan.guardianName || 'Parent / Guardian', false],
    ['Student ID / Roll', challan.studentId, true],
    ['Class / Section', `${challan.className}${challan.sectionCode ? ` - ${challan.sectionCode}` : ''}`, false],
    ['Issue Date', challan.issueDate, true],
    ['Due Date', challan.dueDate, true],
  ];

  const rowStep = infoH / infoRows.length;
  infoRows.forEach(([label, val, isMono], idx) => {
    const ry = cy + idx * rowStep;
    if (idx > 0) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x + pad + 10, ry);
      ctx.lineTo(x + pad + innerW - 10, ry);
      ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText(label.toUpperCase(), x + pad + 12, ry + 21);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = isMono ? 'bold 13px monospace' : 'bold 13px sans-serif';
    drawTruncatedText(ctx, val, x + pad + innerW - 12, ry + 21, innerW * 0.58);
  });

  // Fee Particulars Table
  cy += infoH + 18;
  const tblHeaderH = 34;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(x + pad, cy, innerW, tblHeaderH);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x + pad, cy, innerW, tblHeaderH);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 11.5px sans-serif';
  ctx.fillText('PARTICULARS / FEE HEADS', x + pad + 12, cy + 22);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT (PKR)', x + pad + innerW - 12, cy + 22);
  cy += tblHeaderH;

  const hasCombinedEntries = Array.isArray(challan.entries) && challan.entries.length > 1;
  const lines: Array<{ label: string; sub?: string; amount: number }> = [];

  if (hasCombinedEntries) {
    challan.entries!.slice(0, 5).forEach((entry, i) => {
      lines.push({
        label: `${i + 1}. ${entry.title}`,
        sub: `Issued ${entry.issueDate} · Due ${entry.dueDate}`,
        amount: Number(entry.amount || 0),
      });
    });
    if (challan.entries!.length > 5) {
      lines.push({
        label: `+ ${challan.entries!.length - 5} more combined item(s)`,
        amount: challan.entries!.slice(5).reduce((s, e) => s + Number(e.amount || 0), 0),
      });
    }
  } else {
    lines.push({ label: 'Monthly Tuition Fee', amount: Number(challan.tuitionFee || 0) });
    if (Number(challan.examFee || 0) > 0) {
      lines.push({ label: 'Examination & Test Fee', amount: Number(challan.examFee || 0) });
    }
    if (Number(challan.otherFee || 0) > 0) {
      lines.push({ label: 'Other Charges / Lab / Transport', amount: Number(challan.otherFee || 0) });
    }
  }

  if (Number(challan.lateFine || 0) > 0) {
    lines.push({
      label: `Late Payment Fine${challan.daysLate ? ` (${challan.daysLate}d overdue)` : ''}`,
      amount: Number(challan.lateFine || 0),
    });
  }
  if (Number(challan.scholarshipPercent || 0) > 0) {
    lines.push({
      label: `Scholarship Concession (${challan.scholarshipPercent}%)`,
      amount: -Number(challan.scholarshipAmount || 0),
    });
  }

  // Always show a neat spacious table with minimum 5 rows so the portrait slip feels balanced
  const minRows = Math.max(lines.length, 5);
  for (let i = 0; i < minRows; i++) {
    const it = lines[i];
    const rH = it?.sub ? 42 : 34;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(x + pad, cy, innerW, rH);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + pad, cy, innerW, rH);

    if (it) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12.5px sans-serif';
      drawTruncatedText(ctx, it.label, x + pad + 12, cy + (it.sub ? 18 : 22), innerW - 140);
      if (it.sub) {
        ctx.fillStyle = '#475569';
        ctx.font = '10px monospace';
        drawTruncatedText(ctx, it.sub, x + pad + 12, cy + 33, innerW - 140);
      }

      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 13px monospace';
      const prefix = it.amount < 0 ? '- ' : '';
      ctx.fillText(`${prefix}${Math.abs(it.amount).toLocaleString()}`, x + pad + innerW - 12, cy + (it.sub ? 21 : 22));
    }
    cy += rH;
  }

  // Payable Before Due Date (bold high-contrast box)
  cy += 14;
  drawRoundedRect(ctx, x + pad, cy, innerW, 56, 6);
  ctx.fillStyle = '#f1f5f9';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#111827';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 10.5px sans-serif';
  ctx.fillText('PAYABLE WITHIN DUE DATE', x + pad + 14, cy + 21);
  ctx.fillStyle = '#475569';
  ctx.font = '10px monospace';
  ctx.fillText(`Due: ${challan.dueDate}`, x + pad + 14, cy + 40);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 23px monospace';
  ctx.fillText(`Rs. ${Number(challan.netAmount || 0).toLocaleString()}`, x + pad + innerW - 14, cy + 36);
  cy += 64;

  // Payable After Due Date (crisp dashed border for B&W clarity)
  drawRoundedRect(ctx, x + pad, cy, innerW, 42, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#334155';
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText(`AFTER DUE DATE (+Rs. ${dailyFine}/day)`, x + pad + 14, cy + 26);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(`Rs. ${netAfterDue.toLocaleString()}+`, x + pad + innerW - 14, cy + 27);
  cy += 52;

  // Pending Arrears box (if multiple unpaid months)
  if (options?.arrearsCount && options.arrearsCount > 1) {
    drawRoundedRect(ctx, x + pad, cy, innerW, 42, 6);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#111827';
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(`ARREARS: ${options.arrearsCount} UNPAID MONTHS`, x + pad + 12, cy + 17);
    ctx.font = '10px monospace';
    drawTruncatedText(
      ctx,
      `${(options.arrearsMonths || []).slice(0, 4).join(', ')} · Total Rs. ${(options.arrearsTotal || 0).toLocaleString()}`,
      x + pad + 12,
      cy + 33,
      innerW - 24
    );
    cy += 52;
  }

  // Authorized Bank Accounts Box (anchored comfortably above stamp area)
  const stampBoxH = 122;
  const sigAreaH = 82;
  const footerH = 26;
  const stampBoxY = y + h - footerH - sigAreaH - stampBoxH;
  const bankBoxY = Math.max(cy + 6, stampBoxY - 148);
  const bankBoxH = Math.max(96, stampBoxY - bankBoxY - 14);

  drawRoundedRect(ctx, x + pad, bankBoxY, innerW, bankBoxH, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#475569';
  ctx.stroke();

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(x + pad + 1, bankBoxY + 1, innerW - 2, 26);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + pad, bankBoxY + 27);
  ctx.lineTo(x + pad + innerW, bankBoxY + 27);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('AUTHORIZED BANK / DEPOSIT ACCOUNTS', x + pad + 12, bankBoxY + 18);

  if (activeAccounts.length === 0) {
    ctx.fillStyle = '#334155';
    ctx.font = 'italic 11.5px sans-serif';
    ctx.fillText('Deposit directly at the School Accounts Office.', x + pad + 12, bankBoxY + 54);
    ctx.fillText('Keep the stamped slip as payment receipt.', x + pad + 12, bankBoxY + 74);
  } else {
    let ay = bankBoxY + 46;
    for (const b of activeAccounts.slice(0, 3)) {
      if (ay > bankBoxY + bankBoxH - 12) break;
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11.5px sans-serif';
      drawTruncatedText(ctx, `${b.bankName} · ${b.accountTitle}`, x + pad + 12, ay, innerW - 24);
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 11px monospace';
      drawTruncatedText(ctx, `A/C: ${b.accountNumber}`, x + pad + 12, ay + 15, innerW - 24);
      ay += 33;
    }
  }

  // Official Bank Stamp & Date Box
  ctx.save();
  drawRoundedRect(ctx, x + pad, stampBoxY, innerW, stampBoxH, 6);
  ctx.fillStyle = isPaid ? '#f1f5f9' : '#ffffff';
  ctx.fill();
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#334155';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('BANK / SCHOOL OFFICE STAMP & DATE', x + pad + 12, stampBoxY + 20);

  if (challan.paymentReference) {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10.5px monospace';
    drawTruncatedText(ctx, `TRX: ${challan.paymentReference}`, x + pad + 12, stampBoxY + 48, innerW - 120);
  }
  ctx.fillStyle = '#334155';
  ctx.font = '10.5px monospace';
  ctx.fillText('Date: ____ / ____ / ______', x + pad + 12, stampBoxY + stampBoxH - 18);

  // Clean monochrome circular status seal
  const sealX = x + pad + innerW - 58;
  const sealY = stampBoxY + stampBoxH / 2 + 6;
  const sealR = 36;
  ctx.save();
  ctx.translate(sealX, sealY);
  ctx.rotate(-0.15);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, sealR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, sealR - 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(statusText, 0, 2);
  ctx.font = '8px monospace';
  ctx.fillText(challan.issueDate.slice(0, 7), 0, 15);
  ctx.restore();

  // Bottom Signatures
  const sigY = y + h - footerH - 30;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '9.5px sans-serif';
  ctx.fillText(`Grace Period: ${challan.graceDays || 5} days  ·  Late fine Rs. ${dailyFine}/day`, x + pad, y + h - footerH - 64);

  const halfSig = innerW * 0.44;
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x + pad, sigY);
  ctx.lineTo(x + pad + halfSig, sigY);
  ctx.moveTo(x + w - pad - halfSig, sigY);
  ctx.lineTo(x + w - pad, sigY);
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Depositor / Parent', x + pad + halfSig / 2, sigY + 15);
  ctx.fillText('Bank / Accounts Officer', x + w - pad - halfSig / 2, sigY + 15);

  // Subtle light-gray footer bar (clean ink-saving B&W print)
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(x + 1, y + h - footerH, w - 2, footerH - 1);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + h - footerH);
  ctx.lineTo(x + w, y + h - footerH);
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 9.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${copyLabel.toUpperCase()}  ·  COMPUTER GENERATED VOUCHER`, x + w / 2, y + h - 9);
}

/**
 * Renders 3 tall, spacious portrait fee voucher slips side-by-side on ONE single A4 sheet
 * with vertical side cut lines (`✂`) and clean Black & White print styling (zero barcode).
 */
export async function renderVoucherCanvas(
  challan: FeeChallan,
  schoolName: string,
  schoolLogoUrl: string,
  bankAccounts: SchoolBankAccount[],
  options?: VoucherRenderOptions
): Promise<HTMLCanvasElement | null> {
  // Single A4 sheet proportioned cleanly so 3 tall portrait slips fill the entire page
  const width = 1754;
  const height = 1240;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const logoImg = await loadImage(schoolLogoUrl);
  const activeAccounts = bankAccounts.filter((b) => b.isActive);

  const outerPadX = 22;
  const outerPadY = 22;
  const cutGap = 28;
  const slipW = Math.floor((width - outerPadX * 2 - cutGap * 2) / 3);
  const slipH = height - outerPadY * 2;
  const copies = ['Bank Copy', 'School Copy', 'Student / Family Copy'];

  for (let i = 0; i < 3; i++) {
    const sx = outerPadX + i * (slipW + cutGap);
    drawPortraitBankColumn(
      ctx,
      sx,
      outerPadY,
      slipW,
      slipH,
      copies[i],
      challan,
      schoolName,
      logoImg,
      activeAccounts,
      options
    );

    // Vertical cut line on the sides between adjacent portrait slips
    if (i < 2) {
      const cutX = sx + slipW + cutGap / 2;
      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.moveTo(cutX, outerPadY);
      ctx.lineTo(cutX, height - outerPadY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Small scissors markers at top, middle & bottom of side cut line
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cutX - 9, outerPadY - 11, 18, 20);
      ctx.fillRect(cutX - 9, height / 2 - 11, 18, 22);
      ctx.fillRect(cutX - 9, height - outerPadY - 9, 18, 20);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✂', cutX, outerPadY + 4);
      ctx.fillText('✂', cutX, height / 2 + 5);
      ctx.fillText('✂', cutX, height - outerPadY + 5);
      ctx.restore();
    }
  }

  return canvas;
}

export function canvasToPdfBlob(canvas: HTMLCanvasElement): Blob {
  const jpegUrl = canvas.toDataURL('image/jpeg', 0.96);
  const base64Data = jpegUrl.replace(/^data:image\/jpeg;base64,/, '');
  const binaryString = atob(base64Data);
  const jpegBytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    jpegBytes[i] = binaryString.charCodeAt(i);
  }

  // Fits all 3 tall portrait slips onto ONE single A4 sheet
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
