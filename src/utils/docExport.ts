import type { HxAIDocumentExport, HxAITablePayload } from '../types/markit';
import { triggerXlsxDownload } from './xlsxExport';

function sanitizeFileBase(raw?: string): string {
  const clean = (raw || 'HxAI-MarkIt-Document')
    .replace(/\.(pdf|docx?|xlsx|png)$/i, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 64);
  return clean || 'HxAI-MarkIt-Document';
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1800);
}

export function buildDocumentFromTableOrText(params: {
  title: string;
  subtitle?: string;
  text?: string;
  table?: HxAITablePayload;
  fileName?: string;
  generatedBy?: string;
}): HxAIDocumentExport {
  const sections: HxAIDocumentExport['sections'] = [];
  if (params.text && params.text.trim()) {
    sections.push({
      heading: 'Summary',
      body: params.text.trim(),
    });
  }
  return {
    title: params.table?.title || params.title || 'MarkIt HxAI Report',
    subtitle: params.subtitle || params.table?.subtitle,
    documentType: params.table ? 'Institutional Data Report' : 'HxAI Document',
    sections,
    table: params.table,
    fileName: params.fileName || params.table?.fileName,
    generatedBy: params.generatedBy,
    generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };
}

// ==================== EXCEL (.XLSX) ====================

export function triggerDocumentExcelExport(doc: HxAIDocumentExport): void {
  const base = sanitizeFileBase(doc.fileName || doc.title);
  if (doc.table && doc.table.columns.length > 0) {
    triggerXlsxDownload({
      fileName: `${base}.xlsx`,
      sheetName: doc.table.sheetName || doc.title.slice(0, 31) || 'HxAI Report',
      title: doc.title,
      subtitle: doc.subtitle || doc.generatedAt || '',
      headers: doc.table.columns,
      rows: doc.table.rows,
    });
    return;
  }

  const rows: Array<Array<string | number>> = [];
  for (const sec of doc.sections || []) {
    if (sec.body) {
      rows.push([sec.heading, sec.body]);
    }
    for (const b of sec.bullets || []) {
      rows.push([sec.heading, b]);
    }
  }
  if (rows.length === 0) {
    rows.push(['Document', doc.title]);
  }
  triggerXlsxDownload({
    fileName: `${base}.xlsx`,
    sheetName: 'HxAI Document',
    title: doc.title,
    subtitle: doc.subtitle || doc.generatedAt || '',
    headers: ['Section', 'Content'],
    rows,
  });
}

// ==================== WORD (.DOC) ====================

export function triggerDocExport(doc: HxAIDocumentExport): void {
  const base = sanitizeFileBase(doc.fileName || doc.title);
  const sectionsHtml = (doc.sections || [])
    .map(
      (sec) => `
      <div style="margin-top:16px;">
        <h2 style="font-size:14pt;color:#0a2463;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin-bottom:6px;">
          ${escapeHtml(sec.heading)}
        </h2>
        ${
          sec.body
            ? `<p style="font-size:10.5pt;line-height:1.5;color:#1e293b;white-space:pre-wrap;">${escapeHtml(sec.body)}</p>`
            : ''
        }
        ${
          sec.bullets && sec.bullets.length > 0
            ? `<ul style="margin:6px 0 0 18px;font-size:10.5pt;color:#1e293b;">
                ${sec.bullets.map((b) => `<li style="margin-bottom:4px;">${escapeHtml(b)}</li>`).join('')}
              </ul>`
            : ''
        }
      </div>`
    )
    .join('');

  const tableHtml =
    doc.table && doc.table.columns.length > 0
      ? `<div style="margin-top:18px;">
          <h2 style="font-size:13pt;color:#0a2463;margin-bottom:8px;">${escapeHtml(doc.table.title)}</h2>
          <table style="width:100%;border-collapse:collapse;font-size:9.5pt;">
            <thead>
              <tr style="background:#0a2463;color:#ffffff;">
                ${doc.table.columns
                  .map(
                    (c) =>
                      `<th style="border:1px solid #94a3b8;padding:6px 8px;text-align:left;">${escapeHtml(c)}</th>`
                  )
                  .join('')}
              </tr>
            </thead>
            <tbody>
              ${doc.table.rows
                .map(
                  (row, idx) => `
                  <tr style="background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                    ${row
                      .map(
                        (cell) =>
                          `<td style="border:1px solid #cbd5e1;padding:6px 8px;color:#0f172a;">${escapeHtml(cell)}</td>`
                      )
                      .join('')}
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>`
      : '';

  const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(doc.title)}</title>
</head>
<body style="font-family:Calibri,Arial,sans-serif;margin:28px;color:#0f172a;">
  <div style="background:#0a2463;color:#ffffff;padding:16px 20px;border-radius:8px;">
    <div style="font-size:9pt;color:#fbbf24;font-weight:bold;letter-spacing:1px;text-transform:uppercase;">
      MarkIt School &amp; College Management System · HxAI
    </div>
    <h1 style="font-size:18pt;margin:4px 0 2px 0;">${escapeHtml(doc.title)}</h1>
    ${doc.subtitle ? `<div style="font-size:10.5pt;color:#e2e8f0;">${escapeHtml(doc.subtitle)}</div>` : ''}
    ${
      doc.generatedBy || doc.generatedAt
        ? `<div style="font-size:8.5pt;color:#cbd5e1;margin-top:6px;">${escapeHtml(
            [doc.generatedBy ? `Prepared for: ${doc.generatedBy}` : '', doc.generatedAt ? `Date: ${doc.generatedAt}` : '']
              .filter(Boolean)
              .join('  |  ')
          )}</div>`
        : ''
    }
  </div>
  ${sectionsHtml}
  ${tableHtml}
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  downloadBlob(blob, `${base}.doc`);
}

// ==================== PDF 1.4 PURE CLIENT GENERATOR ====================

function toPdfAscii(input: unknown): string {
  return String(input ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function pdfEsc(str: string): string {
  return toPdfAscii(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapTextLines(text: string, maxChars: number): string[] {
  const out: string[] = [];
  const paragraphs = toPdfAscii(text).split(/\r?\n/);
  for (const para of paragraphs) {
    const clean = para.trim();
    if (!clean) {
      out.push('');
      continue;
    }
    const words = clean.split(/\s+/);
    let line = '';
    for (const w of words) {
      if (!line) {
        line = w;
      } else if (line.length + 1 + w.length <= maxChars) {
        line += ` ${w}`;
      } else {
        out.push(line);
        line = w;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

export function buildSimplePdfBytes(doc: HxAIDocumentExport): Uint8Array {
  const pageW = 595; // A4 width pt
  const pageH = 842; // A4 height pt
  const margin = 42;
  const contentW = pageW - margin * 2;
  const pageStreams: string[] = [];
  let cmds: string[] = [];
  let y = pageH - 42;

  const startNewPage = (withBanner: boolean) => {
    if (cmds.length > 0) pageStreams.push(cmds.join('\n'));
    cmds = [];
    if (withBanner) {
      cmds.push('0.04 0.14 0.39 rg');
      cmds.push(`${margin} ${pageH - 96} ${contentW} 62 re f`);
      cmds.push('0.98 0.75 0.14 rg');
      cmds.push(`BT /F2 8.5 Tf ${margin + 14} ${pageH - 50} Td (${pdfEsc('MARKIT SCHOOL MANAGEMENT SYSTEM  |  HXAI DOCUMENT')}) Tj ET`);
      cmds.push('1 1 1 rg');
      const titleShort = toPdfAscii(doc.title).slice(0, 62);
      cmds.push(`BT /F2 14 Tf ${margin + 14} ${pageH - 70} Td (${pdfEsc(titleShort)}) Tj ET`);
      if (doc.subtitle) {
        const subShort = toPdfAscii(doc.subtitle).slice(0, 82);
        cmds.push('0.85 0.9 0.98 rg');
        cmds.push(`BT /F1 9 Tf ${margin + 14} ${pageH - 85} Td (${pdfEsc(subShort)}) Tj ET`);
      }
      y = pageH - 116;
    } else {
      cmds.push('0.4 0.45 0.55 rg');
      cmds.push(`BT /F1 8 Tf ${margin} ${pageH - 34} Td (${pdfEsc(toPdfAscii(doc.title).slice(0, 75))}) Tj ET`);
      y = pageH - 56;
    }
  };

  const ensureSpace = (neededPt: number) => {
    if (y - neededPt < 46) {
      startNewPage(false);
    }
  };

  startNewPage(true);

  const metaLine = [doc.generatedBy ? `Prepared for: ${doc.generatedBy}` : '', doc.generatedAt ? `Generated: ${doc.generatedAt}` : '']
    .filter(Boolean)
    .join('   |   ');
  if (metaLine) {
    cmds.push('0.35 0.4 0.5 rg');
    cmds.push(`BT /F1 8.5 Tf ${margin} ${y} Td (${pdfEsc(metaLine)}) Tj ET`);
    y -= 18;
  }

  for (const sec of doc.sections || []) {
    ensureSpace(34);
    cmds.push('0.04 0.14 0.39 rg');
    cmds.push(`BT /F2 11.5 Tf ${margin} ${y} Td (${pdfEsc(sec.heading)}) Tj ET`);
    y -= 4;
    cmds.push('0.82 0.85 0.9 rg');
    cmds.push(`${margin} ${y} ${contentW} 0.7 re f`);
    y -= 14;

    if (sec.body) {
      const lines = wrapTextLines(sec.body, 88);
      for (const ln of lines) {
        ensureSpace(15);
        cmds.push('0.12 0.16 0.23 rg');
        if (ln) {
          cmds.push(`BT /F1 9.5 Tf ${margin} ${y} Td (${pdfEsc(ln)}) Tj ET`);
        }
        y -= 13.5;
      }
      y -= 4;
    }

    for (const b of sec.bullets || []) {
      const lines = wrapTextLines(`- ${b}`, 84);
      for (const ln of lines) {
        ensureSpace(14);
        cmds.push('0.12 0.16 0.23 rg');
        cmds.push(`BT /F1 9.5 Tf ${margin + 8} ${y} Td (${pdfEsc(ln)}) Tj ET`);
        y -= 13.5;
      }
    }
    y -= 8;
  }

  if (doc.table && doc.table.columns.length > 0) {
    const cols = doc.table.columns;
    const rows = doc.table.rows;
    const colCount = cols.length;
    const colW = contentW / colCount;
    const maxCharsPerCell = Math.max(8, Math.floor((colW - 8) / 4.8));

    ensureSpace(46);
    cmds.push('0.04 0.14 0.39 rg');
    cmds.push(`BT /F2 11.5 Tf ${margin} ${y} Td (${pdfEsc(doc.table.title || 'Data Table')}) Tj ET`);
    y -= 16;

    const drawHeaderRow = () => {
      cmds.push('0.04 0.14 0.39 rg');
      cmds.push(`${margin} ${y - 14} ${contentW} 18 re f`);
      cmds.push('1 1 1 rg');
      cols.forEach((col, ci) => {
        const text = toPdfAscii(col).slice(0, maxCharsPerCell);
        cmds.push(`BT /F2 8 Tf ${margin + ci * colW + 4} ${y - 8} Td (${pdfEsc(text)}) Tj ET`);
      });
      y -= 20;
    };

    drawHeaderRow();

    rows.slice(0, 300).forEach((row, rIdx) => {
      if (y - 18 < 46) {
        startNewPage(false);
        drawHeaderRow();
      }
      if (rIdx % 2 === 1) {
        cmds.push('0.96 0.97 0.99 rg');
        cmds.push(`${margin} ${y - 12} ${contentW} 16 re f`);
      }
      cmds.push('0.12 0.16 0.23 rg');
      cols.forEach((_, ci) => {
        const val = toPdfAscii(row[ci] ?? '').slice(0, maxCharsPerCell);
        cmds.push(`BT /F1 8 Tf ${margin + ci * colW + 4} ${y - 7} Td (${pdfEsc(val)}) Tj ET`);
      });
      cmds.push('0.88 0.9 0.94 rg');
      cmds.push(`${margin} ${y - 12} ${contentW} 0.4 re f`);
      y -= 16;
    });
  }

  if (cmds.length > 0) pageStreams.push(cmds.join('\n'));

  // Build PDF object tree
  // 1: Catalog, 2: Pages, 3: Font F1 (Helvetica), 4: Font F2 (Helvetica-Bold), then pairs (Page obj, Content obj)
  const objects: string[] = [];
  const pageCount = pageStreams.length;
  const pageObjIds: number[] = [];
  for (let i = 0; i < pageCount; i++) {
    pageObjIds.push(5 + i * 2);
  }

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`
  );
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');

  for (let i = 0; i < pageCount; i++) {
    const pageId = 5 + i * 2;
    const contentId = pageId + 1;
    const streamStr = pageStreams[i];
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}\nendstream\nendobj\n`
    );
  }

  let pdfStr = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdfStr.length);
    pdfStr += obj;
  }
  const xrefPos = pdfStr.length;
  pdfStr += `xref\n0 ${objects.length + 1}\n`;
  pdfStr += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdfStr += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdfStr += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const encoder = new TextEncoder();
  return encoder.encode(pdfStr);
}

export function triggerPdfExport(doc: HxAIDocumentExport): void {
  const base = sanitizeFileBase(doc.fileName || doc.title);
  const bytes = buildSimplePdfBytes(doc);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  downloadBlob(blob, `${base}.pdf`);
}

// ==================== PNG CANVAS EXPORTER ====================

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const out: string[] = [];
  for (const para of String(text || '').split(/\r?\n/)) {
    const clean = para.trim();
    if (!clean) {
      out.push('');
      continue;
    }
    const words = clean.split(/\s+/);
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
      } else {
        if (line) out.push(line);
        line = w;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

export function triggerPngExport(doc: HxAIDocumentExport): void {
  const base = sanitizeFileBase(doc.fileName || doc.title);
  const width = 1120;
  const pad = 44;
  const innerW = width - pad * 2;

  const probeCanvas = document.createElement('canvas');
  const pCtx = probeCanvas.getContext('2d');
  if (!pCtx) return;

  // Measure height pass
  let totalH = 170;
  pCtx.font = '15px system-ui, -apple-system, sans-serif';
  for (const sec of doc.sections || []) {
    totalH += 42;
    if (sec.body) {
      const lines = wrapCanvasText(pCtx, sec.body, innerW - 12);
      totalH += lines.length * 22 + 10;
    }
    for (const b of sec.bullets || []) {
      const lines = wrapCanvasText(pCtx, `• ${b}`, innerW - 24);
      totalH += lines.length * 21 + 4;
    }
    totalH += 12;
  }

  const maxPngRows = 45;
  const tableRows = doc.table ? doc.table.rows.slice(0, maxPngRows) : [];
  if (doc.table && doc.table.columns.length > 0) {
    totalH += 78 + tableRows.length * 34 + 30;
  }
  totalH = Math.max(420, Math.min(4800, totalH + 56));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, totalH);

  // Header Banner
  ctx.fillStyle = '#0a2463';
  ctx.fillRect(0, 0, width, 128);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
  ctx.fillText('MARKIT SCHOOL & COLLEGE MANAGEMENT SYSTEM  ·  HXAI REPORT', pad, 36);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(doc.title || 'HxAI Report').slice(0, 64), pad, 72);

  if (doc.subtitle || doc.generatedAt) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      [doc.subtitle, doc.generatedAt ? `Generated: ${doc.generatedAt}` : ''].filter(Boolean).join('  ·  ').slice(0, 95),
      pad,
      102
    );
  }

  let cy = 166;

  for (const sec of doc.sections || []) {
    ctx.fillStyle = '#0a2463';
    ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
    ctx.fillText(sec.heading, pad, cy);
    cy += 8;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(pad, cy, innerW, 1.5);
    cy += 24;

    ctx.fillStyle = '#1e293b';
    ctx.font = '15px system-ui, -apple-system, sans-serif';
    if (sec.body) {
      for (const ln of wrapCanvasText(ctx, sec.body, innerW - 12)) {
        ctx.fillText(ln, pad, cy);
        cy += 22;
      }
      cy += 6;
    }

    for (const b of sec.bullets || []) {
      for (const ln of wrapCanvasText(ctx, `• ${b}`, innerW - 24)) {
        ctx.fillText(ln, pad + 10, cy);
        cy += 21;
      }
    }
    cy += 14;
  }

  if (doc.table && doc.table.columns.length > 0) {
    const cols = doc.table.columns;
    const colW = innerW / cols.length;
    ctx.fillStyle = '#0a2463';
    ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
    ctx.fillText(doc.table.title || 'Table Data', pad, cy);
    cy += 16;

    // Table Header
    ctx.fillStyle = '#0a2463';
    ctx.fillRect(pad, cy, innerW, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    cols.forEach((c, ci) => {
      ctx.fillText(String(c).slice(0, 22), pad + ci * colW + 10, cy + 22);
    });
    cy += 34;

    ctx.font = '13px system-ui, -apple-system, sans-serif';
    tableRows.forEach((row, rIdx) => {
      ctx.fillStyle = rIdx % 2 === 0 ? '#ffffff' : '#f8fafc';
      ctx.fillRect(pad, cy, innerW, 34);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(pad, cy + 33, innerW, 1);
      ctx.fillStyle = '#0f172a';
      cols.forEach((_, ci) => {
        ctx.fillText(String(row[ci] ?? '').slice(0, 22), pad + ci * colW + 10, cy + 21);
      });
      cy += 34;
    });
  }

  canvas.toBlob((blob) => {
    if (blob) {
      downloadBlob(blob, `${base}.png`);
    }
  }, 'image/png');
}
