import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export async function generateBudget5000UsersPdfBytes(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page1 = pdf.addPage([595.28, 841.89]); // A4
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await pdf.embedFont(StandardFonts.Helvetica);

  const navy = rgb(0.04, 0.14, 0.39);
  const emerald = rgb(0.02, 0.48, 0.33);
  const amber = rgb(0.7, 0.42, 0.02);
  const dark = rgb(0.12, 0.16, 0.22);
  const muted = rgb(0.38, 0.44, 0.52);
  const lightBg = rgb(0.95, 0.97, 1);

  let y = 795;
  page1.drawRectangle({ x: 36, y: 742, width: 523, height: 64, color: navy });
  page1.drawText('SCHOOL MARKAZ / MARKIT — 5,000 USERS INFRASTRUCTURE BUDGET', {
    x: 50,
    y: 780,
    size: 13.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page1.drawText('Architecture & Unit Economics Blueprint · Rs. 9,000/mo Campus Plan (40% Backend / 60% Profit)', {
    x: 50,
    y: 758,
    size: 9.5,
    font: fontReg,
    color: rgb(0.82, 0.9, 1),
  });

  y = 716;
  const drawHeading = (text: string) => {
    page1.drawText(text, { x: 40, y, size: 12, font: fontBold, color: navy });
    page1.drawLine({ start: { x: 40, y: y - 4 }, end: { x: 555, y: y - 4 }, thickness: 1, color: rgb(0.8, 0.85, 0.92) });
    y -= 20;
  };
  const drawLine = (text: string, bold = false, color = dark, indent = 44) => {
    page1.drawText(text, { x: indent, y, size: 9.5, font: bold ? fontBold : fontReg, color });
    y -= 15;
  };

  drawHeading('1. Executive Unit Economics (Per 5,000-User Campus @ Rs. 9,000/month)');
  page1.drawRectangle({ x: 40, y: y - 54, width: 515, height: 66, color: lightBg, borderColor: navy, borderWidth: 0.7 });
  y -= 4;
  drawLine('• Campus Subscription Revenue (Monthly Rate):   Rs. 9,000 / month  (~Rs. 1.80 per student/month)', true, navy, 52);
  drawLine('• Yearly Subscription Option (Discount Voucher Eligible):   Rs. 36,000 / year', true, navy, 52);
  drawLine('• Backend Infrastructure Cap (40% Max Allocation):   Rs. 3,600 / month (~USD $12.80/mo @ 280 PKR)', true, amber, 52);
  drawLine('• Target Operating Net Profit Margin (60%):   Rs. 5,400 / month per 5,000-user school', true, emerald, 52);
  y -= 14;

  drawHeading('2. Database & Hosting Stack Comparison for 5,000 Active Users / Year');
  drawLine('Provider Stack                 | Est. Monthly Cost (PKR) | Fit Inside Rs. 3,600 Budget? | Best For', true, navy, 42);
  drawLine('--------------------------------------------------------------------------------------------------------', false, muted, 42);
  drawLine('A. Cloudflare Workers + D1+R2  | Rs. 1,400 – 2,200/mo    | YES (Leaves ~Rs. 1,400 buffer)| Highest speed, 0 egress fees', false, emerald, 42);
  drawLine('   ($5/mo Workers Paid + 5M D1 reads/day + 10GB R2)', false, muted, 52);
  drawLine('B. Supabase Pro + Pooling      | Rs. 2,800 – 3,500/mo    | YES (Tight for 1 campus;      | Full PostgreSQL SQL tables,', false, dark, 42);
  drawLine('   ($25/mo shared across 2-3 medium campuses = ~Rs. 2,400/school)', false, muted, 52);
  drawLine('   custom analytics, RLS', false, muted, 52);
  drawLine('C. Firebase Spark / Blaze      | Rs. 2,500 – 6,500/mo    | CONDITIONAL (Watch reads!     | Real-time web listeners when', false, amber, 42);
  drawLine('   (Requires strict read batching & 250KB file cap)', false, muted, 52);
  drawLine('   paired with Worker caching', false, muted, 52);
  drawLine('D. External VPS / Managed PG   | Rs. 1,800 – 3,400/mo    | YES (Hetzner/Contabo/Neon PG) | Dedicated school DB backups', false, dark, 42);
  y -= 10;

  drawHeading('3. Recommended Cost-Saving Architecture (Under 40% Budget)');
  drawLine('1. Keep Attendance & Daily Logs batched in single JSON-day documents/rows (1 read per class/day, not per student).');
  drawLine('2. Enforce the built-in 250 MB / school storage bar & compress uploaded homework photos cleanly under 180 KB.');
  drawLine('3. Serve Web, Desktop (.exe), and Android (.apk) shells statically from edge CDN so mobile polling adds zero origin cost.');
  drawLine('4. Multi-Cloud Shift: Use the Super Admin "Multi-Cloud DB Control" panel to move heavy campuses directly to their');
  drawLine('   own Supabase, Cloudflare D1, Firebase, or PostgreSQL account in 1 click without changing any code.');
  y -= 10;

  drawHeading('4. Multi-School Profitability Scale Projection (at Rs. 9,000/mo Tier)');
  drawLine('• 1 Campus  (5,000 users):   Revenue Rs. 9,000/mo   | Shared Cloud Rs. 2,200/mo  | Net Profit: Rs. 6,800/mo (75%)');
  drawLine('• 5 Campuses (25,000 users): Revenue Rs. 45,000/mo  | Cloud Pool  Rs. 9,800/mo   | Net Profit: Rs. 35,200/mo (78%)');
  drawLine('• 10 Campuses (50,000 users):Revenue Rs. 90,000/mo  | Cloud Pool  Rs. 18,500/mo  | Net Profit: Rs. 71,500/mo (79%)');
  y -= 10;

  drawHeading('5. SaaS Tier Reference Summary');
  drawLine('• < 2,000 Users (Starter):    Rs. 6,000/mo  | Rs. 25,000/yr  (Voucher eligible on Yearly)');
  drawLine('• 2,000 – 4,999 (Growth):     Rs. 7,500/mo  | Rs. 30,000/yr  (Voucher eligible on Yearly)');
  drawLine('• ~5,000 Users (Standard):    Rs. 9,000/mo  | Rs. 36,000/yr  (Voucher eligible on Yearly)');
  drawLine('• 5,501 – 10,000 (Large):     Rs. 15,000/mo | Rs. 45,000/yr  (Voucher eligible on Yearly)');
  drawLine('• > 10,000 Users (Enterprise):Rs. 30,000/mo | Rs. 60,000/yr + Rs. 5,000 per extra 5k');

  page1.drawText('Generated by School Markaz Super Admin Architecture Suite', {
    x: 40,
    y: 34,
    size: 8.5,
    font: fontReg,
    color: muted,
  });

  return pdf.save();
}
