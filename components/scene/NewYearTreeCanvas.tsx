'use client';

import { MutableRefObject, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LightTheme, PhotoOrnament, SnowIntensity, StarStyle } from '@/lib/ornamentValidation';
import {
  computeResponsiveOverviewCamera,
  getSceneQualityConfig,
  PerformancePreference,
  resolveQualityTier,
  shouldStepDownFrameTime,
  stepDownQualityTier,
} from '@/lib/performanceProfile';
import { slotToWorldPosition } from '@/lib/treePlacement';
import { createPhotoOrnamentMesh, OrnamentMeshEntry } from './ornamentBuilder';
import { createProceduralSceneTextures } from './proceduralTextures';
import { buildNewYearTreeScene, BuiltTreeScene } from './treeBuilder';

export type CameraPreset = 'overview' | 'closeup' | 'star' | 'gifts';

interface NewYearTreeCanvasProps {
  ornaments: PhotoOrnament[];
  lightTheme: LightTheme;
  snowIntensity: SnowIntensity;
  starStyle: StarStyle;
  autoRotate: boolean;
  cameraPreset: CameraPreset;
  cameraPresetNonce: number;
  focusedOrnamentId: string | null;
  selectedOrnamentId: string | null;
  performancePreference: PerformancePreference;
  snapshotCaptureRef?: MutableRefObject<(() => string | null) | null>;
  onSelectOrnament: (ornamentId: string) => void;
  onWebGLUnavailable?: () => void;
}

function getCameraPresetVectors(
  preset: CameraPreset,
  aspect: number,
): { pos: THREE.Vector3; target: THREE.Vector3; fov: number } {
  const responsive = computeResponsiveOverviewCamera(aspect);
  if (preset === 'overview') {
    return {
      pos: new THREE.Vector3(...responsive.pos),
      target: new THREE.Vector3(...responsive.target),
      fov: responsive.fov,
    };
  }
  if (preset === 'closeup') {
    const zPull = aspect < 0.72 ? 6.6 : 5.4;
    return {
      pos: new THREE.Vector3(0, 3.0, zPull),
      target: new THREE.Vector3(0, 2.85, 0),
      fov: responsive.fov,
    };
  }
  if (preset === 'star') {
    return {
      pos: new THREE.Vector3(0.3, 5.45, aspect < 0.72 ? 4.8 : 4.0),
      target: new THREE.Vector3(0, 5.35, 0),
      fov: responsive.fov,
    };
  }
  return {
    pos: new THREE.Vector3(2.6, 1.75, aspect < 0.72 ? 5.9 : 4.9),
    target: new THREE.Vector3(0, 0.78, 0),
    fov: responsive.fov,
  };
}

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererName = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Mesa OffScreen|Basic Render/i.test(rendererName);
  } catch {
    return false;
  }
}

function syncOrnamentMeshes(
  ornamentGroup: THREE.Group,
  currentEntries: OrnamentMeshEntry[],
  ornaments: PhotoOrnament[],
  selectedOrnamentId: string | null,
): OrnamentMeshEntry[] {
  currentEntries.forEach((entry) => {
    ornamentGroup.remove(entry.group);
    entry.dispose();
  });
  return ornaments.map((orn, idx) => {
    const entry = createPhotoOrnamentMesh(
      orn,
      idx,
      orn.id === selectedOrnamentId,
      ornaments.length,
    );
    ornamentGroup.add(entry.group);
    return entry;
  });
}

export default function NewYearTreeCanvas({
  ornaments,
  lightTheme,
  snowIntensity,
  starStyle,
  autoRotate,
  cameraPreset,
  cameraPresetNonce,
  focusedOrnamentId,
  selectedOrnamentId,
  performancePreference,
  snapshotCaptureRef,
  onSelectOrnament,
  onWebGLUnavailable,
}: NewYearTreeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const onSelectRef = useRef(onSelectOrnament);
  const onUnavailableRef = useRef(onWebGLUnavailable);
  const snapshotRefProp = useRef(snapshotCaptureRef);
  useEffect(() => {
    snapshotRefProp.current = snapshotCaptureRef;
  }, [snapshotCaptureRef]);
  const propsRef = useRef({
    lightTheme,
    snowIntensity,
    starStyle,
    autoRotate,
    ornaments,
    selectedOrnamentId,
    cameraPreset,
  });

  useEffect(() => {
    onSelectRef.current = onSelectOrnament;
    onUnavailableRef.current = onWebGLUnavailable;
    propsRef.current = {
      lightTheme,
      snowIntensity,
      starStyle,
      autoRotate,
      ornaments,
      selectedOrnamentId,
      cameraPreset,
    };
  }, [
    onSelectOrnament,
    onWebGLUnavailable,
    lightTheme,
    snowIntensity,
    starStyle,
    autoRotate,
    ornaments,
    selectedOrnamentId,
    cameraPreset,
  ]);

  const sceneApiRef = useRef<{
    treeScene: BuiltTreeScene;
    ornamentGroup: THREE.Group;
    ornamentEntries: OrnamentMeshEntry[];
    hitMeshes: THREE.Mesh[];
    lastSyncedOrnaments: PhotoOrnament[];
    lastSyncedSelectedId: string | null;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    setCameraGoal: (pos: THREE.Vector3, target: THREE.Vector3) => void;
    getAspect: () => number;
    isSoftwareGl: boolean;
  } | null>(null);

  // 1. Adaptive 60 FPS Three.js lifecycle
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    const initialAspect = width / height;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: performancePreference !== 'light',
        powerPreference: performancePreference === 'light' ? 'low-power' : 'high-performance',
        alpha: false,
      });
    } catch {
      onUnavailableRef.current?.();
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL(renderer);
    const navWithMem = navigator as Navigator & { deviceMemory?: number };
    let activeTier = resolveQualityTier(
      {
        isSoftwareGl,
        hardwareConcurrency: navigator.hardwareConcurrency,
        deviceMemoryGb: navWithMem.deviceMemory,
        viewportWidth: width,
        devicePixelRatio: window.devicePixelRatio || 1,
        prefersReducedMotion,
      },
      performancePreference,
    );
    let quality = getSceneQualityConfig(activeTier, isSoftwareGl, prefersReducedMotion);

    let activePixelRatio = Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio);
    let viewportHeight = height;
    renderer.setPixelRatio(activePixelRatio);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    // Bake static directional shadow map ONCE instead of re-rendering every frame!
    renderer.shadowMap.enabled = quality.enableShadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = quality.enableShadows;

    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('aria-label', 'Etkileşimli 3D yılbaşı ağacı sahnesi');

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x131110);
    scene.fog = new THREE.FogExp2(0x171513, 0.028);

    // Subtle specular IBL environment (used only by metallic/glass StandardMaterials)
    let envTarget: THREE.WebGLRenderTarget | null = null;
    if (quality.enableEnvironmentIbl) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.46;
      pmrem.dispose();
    }

    const initCam = getCameraPresetVectors(propsRef.current.cameraPreset, initialAspect);
    const camera = new THREE.PerspectiveCamera(initCam.fov, initialAspect, 0.1, 100);
    camera.position.copy(initCam.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(initCam.target);
    controls.enablePan = false;
    controls.enableDamping = quality.enableDamping;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.6;
    controls.maxDistance = 17;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotateSpeed = 0.52;
    controls.autoRotate = quality.allowAutoRotate && propsRef.current.autoRotate;
    controls.update();

    // Streamlined high-FPS lighting rig (Hemisphere + 1 shadow key + 1 rim + 1 warm hearth PointLight)
    scene.add(new THREE.HemisphereLight(0xd9d2c7, 0x261e18, 0.92));

    const moonKey = new THREE.DirectionalLight(0xeae4da, 1.38);
    moonKey.position.set(-7.5, 11.5, 6.5);
    if (quality.enableShadows) {
      moonKey.castShadow = true;
      moonKey.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
      moonKey.shadow.camera.near = 2;
      moonKey.shadow.camera.far = 28;
      moonKey.shadow.camera.left = -6.5;
      moonKey.shadow.camera.right = 6.5;
      moonKey.shadow.camera.top = 7.5;
      moonKey.shadow.camera.bottom = -2;
      moonKey.shadow.bias = -0.0005;
    }
    scene.add(moonKey);

    const warmFill = new THREE.PointLight(0xffbe70, 2.55, 15, 1.35);
    warmFill.position.set(2.9, 2.1, 3.8);
    scene.add(warmFill);

    const coolRim = new THREE.DirectionalLight(0xb8c2cc, 0.5);
    coolRim.position.set(6, 5.5, -8);
    scene.add(coolRim);

    const textures = createProceduralSceneTextures();
    const treeScene = buildNewYearTreeScene(textures, quality);
    scene.add(treeScene.root);

    const ornamentGroup = new THREE.Group();
    scene.add(ornamentGroup);

    // 100% GPU Vertex-Shader Snowfall (0 CPU loop, 0 per-frame GPU buffer uploads!)
    const maxFlakes = quality.maxSnowflakes;
    const flakePos = new Float32Array(maxFlakes * 3);
    const flakeVel = new Float32Array(maxFlakes * 3);
    const flakeSeed = new Float32Array(maxFlakes);
    for (let i = 0; i < maxFlakes; i++) {
      flakePos[i * 3] = (Math.random() - 0.5) * 24;
      flakePos[i * 3 + 1] = Math.random() * 11.5;
      flakePos[i * 3 + 2] = (Math.random() - 0.5) * 24;
      flakeVel[i * 3] = (Math.random() - 0.5) * 0.25;
      flakeVel[i * 3 + 1] = 0.52 + Math.random() * 0.72;
      flakeVel[i * 3 + 2] = (Math.random() - 0.5) * 0.22;
      flakeSeed[i] = Math.random() * Math.PI * 2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
    snowGeo.setAttribute('aVel', new THREE.BufferAttribute(flakeVel, 3));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(flakeSeed, 1));

    const snowMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSpeedMul: { value: 0.9 },
        uPointScale: { value: 600 },
        uMap: { value: textures.snowflake },
      },
      vertexShader: `
        attribute vec3 aVel;
        attribute float aSeed;
        uniform float uTime;
        uniform float uSpeedMul;
        uniform float uPointScale;
        varying float vAlpha;
        void main() {
          float t = uTime * uSpeedMul;
          float y = mod(position.y - aVel.y * t, 11.5);
          float x = mod(position.x + aVel.x * t + sin(uTime * 0.6 + aSeed) * 0.24 + 12.0, 24.0) - 12.0;
          float z = mod(position.z + aVel.z * t + cos(uTime * 0.45 + aSeed) * 0.16 + 12.0, 24.0) - 12.0;
          vec4 mvPosition = modelViewMatrix * vec4(x, y + 0.05, z, 1.0);
          gl_PointSize = clamp((0.21 * uPointScale) / max(-mvPosition.z, 0.5), 1.5, 24.0);
          vAlpha = smoothstep(0.0, 0.75, y) * smoothstep(11.5, 10.3, y);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          if (tex.a < 0.02) discard;
          gl_FragColor = vec4(vec3(0.96, 0.94, 0.91), tex.a * 0.85 * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    const snowPoints = new THREE.Points(snowGeo, snowMaterial);
    snowPoints.frustumCulled = false;
    scene.add(snowPoints);

    // Camera transition state
    let goalPos: THREE.Vector3 | null = null;
    let goalTarget: THREE.Vector3 | null = null;

    const setCameraGoal = (pos: THREE.Vector3, target: THREE.Vector3) => {
      if (isSoftwareGl || prefersReducedMotion) {
        camera.position.copy(pos);
        controls.target.copy(target);
        controls.update();
        goalPos = null;
        goalTarget = null;
      } else {
        goalPos = pos.clone();
        goalTarget = target.clone();
      }
    };

    const handleControlStart = () => {
      goalPos = null;
      goalTarget = null;
    };
    controls.addEventListener('start', handleControlStart);

    // Layer-1 fast non-recursive raycasting + throttled hover checks
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let isPointerDragging = false;
    let hoveredId: string | null = null;
    let lastHoverCheckMs = 0;

    const api = {
      treeScene,
      ornamentGroup,
      ornamentEntries: [] as OrnamentMeshEntry[],
      hitMeshes: [] as THREE.Mesh[],
      lastSyncedOrnaments: propsRef.current.ornaments,
      lastSyncedSelectedId: propsRef.current.selectedOrnamentId,
      camera,
      controls,
      setCameraGoal,
      getAspect: () =>
        Math.max(container.clientWidth, 320) / Math.max(container.clientHeight, 320),
      isSoftwareGl,
    };
    sceneApiRef.current = api;

    const pickOrnamentId = (clientX: number, clientY: number): string | null => {
      if (api.hitMeshes.length === 0) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(api.hitMeshes, false);
      if (hits.length > 0) {
        const id = hits[0].object.userData?.ornamentId;
        if (typeof id === 'string') return id;
      }
      return null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      isPointerDragging = true;
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      isPointerDragging = false;
      const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moved > 8) return;
      const picked = pickOrnamentId(ev.clientX, ev.clientY);
      if (picked) {
        onSelectRef.current(picked);
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (isSoftwareGl || isPointerDragging) return;
      const now = performance.now();
      if (now - lastHoverCheckMs < 65) return;
      lastHoverCheckMs = now;
      const picked = pickOrnamentId(ev.clientX, ev.clientY);
      if (picked !== hoveredId) {
        hoveredId = picked;
        renderer.domElement.style.cursor = picked ? 'pointer' : 'grab';
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    let pointScale = (viewportHeight * activePixelRatio) / (2 * Math.tan((camera.fov * Math.PI) / 360));

    let lastAspectBucket = initialAspect < 0.72 ? 'mobile' : initialAspect < 1.15 ? 'tablet' : 'desktop';
    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      viewportHeight = h;
      const aspect = w / h;
      const responsive = computeResponsiveOverviewCamera(aspect);
      camera.aspect = aspect;
      camera.fov = responsive.fov;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      pointScale = (viewportHeight * activePixelRatio) / (2 * Math.tan((camera.fov * Math.PI) / 360));

      const bucket = aspect < 0.72 ? 'mobile' : aspect < 1.15 ? 'tablet' : 'desktop';
      if (bucket !== lastAspectBucket && propsRef.current.cameraPreset === 'overview') {
        lastAspectBucket = bucket;
        const presetVec = getCameraPresetVectors('overview', aspect);
        setCameraGoal(presetVec.pos, presetVec.target);
      }
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    // Apply initial theme, star, and StrictMode-safe ornaments
    treeScene.applyLightTheme(propsRef.current.lightTheme);
    treeScene.applyStarStyle(propsRef.current.starStyle);
    api.ornamentEntries = syncOrnamentMeshes(
      ornamentGroup,
      api.ornamentEntries,
      propsRef.current.ornaments,
      propsRef.current.selectedOrnamentId,
    );
    api.hitMeshes = api.ornamentEntries.map((e) => e.hitMesh);

    // Pre-compile all shaders once on GPU devices to eliminate first-frame stutter
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Paced render loop with visibility pause & 60 FPS dynamic watchdog
    let disposed = false;
    let rafId = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let lastTime = performance.now();
    const startTime = lastTime;
    let emaFrameMs = 16.6;
    let slowFrameStreak = 0;
    let snowScaleBudget = 1;

    const afterDraw = (next: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(next);
        return;
      }
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        timeoutId = setTimeout(next, 90);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.clientWaitSync(sync, 0, 0);
        if (status === gl.TIMEOUT_EXPIRED) {
          timeoutId = setTimeout(poll, 16);
        } else {
          gl.deleteSync(sync);
          timeoutId = setTimeout(next, 80);
        }
      };
      timeoutId = setTimeout(poll, 16);
    };

    const tick = () => {
      if (disposed) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        timeoutId = setTimeout(tick, 300);
        return;
      }

      const now = performance.now();
      const rawMs = now - lastTime;
      const dt = Math.min(rawMs / 1000, 0.08);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      // Responsive 60 FPS watchdog: if rolling avg drops below ~42 FPS, trim pixelRatio immediately
      if (!isSoftwareGl && performancePreference === 'auto' && activeTier !== 'low' && rawMs < 200) {
        emaFrameMs = emaFrameMs * 0.9 + rawMs * 0.1;
        if (shouldStepDownFrameTime(emaFrameMs)) {
          slowFrameStreak++;
          if (slowFrameStreak > 24) {
            activeTier = stepDownQualityTier(activeTier);
            quality = getSceneQualityConfig(activeTier, false, prefersReducedMotion);
            activePixelRatio = Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio);
            renderer.setPixelRatio(activePixelRatio);
            renderer.shadowMap.enabled = quality.enableShadows;
            pointScale =
              (viewportHeight * activePixelRatio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
            snowScaleBudget = activeTier === 'low' ? 0.55 : 0.8;
            slowFrameStreak = 0;
            emaFrameMs = 16.6;
          }
        } else {
          slowFrameStreak = Math.max(0, slowFrameStreak - 1);
        }
      }

      if (goalPos && goalTarget) {
        const alpha = 1 - Math.exp(-5.2 * dt);
        camera.position.lerp(goalPos, alpha);
        controls.target.lerp(goalTarget, alpha);
        if (
          camera.position.distanceTo(goalPos) < 0.03 &&
          controls.target.distanceTo(goalTarget) < 0.03
        ) {
          goalPos = null;
          goalTarget = null;
        }
      }

      controls.autoRotate = quality.allowAutoRotate && propsRef.current.autoRotate && !goalPos;
      controls.update();

      treeScene.updateAnimation(elapsed, pointScale);

      const entries = api.ornamentEntries;
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        entry.group.rotation.z =
          entry.baseRotationZ + Math.sin(elapsed * 1.15 + entry.swayPhase) * 0.022;
      }

      // GPU snow uniforms (zero CPU loop, zero buffer upload!)
      const snowMode = propsRef.current.snowIntensity;
      if (snowMode === 'off') {
        snowPoints.visible = false;
      } else {
        snowPoints.visible = true;
        const baseActive = snowMode === 'heavy' ? maxFlakes : Math.floor(maxFlakes * 0.6);
        const activeCount = Math.max(100, Math.floor(baseActive * snowScaleBudget));
        snowGeo.setDrawRange(0, activeCount);
        snowMaterial.uniforms.uTime.value = elapsed;
        snowMaterial.uniforms.uSpeedMul.value = prefersReducedMotion
          ? 0.35
          : snowMode === 'heavy'
            ? 1.38
            : 0.9;
        snowMaterial.uniforms.uPointScale.value = pointScale;
      }

      renderer.render(scene, camera);
      afterDraw(tick);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !disposed) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const captureSnapshot = (): string | null => {
      if (disposed) return null;
      try {
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    };
    if (snapshotRefProp.current) {
      snapshotRefProp.current.current = captureSnapshot;
    }

    tick();

    return () => {
      disposed = true;
      if (snapshotRefProp.current) {
        snapshotRefProp.current.current = null;
      }
      cancelAnimationFrame(rafId);
      if (timeoutId) clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      api.ornamentEntries.forEach((e) => e.dispose());
      snowGeo.dispose();
      snowMaterial.dispose();
      textures.dispose();
      if (envTarget) envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, [performancePreference]);

  // 2. Sync theme & star
  useEffect(() => {
    sceneApiRef.current?.treeScene.applyLightTheme(lightTheme);
  }, [lightTheme]);

  useEffect(() => {
    sceneApiRef.current?.treeScene.applyStarStyle(starStyle);
  }, [starStyle]);

  // 3. Sync framed ornaments
  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;
    if (
      api.lastSyncedOrnaments === ornaments &&
      api.lastSyncedSelectedId === selectedOrnamentId
    ) {
      return;
    }
    api.lastSyncedOrnaments = ornaments;
    api.lastSyncedSelectedId = selectedOrnamentId;
    api.ornamentEntries = syncOrnamentMeshes(
      api.ornamentGroup,
      api.ornamentEntries,
      ornaments,
      selectedOrnamentId,
    );
    api.hitMeshes = api.ornamentEntries.map((e) => e.hitMesh);
  }, [ornaments, selectedOrnamentId]);

  // 4. Camera presets
  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;
    const preset = getCameraPresetVectors(cameraPreset, api.getAspect());
    api.setCameraGoal(preset.pos, preset.target);
  }, [cameraPreset, cameraPresetNonce]);

  // 5. Focus specific ornament
  useEffect(() => {
    if (!focusedOrnamentId) return;
    const api = sceneApiRef.current;
    if (!api) return;
    const targetOrn = ornaments.find((o) => o.id === focusedOrnamentId);
    if (!targetOrn) return;

    const world = slotToWorldPosition({
      tier: targetOrn.tier,
      angle: targetOrn.angle,
      heightRatio: targetOrn.heightRatio,
    });
    const outDir = new THREE.Vector3(world.x, 0, world.z).normalize();
    const dist = api.getAspect() < 0.72 ? 3.8 : 3.15;
    const camPos = new THREE.Vector3(
      world.x + outDir.x * dist,
      Math.max(1.5, world.y + 0.25),
      world.z + outDir.z * dist,
    );
    api.setCameraGoal(camPos, new THREE.Vector3(world.x * 0.72, world.y, world.z * 0.72));
  }, [focusedOrnamentId, ornaments]);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full touch-none select-none overflow-hidden bg-[#131110]"
    >
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#131110]/94 p-6 text-center text-[#f3eee4]">
          <div className="max-w-sm border-y border-[#ebe4d6]/16 py-6">
            <h2 className="font-serif text-2xl font-normal text-[#f5f0e7]">
              3D Sahne Yeniden Başlatılıyor
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#a89f92]">
              Grafik bağlantısı geçici olarak kesildi. Dilerseniz üst menüden Albüm görünümüne geçebilirsiniz.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
