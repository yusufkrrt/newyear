export type QualityTier = 'low' | 'medium' | 'high';
export type PerformancePreference = 'auto' | 'high' | 'light';
export type AppViewMode = 'tree' | 'album';

export interface DeviceCapabilitySignals {
  isSoftwareGl: boolean;
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
  viewportWidth: number;
  devicePixelRatio: number;
  prefersReducedMotion: boolean;
}

export interface SceneQualityConfig {
  tier: QualityTier;
  maxPixelRatio: number;
  antialias: boolean;
  enableShadows: boolean;
  shadowMapSize: number;
  enableEnvironmentIbl: boolean;
  maxSnowflakes: number;
  backgroundTreeCount: number;
  starfieldCount: number;
  fairyLightHalos: boolean;
  radialSegments: number;
  enableDamping: boolean;
  allowAutoRotate: boolean;
}

export function resolveQualityTier(
  signals: DeviceCapabilitySignals,
  preference: PerformancePreference = 'auto',
): QualityTier {
  if (signals.isSoftwareGl) return 'low';
  if (preference === 'light') return 'low';
  if (preference === 'high') return 'high';

  const cores = signals.hardwareConcurrency ?? 4;
  const mem = signals.deviceMemoryGb ?? 4;
  const isSmallMobile = signals.viewportWidth < 640;

  if (signals.prefersReducedMotion || cores <= 2 || mem <= 2) {
    return 'low';
  }
  if (isSmallMobile || cores <= 4 || mem <= 4) {
    return 'medium';
  }
  return 'high';
}

export function getSceneQualityConfig(
  tier: QualityTier,
  isSoftwareGl: boolean,
  prefersReducedMotion = false,
): SceneQualityConfig {
  if (tier === 'low' || isSoftwareGl) {
    return {
      tier: 'low',
      maxPixelRatio: 1,
      antialias: false,
      enableShadows: false,
      shadowMapSize: 512,
      enableEnvironmentIbl: true,
      maxSnowflakes: 280,
      backgroundTreeCount: 16,
      starfieldCount: 140,
      fairyLightHalos: true,
      radialSegments: 16,
      enableDamping: !isSoftwareGl,
      allowAutoRotate: !isSoftwareGl && !prefersReducedMotion,
    };
  }

  if (tier === 'medium') {
    return {
      tier: 'medium',
      maxPixelRatio: 1.25,
      antialias: true,
      enableShadows: true,
      shadowMapSize: 512,
      enableEnvironmentIbl: true,
      maxSnowflakes: 460,
      backgroundTreeCount: 22,
      starfieldCount: 200,
      fairyLightHalos: true,
      radialSegments: 20,
      enableDamping: true,
      allowAutoRotate: !prefersReducedMotion,
    };
  }

  return {
    tier: 'high',
    maxPixelRatio: 1.5,
    antialias: true,
    enableShadows: true,
    shadowMapSize: 1024,
    enableEnvironmentIbl: true,
    maxSnowflakes: 720,
    backgroundTreeCount: 28,
    starfieldCount: 260,
    fairyLightHalos: true,
    radialSegments: 24,
    enableDamping: true,
    allowAutoRotate: !prefersReducedMotion,
  };
}

/**
 * Returns true when sustained frame time drops clearly below the 60 FPS target (< ~42 FPS).
 */
export function shouldStepDownFrameTime(frameMs: number): boolean {
  return Number.isFinite(frameMs) && frameMs > 24;
}

/**
 * Computes responsive camera position & vertical FOV so the entire 3D tree,
 * golden star topper, and grounded gift boxes stay framed on portrait phones,
 * tablets, and widescreen desktops alike.
 */
export function computeResponsiveOverviewCamera(aspect: number): {
  fov: number;
  pos: [number, number, number];
  target: [number, number, number];
} {
  const safeAspect = Number.isFinite(aspect) && aspect > 0.2 ? aspect : 1.5;

  if (safeAspect < 0.72) {
    // Portrait phone (e.g. 390x844 -> aspect ~0.46)
    return {
      fov: 48,
      pos: [0, 3.05, 13.8],
      target: [0, 2.52, 0],
    };
  }

  if (safeAspect < 1.15) {
    // Tablet / square viewport
    return {
      fov: 44,
      pos: [0, 3.1, 12.6],
      target: [0, 2.48, 0],
    };
  }

  // Widescreen desktop
  return {
    fov: 40,
    pos: [0, 3.12, 11.75],
    target: [0, 2.42, 0],
  };
}

export function stepDownQualityTier(tier: QualityTier): QualityTier {
  if (tier === 'high') return 'medium';
  return 'low';
}
