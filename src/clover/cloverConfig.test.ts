import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOVER_SPECS,
  SPROUT_SHOOTS,
  computeCloverGrowthState,
  getCloverStageFromProgress,
} from './cloverConfig';

test('clover scene has 2 distinct four-leaf clovers with valid palettes', () => {
  assert.equal(CLOVER_SPECS.length, 2);
  const ids = new Set(CLOVER_SPECS.map((c) => c.id));
  assert.equal(ids.size, 2);

  const hexPattern = /^#[0-9a-fA-F]{6}$/;
  for (const spec of CLOVER_SPECS) {
    assert.equal(spec.leaflets.length, 4);
    assert.match(spec.colors.base, hexPattern);
    assert.match(spec.colors.body, hexPattern);
    assert.match(spec.colors.tip, hexPattern);
    assert.match(spec.colors.chevron, hexPattern);
    assert.match(spec.colors.vein, hexPattern);
    assert.match(spec.colors.fuzz, hexPattern);
    assert.ok(spec.unfoldDelay + spec.unfoldDuration <= 1.0);
  }
  assert.ok(SPROUT_SHOOTS.length >= 2);
});

test('clover growth transitions cleanly from stems to folded buds to unfurling to full clover', () => {
  assert.equal(getCloverStageFromProgress(0).stage, 'stems');
  assert.equal(getCloverStageFromProgress(0.35).stage, 'buds');
  assert.equal(getCloverStageFromProgress(0.65).stage, 'blooming');
  assert.equal(getCloverStageFromProgress(1).stage, 'bloomed');

  const atStart = computeCloverGrowthState(0);
  for (const c of atStart.clovers) {
    assert.equal(c.stemGrowth, 0);
    assert.equal(c.budScale, 0);
    assert.deepEqual(c.leafletUnfold, [0, 0, 0, 0]);
  }

  const atBuds = computeCloverGrowthState(0.41);
  for (const c of atBuds.clovers) {
    assert.ok(c.stemGrowth > 0.9, 'stems should be grown before unfolding');
    assert.ok(c.budScale > 0.5, 'folded buds should be visible');
    assert.deepEqual(c.leafletUnfold, [0, 0, 0, 0]);
  }

  const atEnd = computeCloverGrowthState(1);
  for (const c of atEnd.clovers) {
    assert.equal(c.stemGrowth, 1);
    assert.equal(c.budScale, 1);
    assert.deepEqual(c.leafletUnfold, [1, 1, 1, 1]);
    assert.equal(c.fluffAmount, 1);
  }
});
