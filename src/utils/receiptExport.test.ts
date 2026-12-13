import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSingleImagePdfBlob, renderReceiptToCanvas} from './receiptExport';
import {TransactionRecord} from '../types/opay';

const sampleTx: TransactionRecord = {
  id: 'tx-1',
  reference: '261213478142715479150294',
  sessionId: '100004261213030354281419397525',
  category: 'Transfer',
  direction: 'out',
  title: 'Transfer to ADEOLA OGUNLEYE',
  amount: 50000,
  fee: 0,
  vat: 0,
  totalDebited: 50000,
  cashbackEarned: 0,
  status: 'Successful',
  createdAt: '2026-12-13T19:51:37.000Z',
  recipientName: 'ADEOLA FIKAYO OGUNLEYE',
  recipientAccount: '5339750342',
  recipientBank: 'MONIE POINT',
  senderName: 'CHINONSO BRIGHT OKAFOR',
  senderAccount: '08010000678',
  senderBank: 'OPay',
  paymentMethod: 'OWealth',
  remark: 'Personal',
};

function createFakeCanvas() {
  const drawnTexts: string[] = [];
  const fillColors: string[] = [];
  const fakeCtx = {
    _fillStyle: '',
    get fillStyle() {
      return this._fillStyle;
    },
    set fillStyle(val: string) {
      this._fillStyle = val;
      fillColors.push(val);
    },
    strokeStyle: '',
    font: '',
    lineWidth: 1,
    textAlign: 'left',
    fillRect() {},
    beginPath() {},
    roundRect() {},
    fill() {},
    arc() {},
    stroke() {},
    moveTo() {},
    lineTo() {},
    setLineDash() {},
    save() {},
    restore() {},
    rotate() {},
    translate() {},
    scale() {},
    fillText(text: string) {
      drawnTexts.push(text);
    },
  };

  const fakeCanvas = {
    width: 0,
    height: 0,
    getContext: () => fakeCtx,
  } as unknown as HTMLCanvasElement;

  return {fakeCanvas, drawnTexts, fillColors};
}

test('renderReceiptToCanvas renders light ticket layout by default and dark layout in dark mode', () => {
  const light = createFakeCanvas();
  assert.equal(renderReceiptToCanvas(light.fakeCanvas, sampleTx, {theme: 'light'}), true);
  assert.ok(light.drawnTexts.includes('OPay'));
  assert.ok(!light.drawnTexts.some((t) => /OPay\s*SIM/i.test(t)));
  assert.ok(light.drawnTexts.includes('Successful'));
  assert.ok(light.drawnTexts.includes('MONIE POINT | 5339750342'));
  assert.ok(light.fillColors.includes('#FFFFFF'));
  assert.ok(light.fillColors.includes('#F4F5F7'));

  const dark = createFakeCanvas();
  assert.equal(renderReceiptToCanvas(dark.fakeCanvas, sampleTx, {theme: 'dark'}), true);
  assert.ok(dark.fillColors.includes('#171B21'));
  assert.ok(dark.fillColors.includes('#0F1216'));
});

test('buildSingleImagePdfBlob generates valid single-page PDF with exact xref offsets', async () => {
  const dummyJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const blob = buildSingleImagePdfBlob(dummyJpeg, 900, 1180);
  assert.equal(blob.type, 'application/pdf');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const text = new TextDecoder('latin1').decode(bytes);
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('/Count 1'));
  assert.ok(text.includes('/Filter /DCTDecode'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));

  const startxrefMatch = text.match(/startxref\n(\d+)\n%%EOF/);
  assert.ok(startxrefMatch);
  const xrefPos = Number(startxrefMatch[1]);
  assert.equal(text.slice(xrefPos, xrefPos + 4), 'xref');
});
