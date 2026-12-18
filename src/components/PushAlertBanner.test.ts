import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateBannerSwipeDismiss} from './PushAlertBanner';

test('evaluateBannerSwipeDismiss detects left, right, and upward swipes accurately', () => {
  // Small accidental movement does not dismiss
  assert.equal(evaluateBannerSwipeDismiss(12, 8, 0.05, 0.02), null);
  assert.equal(evaluateBannerSwipeDismiss(0, 45, 0, 0.2), null);

  // Horizontal swipe left or right dismisses
  assert.equal(evaluateBannerSwipeDismiss(-80, 4, -0.3, 0), 'left');
  assert.equal(evaluateBannerSwipeDismiss(90, -5, 0.3, 0), 'right');

  // Fast horizontal flick dismisses even with shorter drag distance
  assert.equal(evaluateBannerSwipeDismiss(-28, 2, -0.6, 0), 'left');
  assert.equal(evaluateBannerSwipeDismiss(30, 0, 0.55, 0), 'right');

  // Upward swipe dismisses
  assert.equal(evaluateBannerSwipeDismiss(6, -42, 0.05, -0.2), 'up');
  assert.equal(evaluateBannerSwipeDismiss(0, -20, 0, -0.5), 'up');
});
