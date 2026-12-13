import {TransactionRecord} from '../types/opay';
import {formatNaira, formatReceiptDateTime, maskPhoneDisplay} from './format';

function drawCanvasOPayMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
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
  ctx.fillStyle = '#1B1464';
  ctx.beginPath();
  ctx.roundRect(3, 17.2, 9.5, 5.6, 1.5);
  ctx.fill();

  ctx.restore();
}

export function renderReceiptToCanvas(
  canvas: HTMLCanvasElement,
  tx: TransactionRecord
): boolean {
  canvas.width = 900;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // Background
  ctx.fillStyle = '#141516';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Ticket card
  const cardX = 64;
  const cardY = 64;
  const cardW = canvas.width - 128;
  const cardH = canvas.height - 128;
  ctx.fillStyle = '#222325';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 28);
  ctx.fill();

  // Diagonal watermarks
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  ctx.font = '700 42px sans-serif';
  ctx.rotate(-0.35);
  for (let y = 100; y < 1400; y += 210) {
    for (let x = -200; x < 1000; x += 260) {
      ctx.fillText('OPay', x, y);
    }
  }
  ctx.restore();

  // Header OPay logo and brand
  drawCanvasOPayMark(ctx, cardX + 44, cardY + 50, 44);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 36px sans-serif';
  ctx.fillText('Pay', cardX + 98, cardY + 84);

  ctx.fillStyle = '#E5E7EB';
  ctx.font = '600 26px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Transaction Receipt', cardX + cardW - 44, cardY + 82);

  // Amount & status
  ctx.textAlign = 'center';
  ctx.fillStyle = tx.status === 'Successful' ? '#00D67D' : '#F87171';
  ctx.font = '800 62px sans-serif';
  ctx.fillText(formatNaira(tx.amount), canvas.width / 2, cardY + 205);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 30px sans-serif';
  ctx.fillText(tx.status, canvas.width / 2, cardY + 255);

  ctx.fillStyle = '#9CA3AF';
  ctx.font = '500 22px sans-serif';
  ctx.fillText(formatReceiptDateTime(tx.createdAt), canvas.width / 2, cardY + 298);

  // Dashed divider
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(cardX + 44, cardY + 344);
  ctx.lineTo(cardX + cardW - 44, cardY + 344);
  ctx.stroke();
  ctx.setLineDash([]);

  // Rows
  const rows: [string, string][] = [
    ['Recipient Details', `${tx.recipientName}\n${tx.recipientBank} | ${tx.recipientAccount}`],
    ['Sender Details', `${tx.senderName}\n${tx.senderBank} | ${maskPhoneDisplay(tx.senderAccount)}`],
    ['Transaction No.', tx.reference],
    ['Session ID', tx.sessionId],
  ];
  if (tx.token) {
    rows.push(['Electricity Token', tx.token]);
  }

  let y = cardY + 402;
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9CA3AF';
    ctx.font = '500 22px sans-serif';
    ctx.fillText(label, cardX + 44, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#F9FAFB';
    ctx.font = '600 22px sans-serif';
    const lines = value.split('\n');
    lines.forEach((line, idx) => {
      ctx.fillText(line, cardX + cardW - 44, y + idx * 30);
    });
    y += lines.length > 1 ? 82 : 58;
  }

  // Footer
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(cardX + 44, cardY + cardH - 150);
  ctx.lineTo(cardX + cardW - 44, cardY + cardH - 150);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#9CA3AF';
  ctx.font = '400 18px sans-serif';
  ctx.fillText(
    'Enjoy a better life with OPay. Get free transfers, withdrawals, bill',
    cardX + 44,
    cardY + cardH - 110
  );
  ctx.fillText(
    'payments, instant loans, and good annual interest On your savings.',
    cardX + 44,
    cardY + cardH - 82
  );
  ctx.fillText(
    'OPay is licensed by the Central Bank of Nigeria and insured by the NDIC.',
    cardX + 44,
    cardY + cardH - 54
  );

  return true;
}

export function downloadReceiptAsPng(tx: TransactionRecord): void {
  const canvas = document.createElement('canvas');
  if (!renderReceiptToCanvas(canvas, tx)) return;

  const link = document.createElement('a');
  link.download = `OPay-Receipt-${tx.reference.slice(-8)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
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
