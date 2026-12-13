import test from 'node:test';
import assert from 'node:assert/strict';
import {renderReceiptToCanvas} from './receiptExport';
import {TransactionRecord} from '../types/opay';

const sampleTx: TransactionRecord = {
  id: 'tx-1',
  reference: '261213478142715479150294',
  sessionId: '100004261213030354281419397525',
  category: 'Transfer',
  direction: 'out',
  title: 'Transfer to ABUBAKAR SULEMAN',
  amount: 1000,
  fee: 0,
  vat: 0,
  totalDebited: 1000,
  cashbackEarned: 0,
  status: 'Successful',
  createdAt: '2026-12-13T16:19:53.000Z',
  recipientName: 'POS Transfer-ABUBAKAR SULEMAN',
  recipientAccount: '5339750342',
  recipientBank: 'MONIE POINT',
  senderName: 'DANIEL EBERECHUKWU UZOCHUKWU',
  senderAccount: '07010000627',
  senderBank: 'OPay',
  paymentMethod: 'OWealth',
  remark: 'Personal',
};

test('renderReceiptToCanvas uses OPay watermark and renders clean layout', () => {
  const drawnTexts: string[] = [];
  const fakeCtx = {
    fillStyle: '',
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

  const ok = renderReceiptToCanvas(fakeCanvas, sampleTx);
  assert.equal(ok, true);

  assert.ok(drawnTexts.includes('OPay'));
  assert.ok(!drawnTexts.some((t) => /OPay\s*SIM/i.test(t)));
  assert.ok(drawnTexts.includes('Successful'));
  assert.ok(drawnTexts.includes('MONIE POINT | 5339750342'));
});
