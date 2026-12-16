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

export async function renderVoucherCanvas(
  challan: FeeChallan,
  schoolName: string,
  schoolLogoUrl: string,
  bankAccounts: SchoolBankAccount[]
): Promise<HTMLCanvasElement | null> {
  const width = 1200;
  const height = 1680;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Outer Border & Header Banner
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#091d4a';
  ctx.strokeRect(20, 20, width - 40, height - 40);

  // Header Gradient
  const grad = ctx.createLinearGradient(20, 20, width - 20, 180);
  grad.addColorStop(0, '#091d4a');
  grad.addColorStop(0.5, '#0a2463');
  grad.addColorStop(1, '#13368a');
  ctx.fillStyle = grad;
  ctx.fillRect(20, 20, width - 40, 180);

  // Gold accent stripe
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(20, 196, width - 40, 8);

  // School Logo
  const logoImg = await loadImage(schoolLogoUrl);
  const logoBoxX = 50;
  const logoBoxY = 40;
  const logoBoxSize = 130;

  drawRoundedRect(ctx, logoBoxX, logoBoxY, logoBoxSize, logoBoxSize, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#f59e0b';
  ctx.stroke();

  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, logoBoxX + 4, logoBoxY + 4, logoBoxSize - 8, logoBoxSize - 8, 12);
    ctx.clip();
    ctx.drawImage(logoImg, logoBoxX + 4, logoBoxY + 4, logoBoxSize - 8, logoBoxSize - 8);
    ctx.restore();
  } else {
    // Elegant fallback emblem
    ctx.fillStyle = '#091d4a';
    ctx.beginPath();
    ctx.arc(logoBoxX + logoBoxSize / 2, logoBoxY + logoBoxSize / 2, 45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎓', logoBoxX + logoBoxSize / 2, logoBoxY + logoBoxSize / 2);
  }

  // School Header Text
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('OFFICIAL STUDENT FEE CHALLAN & FAMILY INVOICE', 205, 68);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 36px sans-serif';
  ctx.fillText(schoolName || 'MarkIt Model School', 205, 112);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '18px sans-serif';
  ctx.fillText(`${challan.title} · Month: ${challan.monthLabel}`, 205, 146);

  // Challan No & Status Box (top right)
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(challan.challanNo, width - 50, 75);

  const status = challan.status;
  const isPaid = status === 'Paid';
  const statusColor = isPaid ? '#10b981' : status === 'PendingVerification' ? '#38bdf8' : '#ef4444';
  const statusBg = isPaid ? '#064e3b' : status === 'PendingVerification' ? '#0c4a6e' : '#7f1d1d';

  drawRoundedRect(ctx, width - 240, 100, 190, 44, 10);
  ctx.fillStyle = statusBg;
  ctx.fill();
  ctx.strokeStyle = statusColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(status.toUpperCase(), width - 145, 128);

  // Student Details Box
  let yPos = 230;
  drawRoundedRect(ctx, 50, yPos, width - 100, 190, 16);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.stroke();

  const col1X = 80;
  const col2X = 400;
  const col3X = 720;
  const col4X = 960;

  // Row 1
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('STUDENT NAME', col1X, yPos + 36);
  ctx.fillText('STUDENT ID', col2X, yPos + 36);
  ctx.fillText('CLASS & SECTION', col3X, yPos + 36);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(challan.studentName, col1X, yPos + 64);

  ctx.fillStyle = '#0a2463';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(challan.studentId, col2X, yPos + 64);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`${challan.className} · ${challan.sectionCode}`, col3X, yPos + 64);

  // Row 2
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('GUARDIAN / PARENT', col1X, yPos + 112);
  ctx.fillText('ISSUE DATE', col2X, yPos + 112);
  ctx.fillText('DUE DATE', col3X, yPos + 112);
  ctx.fillText('GRACE PERIOD', col4X, yPos + 112);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(challan.guardianName || 'Parent / Guardian', col1X, yPos + 138);

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(challan.issueDate, col2X, yPos + 138);

  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(challan.dueDate, col3X, yPos + 138);

  ctx.fillStyle = '#0369a1';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`${challan.graceDays || 5} Days`, col4X, yPos + 138);

  // Note bar inside student box
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(col1X, yPos + 158, width - 160, 1);
  ctx.fillStyle = '#475569';
  ctx.font = '13px sans-serif';
  ctx.fillText(
    `Policy: Late fine Rs. ${challan.dailyFineRate || 50}/day applies past due date · Portal access locks after 5-day grace period`,
    col1X,
    yPos + 178
  );

  // Fee Table
  yPos = 450;
  const tableX = 50;
  const tableW = width - 100;

  // Table Header
  drawRoundedRect(ctx, tableX, yPos, tableW, 46, 10);
  ctx.fillStyle = '#091d4a';
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FEE DESCRIPTION / BILLING PARTICULARS', tableX + 30, yPos + 29);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT (PKR)', tableX + tableW - 30, yPos + 29);

  yPos += 46;

  const feeItems: Array<{ label: string; amount: number; color?: string; strike?: boolean }> = [
    { label: 'Monthly Tuition Fee', amount: challan.tuitionFee },
  ];
  if (challan.examFee > 0) {
    feeItems.push({ label: 'Examination & Assessment Fee', amount: challan.examFee });
  }
  if (challan.otherFee > 0) {
    feeItems.push({ label: 'Other Facilities & Lab Charges', amount: challan.otherFee });
  }
  if ((challan.lateFine || 0) > 0) {
    const note = challan.daysLate ? ` (${challan.daysLate} days @ Rs. ${challan.dailyFineRate || 50}/day)` : '';
    feeItems.push({ label: `Late Fee Fine${note}`, amount: challan.lateFine, color: '#b91c1c' });
  }

  for (let i = 0; i < feeItems.length; i++) {
    const item = feeItems[i];
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(tableX, yPos, tableW, 44);
    ctx.strokeStyle = '#e2e8f0';
    ctx.strokeRect(tableX, yPos, tableW, 44);

    ctx.textAlign = 'left';
    ctx.fillStyle = item.color || '#1e293b';
    ctx.font = '16px sans-serif';
    ctx.fillText(item.label, tableX + 30, yPos + 28);

    ctx.textAlign = 'right';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(`Rs. ${item.amount.toLocaleString()}`, tableX + tableW - 30, yPos + 28);

    yPos += 44;
  }

  // Gross Total Row
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(tableX, yPos, tableW, 44);
  ctx.strokeStyle = '#cbd5e1';
  ctx.strokeRect(tableX, yPos, tableW, 44);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Gross Total Charges', tableX + 30, yPos + 28);

  ctx.textAlign = 'right';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`Rs. ${challan.baseAmount.toLocaleString()}`, tableX + tableW - 30, yPos + 28);

  yPos += 44;

  // Scholarship Row (if applicable)
  if (challan.scholarshipPercent > 0) {
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(tableX, yPos, tableW, 46);
    ctx.strokeStyle = '#6ee7b7';
    ctx.strokeRect(tableX, yPos, tableW, 46);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#065f46';
    ctx.font = 'bold 16px sans-serif';
    const reasonText = challan.scholarshipReason ? ` · ${challan.scholarshipReason}` : '';
    ctx.fillText(`Scholarship / Concession (${challan.scholarshipPercent}%${reasonText})`, tableX + 30, yPos + 29);

    ctx.textAlign = 'right';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`- Rs. ${challan.scholarshipAmount.toLocaleString()}`, tableX + tableW - 30, yPos + 29);

    yPos += 46;
  }

  // NET PAYABLE HIGHLIGHT BOX
  drawRoundedRect(ctx, tableX, yPos, tableW, 64, 12);
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#f59e0b';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#091d4a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('NET PAYABLE AMOUNT (PKR)', tableX + 30, yPos + 40);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#091d4a';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(`Rs. ${challan.netAmount.toLocaleString()}`, tableX + tableW - 30, yPos + 42);

  yPos += 84;

  // Payment Reference info (if submitted or paid)
  if (challan.paymentReference) {
    drawRoundedRect(ctx, tableX, yPos, tableW, 58, 12);
    ctx.fillStyle = '#eff6ff';
    ctx.fill();
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#1e40af';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(
      `Submitted Payment TRX: ${challan.paymentBankName || 'Bank'} · Reference #${challan.paymentReference}`,
      tableX + 25,
      yPos + 35
    );

    ctx.textAlign = 'right';
    ctx.font = '14px monospace';
    ctx.fillText(
      challan.paidAt ? `Paid Date: ${challan.paidAt}` : 'Status: Pending Verification',
      tableX + tableW - 25,
      yPos + 35
    );

    yPos += 74;
  }

  // Authorized Bank Accounts Section
  drawRoundedRect(ctx, tableX, yPos, tableW, 230, 16);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#091d4a';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('AUTHORIZED SCHOOL PAYMENT ACCOUNTS (Easypaisa / JazzCash / Banks)', tableX + 25, yPos + 32);

  const activeAccounts = bankAccounts.filter((b) => b.isActive).slice(0, 3);
  if (activeAccounts.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = 'italic 15px sans-serif';
    ctx.fillText('Please deposit fee directly at the School Accounts Cash Office.', tableX + 25, yPos + 70);
  } else {
    const cardW = (tableW - 60) / Math.min(activeAccounts.length, 3);
    for (let i = 0; i < activeAccounts.length; i++) {
      const b = activeAccounts[i];
      const cardX = tableX + 20 + i * (cardW + 10);
      const cardY = yPos + 48;

      drawRoundedRect(ctx, cardX, cardY, cardW, 160, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#091d4a';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(b.bankName, cardX + 16, cardY + 32);

      ctx.fillStyle = '#475569';
      ctx.font = '13px sans-serif';
      ctx.fillText(`Title: ${b.accountTitle}`, cardX + 16, cardY + 62);

      ctx.fillStyle = '#0a2463';
      ctx.font = 'bold 17px monospace';
      ctx.fillText(`A/C: ${b.accountNumber}`, cardX + 16, cardY + 95);

      if (b.iban) {
        ctx.fillStyle = '#64748b';
        ctx.font = '12px monospace';
        ctx.fillText(`IBAN: ${b.iban.slice(0, 24)}`, cardX + 16, cardY + 125);
      }
    }
  }

  yPos += 250;

  // Signatures & Official Stamp
  const sigY = yPos + 50;

  // Left: Instructions
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = '13px sans-serif';
  ctx.fillText('• Please submit digital TRX receipt or bank deposit slip online.', tableX, sigY - 10);
  ctx.fillText('• Ensure payment is made prior to the 5-day grace lock cutoff.', tableX, sigY + 12);
  ctx.fillText('• Computer generated receipt. Valid upon official system confirmation.', tableX, sigY + 34);

  // Right: Signatures
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width - 320, sigY + 20);
  ctx.lineTo(width - 50, sigY + 20);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#091d4a';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('Authorized Accounts Officer / Principal', width - 185, sigY + 42);

  // Stamp circle simulation
  const stampX = width - 420;
  const stampY = sigY + 10;
  ctx.save();
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(stampX, stampY, 40, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('OFFICIAL STAMP', stampX, stampY - 12);
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(isPaid ? 'PAID & VERIFIED' : 'ACCOUNTS DEPT', stampX, stampY + 4);
  ctx.font = '10px monospace';
  ctx.fillText(challan.issueDate, stampX, stampY + 18);
  ctx.restore();

  // Bottom bar
  ctx.fillStyle = '#091d4a';
  ctx.fillRect(20, height - 35, width - 40, 15);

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

  // A4 dimensions: 595.28 x 841.89 points
  const pageWidth = 595.28;
  const pageHeight = 841.89;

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

  // Header
  addString('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // Obj 1: Catalog
  offsets.push(currentOffset);
  addString('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  offsets.push(currentOffset);
  addString('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // Obj 3: Page
  offsets.push(currentOffset);
  addString(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Resources << /XObject << /Im1 4 0 R >> /ProcSet [/PDF /ImageC] >> /Contents 5 0 R >>\nendobj\n`
  );

  // Obj 4: Image XObject
  offsets.push(currentOffset);
  addString(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  addBytes(jpegBytes);
  addString('\nendstream\nendobj\n');

  // Obj 5: Contents
  offsets.push(currentOffset);
  addString(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  addBytes(contentBytes);
  addString('endstream\nendobj\n');

  // Xref
  const xrefOffset = currentOffset;
  addString(`xref\n0 6\n0000000000 65535 f \n`);
  for (let i = 1; i <= 5; i++) {
    const offStr = String(offsets[i]).padStart(10, '0');
    addString(`${offStr} 00000 n \n`);
  }

  // Trailer
  addString(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return new Blob(parts as unknown as BlobPart[], { type: 'application/pdf' });
}

export async function downloadVoucherAsPng(
  challan: FeeChallan,
  schoolName: string,
  schoolLogoUrl: string,
  bankAccounts: SchoolBankAccount[]
) {
  const canvas = await renderVoucherCanvas(challan, schoolName, schoolLogoUrl, bankAccounts);
  if (!canvas) return;
  const dataUrl = canvas.toDataURL('image/png');
  const safeNo = challan.challanNo.replace(/[^A-Za-z0-9_-]/g, '_');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `Fee_Voucher_${safeNo}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadVoucherAsPdf(
  challan: FeeChallan,
  schoolName: string,
  schoolLogoUrl: string,
  bankAccounts: SchoolBankAccount[]
) {
  const canvas = await renderVoucherCanvas(challan, schoolName, schoolLogoUrl, bankAccounts);
  if (!canvas) return;
  const pdfBlob = canvasToPdfBlob(canvas);
  const blobUrl = URL.createObjectURL(pdfBlob);
  const safeNo = challan.challanNo.replace(/[^A-Za-z0-9_-]/g, '_');
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `Fee_Voucher_${safeNo}.pdf`;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(blobUrl);
  }, 1000);
}
