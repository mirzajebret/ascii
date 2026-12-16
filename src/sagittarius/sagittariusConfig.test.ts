import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAGITTARIUS_EDGES,
  SAGITTARIUS_STARS,
  computeSagittariusGrowthState,
  getSagittariusStageFromProgress,
} from './sagittariusConfig';

test('sagittarius has valid stars, unique ids, and valid edges', () => {
  assert.equal(SAGITTARIUS_STARS.length, 21);
  const starIds = new Set(SAGITTARIUS_STARS.map((s) => s.id));
  assert.equal(starIds.size, 21);

  const hexPattern = /^#[0-9a-fA-F]{6}$/;
  for (const star of SAGITTARIUS_STARS) {
    assert.match(star.color, hexPattern);
    assert.match(star.glowColor, hexPattern);
    assert.ok(star.magnitude > 0 && star.magnitude <= 1);
    assert.ok(star.igniteAt >= 0 && star.igniteAt < 0.85);
  }

  assert.equal(SAGITTARIUS_EDGES.length, 24);
  for (const edge of SAGITTARIUS_EDGES) {
    assert.ok(starIds.has(edge.from), `missing star ${edge.from}`);
    assert.ok(starIds.has(edge.to), `missing star ${edge.to}`);
    assert.ok(edge.traceStart + edge.traceDuration <= 1.0);
  }
});

test('sagittarius growth transitions cleanly from awakening to full constellation', () => {
  assert.equal(getSagittariusStageFromProgress(0).stage, 'stems');
  assert.equal(getSagittariusStageFromProgress(0.35).stage, 'buds');
  assert.equal(getSagittariusStageFromProgress(0.7).stage, 'blooming');
  assert.equal(getSagittariusStageFromProgress(1).stage, 'bloomed');

  const atStart = computeSagittariusGrowthState(0);
  assert.equal(atStart.nebulaIntensity, 0);
  for (const e of atStart.edges) assert.equal(e, 0);

  const atEnd = computeSagittariusGrowthState(1);
  assert.equal(atEnd.nebulaIntensity, 1);
  for (const s of atEnd.stars) assert.equal(s.scale, 1);
  for (const e of atEnd.edges) assert.equal(e, 1);
});
