import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUTTERFLY_SPECS,
  LILY_SPECS,
  LEAF_SPECS,
  computeGrowthState,
  getStageFromProgress,
  clamp01,
} from './bouquetConfig';

test('bouquet has 11 distinct lilies and valid hex palettes', () => {
  assert.equal(LILY_SPECS.length, 11);
  const ids = new Set(LILY_SPECS.map((s) => s.id));
  assert.equal(ids.size, 11);

  const hexPattern = /^#[0-9a-fA-F]{6}$/;
  for (const spec of LILY_SPECS) {
    assert.match(spec.colors.throat, hexPattern);
    assert.match(spec.colors.body, hexPattern);
    assert.match(spec.colors.tip, hexPattern);
    assert.match(spec.colors.spot, hexPattern);
    assert.match(spec.colors.anther, hexPattern);
    assert.ok(spec.scale > 0.7 && spec.scale < 1.5);
    assert.ok(spec.bloomDelay + spec.bloomDuration <= 1.0);
  }
});

test('leaf specs reference valid stem indices', () => {
  assert.ok(LEAF_SPECS.length >= 12);
  for (const leaf of LEAF_SPECS) {
    assert.ok(leaf.stemIndex >= 0 && leaf.stemIndex < LILY_SPECS.length);
    assert.ok(leaf.tAlongStem > 0 && leaf.tAlongStem < 1);
  }
});

test('growth progression transitions cleanly from stems to buds to blooming to bloomed', () => {
  assert.equal(getStageFromProgress(0).stage, 'stems');
  assert.equal(getStageFromProgress(0.3).stage, 'buds');
  assert.equal(getStageFromProgress(0.65).stage, 'blooming');
  assert.equal(getStageFromProgress(1.0).stage, 'bloomed');

  const atStart = computeGrowthState(0);
  for (const f of atStart.flowers) {
    assert.equal(f.stemGrowth, 0);
    assert.equal(f.budScale, 0);
    assert.equal(f.bloomOpen, 0);
  }

  const atBuds = computeGrowthState(0.41);
  for (const f of atBuds.flowers) {
    assert.ok(f.stemGrowth > 0.95, 'stems should be grown at bud stage');
    assert.ok(f.budScale > 0.5, 'buds should be visible at bud stage');
    assert.equal(f.bloomOpen, 0, 'petals should still be closed in bud stage');
  }

  const atMidBloom = computeGrowthState(0.62);
  const heroFlower = atMidBloom.flowers[0];
  const crownFlower = atMidBloom.flowers[7];
  assert.ok(
    heroFlower.bloomOpen > crownFlower.bloomOpen,
    'hero flowers should open ahead of crown flowers',
  );

  const atEnd = computeGrowthState(1.0);
  for (const f of atEnd.flowers) {
    assert.equal(f.stemGrowth, 1);
    assert.equal(f.budScale, 1);
    assert.equal(f.bloomOpen, 1);
    assert.equal(f.stamenSpread, 1);
  }
});

test('clamp01 handles NaN and out-of-range values safely', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.8), 1);
  assert.equal(clamp01(Number.NaN), 0);
});

test('bouquet has 3 butterflies (red, pink, black) that appear by full bloom', () => {
  assert.equal(BUTTERFLY_SPECS.length, 3);
  const ids = BUTTERFLY_SPECS.map((b) => b.id);
  assert.deepEqual(ids, ['red-butterfly', 'pink-butterfly', 'black-butterfly']);

  const hexPattern = /^#[0-9a-fA-F]{6}$/;
  for (const b of BUTTERFLY_SPECS) {
    assert.match(b.colors.primary, hexPattern);
    assert.match(b.colors.secondary, hexPattern);
    assert.match(b.colors.rim, hexPattern);
    assert.match(b.colors.vein, hexPattern);
    assert.match(b.colors.body, hexPattern);
  }

  assert.deepEqual(computeGrowthState(0).butterflies, [0, 0, 0]);
  assert.deepEqual(computeGrowthState(1).butterflies, [1, 1, 1]);
});
