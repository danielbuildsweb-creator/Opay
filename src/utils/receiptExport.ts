import {TransactionRecord} from '../types/opay';
import {formatNaira, formatReceiptDateTime, maskPhoneDisplay} from './format';

export type ReceiptTheme = 'light' | 'dark';

export interface ReceiptExportOptions {
  theme?: ReceiptTheme;
}

interface ReceiptPalette {
  outerBg: string;
  cardBg: string;
  shadowColor: string;
  watermark: string;
  brandText: string;
  notchColor: string;
  headerSubtitle: string;
  amountSuccess: string;
  amountFail: string;
  primaryText: string;
  mutedText: string;
  divider: string;
}

const LIGHT_PALETTE: ReceiptPalette = {
  outerBg: '#F4F5F7',
  cardBg: '#FFFFFF',
  shadowColor: 'rgba(15, 23, 42, 0.08)',
  watermark: 'rgba(27, 20, 100, 0.045)',
  brandText: '#1B1464',
  notchColor: '#1B1464',
  headerSubtitle: '#52525B',
  amountSuccess: '#00B875',
  amountFail: '#F43F5E',
  primaryText: '#111827',
  mutedText: '#71717A',
  divider: '#E4E4E7',
};

const DARK_PALETTE: ReceiptPalette = {
  outerBg: '#0F1216',
  cardBg: '#171B21',
  shadowColor: 'rgba(0, 0, 0, 0.45)',
  watermark: 'rgba(224, 231, 255, 0.05)',
  brandText: '#E0E7FF',
  notchColor: '#E0E7FF',
  headerSubtitle: '#CBD5E1',
  amountSuccess: '#00B875',
  amountFail: '#FB7185',
  primaryText: '#F3F4F6',
  mutedText: '#9CA3AF',
  divider: '#272D38',
};

export function resolveReceiptTheme(explicitTheme?: ReceiptTheme): ReceiptTheme {
  if (explicitTheme === 'light' || explicitTheme === 'dark') {
    return explicitTheme;
  }
  if (
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('dark')
  ) {
    return 'dark';
  }
  return 'light';
}

function measureWidth(ctx: CanvasRenderingContext2D, text: string, approxCharWidth = 12): number {
  if (typeof ctx.measureText === 'function') {
    return ctx.measureText(text).width;
  }
  return text.length * approxCharWidth;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  approxCharWidth = 12
): string[] {
  const clean = text.trim();
  if (!clean) return [''];
  if (measureWidth(ctx, clean, approxCharWidth) <= maxWidth) {
    return [clean];
  }

  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measureWidth(ctx, candidate, approxCharWidth) <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = '';
      }
      if (measureWidth(ctx, word, approxCharWidth) <= maxWidth) {
        current = word;
      } else {
        // Hard-break unbreakable long tokens (e.g. hyphenated names or IDs)
        let chunk = '';
        for (const ch of word) {
          const nextChunk = chunk + ch;
          if (measureWidth(ctx, nextChunk, approxCharWidth) <= maxWidth || !chunk) {
            chunk = nextChunk;
          } else {
            lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      }
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : [clean];
}

function drawCanvasOPayMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  notchColor: string
) {
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 40;
  ctx.scale(scale, scale);

  // Ring circle
  ctx.beginPath();
  ctx.arc(20, 20, 13, 0, Math.PI * 2);
  ctx.strokeStyle = '#00B875';
  ctx.lineWidth = 6.5;
  ctx.stroke();

  // Notch rect
  ctx.fillStyle = notchColor;
  ctx.beginPath();
  ctx.roundRect(3, 17.2, 9.5, 5.6, 1.5);
  ctx.fill();

  ctx.restore();
}

interface ComputedRow {
  label: string;
  primaryLines: string[];
  secondaryLines: string[];
  primaryColor?: string;
  primaryFont?: string;
}

export function renderReceiptToCanvas(
  canvas: HTMLCanvasElement,
  tx: TransactionRecord,
  options?: ReceiptExportOptions
): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // Always use clean white receipt card palette matching the second image for exports
  const palette = LIGHT_PALETTE;

  const width = 900;
  const cardX = 48;
  const cardY = 48;
  const cardW = width - cardX * 2;
  const padX = 44;
  const leftX = cardX + padX;
  const rightX = cardX + cardW - padX;
  const innerW = cardW - padX * 2;
  const valueMaxW = 450;

  // Measure and wrap rows first to calculate exact ticket height
  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  const recipientNameLines = wrapTextLines(ctx, tx.recipientName, valueMaxW, 12.5);
  ctx.font = '500 21px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  const recipientSubLines = wrapTextLines(
    ctx,
    `${tx.recipientBank} | ${tx.recipientAccount}`,
    valueMaxW,
    11.5
  );

  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  const senderNameLines = wrapTextLines(ctx, tx.senderName, valueMaxW, 12.5);
  ctx.font = '500 21px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  const senderSubLines = wrapTextLines(
    ctx,
    `${tx.senderBank} | ${maskPhoneDisplay(tx.senderAccount)}`,
    valueMaxW,
    11.5
  );

  const computedRows: ComputedRow[] = [
    {
      label: 'Recipient Details',
      primaryLines: recipientNameLines,
      secondaryLines: recipientSubLines,
    },
    {
      label: 'Sender Details',
      primaryLines: senderNameLines,
      secondaryLines: senderSubLines,
    },
  ];

  if (tx.token) {
    ctx.font = '700 22px "JetBrains Mono", monospace';
    computedRows.push({
      label: 'Meter Token',
      primaryLines: wrapTextLines(ctx, tx.token, valueMaxW, 13),
      secondaryLines: [],
      primaryColor: '#00B875',
      primaryFont: '700 22px "JetBrains Mono", monospace',
    });
  }

  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  computedRows.push({
    label: 'Transaction No.',
    primaryLines: wrapTextLines(ctx, tx.reference, valueMaxW, 12.5),
    secondaryLines: [],
  });
  computedRows.push({
    label: 'Session ID',
    primaryLines: wrapTextLines(ctx, tx.sessionId, valueMaxW, 12.5),
    secondaryLines: [],
  });

  const footerText =
    'Enjoy a better life with OPay. Get free transfers, withdrawals, bill payments, instant loans, and good annual interest On your savings. OPay is licensed by the Central Bank of Nigeria and insured by the NDIC.';
  ctx.font = '400 20px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  const footerLines = wrapTextLines(ctx, footerText, innerW, 10.5);

  const headerBottomY = cardY + 278;
  let rowsY = headerBottomY + 46;
  for (const row of computedRows) {
    const primaryH = row.primaryLines.length * 30;
    const secondaryH = row.secondaryLines.length > 0 ? 6 + row.secondaryLines.length * 28 : 0;
    rowsY += primaryH + secondaryH + 26;
  }

  const secondDividerY = rowsY + 6;
  const footerStartY = secondDividerY + 46;
  const footerEndY = footerStartY + (footerLines.length - 1) * 30;
  const cardH = footerEndY + 58 - cardY;
  const height = cardY + cardH + 48;

  canvas.width = width;
  canvas.height = height;

  // Outer backdrop matching current light/dark mode
  ctx.fillStyle = palette.outerBg;
  ctx.fillRect(0, 0, width, height);

  // Ticket surface with soft elevation
  ctx.save();
  if ('shadowColor' in ctx) {
    ctx.shadowColor = palette.shadowColor;
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
  }
  ctx.fillStyle = palette.cardBg;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.restore();

  // Diagonal OPay watermarks clipped inside ticket
  ctx.save();
  if (typeof ctx.rect === 'function' && typeof ctx.clip === 'function') {
    ctx.beginPath();
    ctx.rect(cardX, cardY, cardW, cardH);
    ctx.clip();
  }
  ctx.fillStyle = palette.watermark;
  ctx.font = '800 38px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
  ctx.rotate(-0.22);
  for (let wy = -cardH; wy < cardH; wy += 165) {
    for (let wx = -cardW; wx < cardW; wx += 230) {
      ctx.fillText('OPay', wx, wy);
    }
  }
  ctx.restore();

  // Top Brand Row
  drawCanvasOPayMark(ctx, leftX, cardY + 38, 38, palette.notchColor);

  ctx.textAlign = 'left';
  ctx.fillStyle = palette.brandText;
  ctx.font = '800 32px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  ctx.fillText('Pay', leftX + 44, cardY + 68);

  ctx.fillStyle = palette.headerSubtitle;
  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Transaction Receipt', rightX, cardY + 65);

  // Amount & Status
  ctx.textAlign = 'center';
  ctx.fillStyle =
    tx.status === 'Successful' ? palette.amountSuccess : palette.amountFail;
  ctx.font = '800 54px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  ctx.fillText(formatNaira(tx.amount), width / 2, cardY + 154);

  ctx.fillStyle = palette.primaryText;
  ctx.font = '700 27px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  ctx.fillText(tx.status, width / 2, cardY + 200);

  ctx.fillStyle = palette.mutedText;
  ctx.font = '500 21px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  ctx.fillText(formatReceiptDateTime(tx.createdAt), width / 2, cardY + 238);

  // First Dashed Divider
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(leftX, headerBottomY);
  ctx.lineTo(rightX, headerBottomY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Receipt Key-Value Rows
  let y = headerBottomY + 46;
  for (const row of computedRows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = palette.mutedText;
    ctx.font = '500 21px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
    ctx.fillText(row.label, leftX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = row.primaryColor ?? palette.primaryText;
    ctx.font = row.primaryFont ?? '600 22px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
    row.primaryLines.forEach((line, idx) => {
      ctx.fillText(line, rightX, y + idx * 30);
    });

    let blockOffset = row.primaryLines.length * 30;
    if (row.secondaryLines.length > 0) {
      blockOffset += 6;
      ctx.fillStyle = palette.mutedText;
      ctx.font = '500 21px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
      row.secondaryLines.forEach((line, idx) => {
        ctx.fillText(line, rightX, y + blockOffset + idx * 28);
      });
      blockOffset += row.secondaryLines.length * 28;
    }

    y += blockOffset + 26;
  }

  // Second Dashed Divider
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(leftX, secondDividerY);
  ctx.lineTo(rightX, secondDividerY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Regulatory Footer
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.mutedText;
  ctx.font = '400 20px -apple-system, BlinkMacSystemFont, "Noto Sans", sans-serif';
  footerLines.forEach((line, idx) => {
    ctx.fillText(line, leftX, footerStartY + idx * 30);
  });

  // Scalloped ticket cutouts along top & bottom edges
  ctx.fillStyle = palette.outerBg;
  const scallopRadius = 10;
  const scallopStep = 34;
  for (let sx = cardX + 18; sx <= cardX + cardW - 18; sx += scallopStep) {
    ctx.beginPath();
    ctx.arc(sx, cardY, scallopRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sx, cardY + cardH, scallopRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  return true;
}

export function downloadReceiptAsPng(
  tx: TransactionRecord,
  options?: ReceiptExportOptions
): void {
  const canvas = document.createElement('canvas');
  if (!renderReceiptToCanvas(canvas, tx, options)) return;

  const link = document.createElement('a');
  link.download = `OPay-Receipt-${tx.reference.slice(-8)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function buildSingleImagePdfBlob(
  jpegBytes: Uint8Array,
  imgWidth: number,
  imgHeight: number
): Blob {
  const encoder = new TextEncoder();
  const pageWidth = 432;
  const pageHeight = Math.max(100, Math.round((pageWidth * imgHeight) / imgWidth));
  const contentStream = `q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = encoder.encode(contentStream);

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let totalLength = 0;

  const pushBytes = (arr: Uint8Array) => {
    chunks.push(arr);
    totalLength += arr.length;
  };
  const pushText = (str: string) => {
    pushBytes(encoder.encode(str));
  };

  pushText('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // 1: Catalog
  offsets.push(totalLength);
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  offsets.push(totalLength);
  pushText('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page
  offsets.push(totalLength);
  pushText(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4: Image XObject (JPEG)
  offsets.push(totalLength);
  pushText(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushText('\nendstream\nendobj\n');

  // 5: Page Content Stream
  offsets.push(totalLength);
  pushText(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  pushBytes(contentBytes);
  pushText('endstream\nendobj\n');

  const xrefOffset = totalLength;
  pushText(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushText(`${offsets[i].toString().padStart(10, '0')} 00000 n \n`);
  }

  pushText(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const merged = new Uint8Array(totalLength);
  let pos = 0;
  for (const chunk of chunks) {
    merged.set(chunk, pos);
    pos += chunk.length;
  }
  return new Blob([merged], {type: 'application/pdf'});
}

export function downloadReceiptAsPdf(
  tx: TransactionRecord,
  options?: ReceiptExportOptions
): boolean {
  const canvas = document.createElement('canvas');
  if (!renderReceiptToCanvas(canvas, tx, options)) return false;

  const dataUrl = canvas.toDataURL('image/jpeg', 0.96);
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return false;
  const jpegBytes = base64ToUint8Array(dataUrl.slice(commaIdx + 1));

  const pdfBlob = buildSingleImagePdfBlob(jpegBytes, canvas.width, canvas.height);
  const url = URL.createObjectURL(pdfBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `OPay-Receipt-${tx.reference.slice(-8)}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function downloadTransactionsCsv(records: TransactionRecord[]): void {
  const header = [
    'Date',
    'Title',
    'Category',
    'Direction',
    'Amount (NGN)',
    'Fee + VAT (NGN)',
    'Status',
    'Recipient',
    'Bank',
    'Account',
    'Reference',
    'Type',
  ];
  const rows = records.map((t) => [
    t.createdAt,
    `"${t.title.replace(/"/g, '""')}"`,
    t.category,
    t.direction,
    t.amount.toFixed(2),
    (t.fee + t.vat).toFixed(2),
    t.status,
    `"${t.recipientName.replace(/"/g, '""')}"`,
    `"${t.recipientBank.replace(/"/g, '""')}"`,
    t.recipientAccount,
    t.reference,
    'Online',
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `opay-statement-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
