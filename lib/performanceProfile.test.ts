import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeResponsiveOverviewCamera,
  getSceneQualityConfig,
  resolveQualityTier,
  shouldStepDownFrameTime,
  stepDownQualityTier,
} from './performanceProfile';

test('resolveQualityTier always returns low for software WebGL regardless of preference', () => {
  const tier = resolveQualityTier(
    {
      isSoftwareGl: true,
      hardwareConcurrency: 16,
      deviceMemoryGb: 32,
      viewportWidth: 1920,
      devicePixelRatio: 2,
      prefersReducedMotion: false,
    },
    'high',
  );
  assert.equal(tier, 'low');
});

test('resolveQualityTier selects low on constrained hardware and medium on mobile', () => {
  assert.equal(
    resolveQualityTier({
      isSoftwareGl: false,
      hardwareConcurrency: 2,
      deviceMemoryGb: 2,
      viewportWidth: 1440,
      devicePixelRatio: 1,
      prefersReducedMotion: false,
    }),
    'low',
  );

  assert.equal(
    resolveQualityTier({
      isSoftwareGl: false,
      hardwareConcurrency: 8,
      deviceMemoryGb: 8,
      viewportWidth: 390,
      devicePixelRatio: 3,
      prefersReducedMotion: false,
    }),
    'medium',
  );

  assert.equal(
    resolveQualityTier({
      isSoftwareGl: false,
      hardwareConcurrency: 8,
      deviceMemoryGb: 8,
      viewportWidth: 1440,
      devicePixelRatio: 2,
      prefersReducedMotion: false,
    }),
    'high',
  );
});

test('getSceneQualityConfig enforces safe 60 FPS budgets and disables autoRotate when reduced motion is preferred', () => {
  const lowCfg = getSceneQualityConfig('low', true, false);
  assert.equal(lowCfg.maxPixelRatio, 1);
  assert.equal(lowCfg.enableShadows, false);
  assert.equal(lowCfg.allowAutoRotate, false);

  const highReduced = getSceneQualityConfig('high', false, true);
  assert.equal(highReduced.allowAutoRotate, false);
  assert.ok(highReduced.maxPixelRatio <= 1.5);
  assert.ok(highReduced.maxSnowflakes > lowCfg.maxSnowflakes);
});

test('computeResponsiveOverviewCamera pulls back cleanly on portrait mobile viewports', () => {
  const mobile = computeResponsiveOverviewCamera(390 / 844);
  const desktop = computeResponsiveOverviewCamera(1440 / 900);
  assert.ok(mobile.pos[2] > desktop.pos[2]);
  assert.ok(mobile.fov > desktop.fov);
});

test('stepDownQualityTier and shouldStepDownFrameTime protect 60 FPS target', () => {
  assert.equal(stepDownQualityTier('high'), 'medium');
  assert.equal(stepDownQualityTier('medium'), 'low');
  assert.equal(stepDownQualityTier('low'), 'low');
  assert.equal(shouldStepDownFrameTime(16.6), false);
  assert.equal(shouldStepDownFrameTime(28), true);
});
