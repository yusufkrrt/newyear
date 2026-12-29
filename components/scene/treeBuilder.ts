'use client';

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LightTheme, StarStyle } from '@/lib/ornamentValidation';
import { SceneQualityConfig } from '@/lib/performanceProfile';
import { ProceduralSceneTextures } from './proceduralTextures';

export interface BuiltTreeScene {
  root: THREE.Group;
  starGroup: THREE.Group;
  starMaterial: THREE.MeshStandardMaterial;
  applyLightTheme: (theme: LightTheme) => void;
  applyStarStyle: (style: StarStyle) => void;
  updateAnimation: (elapsedSec: number, pointScale: number) => void;
}

const LIGHT_PALETTES: Record<LightTheme, number[]> = {
  'warm-gold': [0xffe3b3, 0xf2be74, 0xfff1d6, 0xdca252],
  'festive-multi': [0xb8383d, 0xd8a855, 0x3a7d56, 0xf0dec0, 0xc76d44],
  'aurora-frost': [0xe6ecf2, 0xc8d4df, 0xf4eee2, 0xb2c0cc],
};

function createStarShape(outerRadius: number, innerRadius: number, points = 5): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/**
 * Organically ruffled inner spruce core whorl.
 * Vertex colors act as tonal multipliers over `needleColor` (avoiding double-darkening)
 * with deep shaded inner boughs, lush emerald mid-needles, and soft natural frost along outer tips.
 */
function createRealisticSpruceTierGeometry(
  radius: number,
  height: number,
  radialSegments: number,
  seedOffset: number,
  tierBrightness: number,
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, radialSegments, 8, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const deepInner = new THREE.Color(0x4c5d52);
  const midSpruce = new THREE.Color(0x9fb8a2).multiplyScalar(tierBrightness);
  const tipLight = new THREE.Color(0xcde0cc).multiplyScalar(tierBrightness);
  const softSnowDust = new THREE.Color(0xdde2df);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    const t = Math.max(0, Math.min(1, (height * 0.5 - y) / height));

    if (dist > 0.04) {
      const angle = Math.atan2(z, x);
      const primaryLobe = Math.sin(angle * 10 + seedOffset) * 0.11;
      const secondaryLobe = Math.cos(angle * 17 - seedOffset * 1.4) * 0.06;
      const twigRuffle = Math.sin(angle * 25 + y * 6.5) * 0.028;
      const scale = 1 + (primaryLobe + secondaryLobe + twigRuffle) * Math.pow(t, 0.72);
      const droop = -Math.pow(t, 1.85) * 0.22 * (0.7 + 0.3 * Math.sin(angle * 10 + seedOffset));
      pos.setXYZ(i, x * scale, y + droop, z * scale);

      const ridge = Math.max(0, Math.sin(angle * 10 + seedOffset) * 0.5 + 0.5);
      tmpColor.copy(deepInner).lerp(midSpruce, 0.22 + t * 0.74);
      if (t > 0.45 && ridge > 0.45) {
        tmpColor.lerp(tipLight, (ridge - 0.45) * 0.62);
      }
      if (t > 0.52 && t < 0.92 && ridge > 0.66) {
        const dustAmount = Math.sin(((t - 0.52) / 0.4) * Math.PI) * (ridge - 0.66) * 1.15;
        tmpColor.lerp(softSnowDust, Math.min(0.46, dustAmount));
      }
    } else {
      tmpColor.copy(midSpruce);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Composite 3-twig fan geometry for instanced evergreen branch sprays.
 */
function createSpruceSprayGeometry(): THREE.BufferGeometry {
  const centerTwig = new THREE.ConeGeometry(0.19, 0.54, 5, 1, false);
  centerTwig.rotateX(Math.PI / 2);
  centerTwig.scale(1.12, 0.52, 1.0);
  centerTwig.translate(0, 0, 0.22);

  const leftTwig = new THREE.ConeGeometry(0.145, 0.42, 4, 1, false);
  leftTwig.rotateX(Math.PI / 2);
  leftTwig.scale(1.08, 0.48, 1.0);
  leftTwig.rotateY(0.5);
  leftTwig.translate(-0.14, -0.015, 0.19);

  const rightTwig = new THREE.ConeGeometry(0.145, 0.42, 4, 1, false);
  rightTwig.rotateX(Math.PI / 2);
  rightTwig.scale(1.08, 0.48, 1.0);
  rightTwig.rotateY(-0.5);
  rightTwig.translate(0.14, -0.015, 0.19);

  const merged = BufferGeometryUtils.mergeGeometries([centerTwig, leftTwig, rightTwig], false);
  centerTwig.dispose();
  leftTwig.dispose();
  rightTwig.dispose();
  if (!merged) {
    return new THREE.ConeGeometry(0.18, 0.52, 5);
  }
  merged.computeVertexNormals();
  return merged;
}

function buildPlanterAndTrunk(textures: ProceduralSceneTextures, enableShadows: boolean): THREE.Group {
  const group = new THREE.Group();

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.1, 4.1),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.016;
  group.add(shadowPlane);

  const planterPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.64, 0.0),
    new THREE.Vector2(0.74, 0.14),
    new THREE.Vector2(0.86, 0.68),
    new THREE.Vector2(0.94, 0.78),
    new THREE.Vector2(0.94, 0.89),
    new THREE.Vector2(0.8, 0.89),
    new THREE.Vector2(0.74, 0.72),
    new THREE.Vector2(0.0, 0.72),
  ];
  const planter = new THREE.Mesh(
    new THREE.LatheGeometry(planterPoints, 22),
    new THREE.MeshLambertMaterial({
      color: 0x522a1b,
      map: textures.barkColor,
    }),
  );
  planter.castShadow = enableShadows;
  planter.receiveShadow = enableShadows;
  group.add(planter);

  // Merge both brushed antique brass barrel hoops into 1 draw call
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a35d,
    roughness: 0.3,
    metalness: 0.86,
  });
  const hoopLower = new THREE.TorusGeometry(0.79, 0.025, 6, 24);
  hoopLower.rotateX(Math.PI / 2);
  hoopLower.translate(0, 0.28, 0);
  const hoopUpper = new THREE.TorusGeometry(0.87, 0.025, 6, 24);
  hoopUpper.rotateX(Math.PI / 2);
  hoopUpper.translate(0, 0.66, 0);
  const mergedHoops = BufferGeometryUtils.mergeGeometries([hoopLower, hoopUpper], false);
  hoopLower.dispose();
  hoopUpper.dispose();
  if (mergedHoops) {
    group.add(new THREE.Mesh(mergedHoops, brassMat));
  }

  const planterSnow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.79, 0.75, 0.14, 18),
    new THREE.MeshLambertMaterial({ color: 0xdcd8d0 }),
  );
  planterSnow.position.y = 0.78;
  group.add(planterSnow);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.28, 4.15, 10),
    new THREE.MeshLambertMaterial({
      color: 0x452a1c,
      map: textures.barkColor,
    }),
  );
  trunk.position.y = 2.65;
  trunk.castShadow = enableShadows;
  group.add(trunk);

  return group;
}

function buildPineCanopy(
  textures: ProceduralSceneTextures,
  quality: SceneQualityConfig,
): THREE.Group {
  const canopyGroup = new THREE.Group();

  // 9 overlapping scalloped whorls merged into 1 single static BufferGeometry (1 draw call instead of 9!)
  const tiers = [
    { y: 1.56, radius: 2.38, height: 1.56, brightness: 0.94, seed: 0.2 },
    { y: 2.08, radius: 2.12, height: 1.48, brightness: 0.98, seed: 0.9 },
    { y: 2.58, radius: 1.86, height: 1.4, brightness: 1.02, seed: 1.6 },
    { y: 3.06, radius: 1.58, height: 1.32, brightness: 1.06, seed: 2.4 },
    { y: 3.52, radius: 1.32, height: 1.24, brightness: 1.1, seed: 3.1 },
    { y: 3.96, radius: 1.06, height: 1.16, brightness: 1.14, seed: 3.9 },
    { y: 4.38, radius: 0.82, height: 1.08, brightness: 1.17, seed: 4.6 },
    { y: 4.78, radius: 0.58, height: 0.98, brightness: 1.2, seed: 5.4 },
    { y: 5.16, radius: 0.36, height: 0.86, brightness: 1.24, seed: 6.1 },
  ];

  // Fast velvety Lambert shader for matte pine needles (3-4x faster per-pixel than PBR + IBL + bump!)
  const sharedFoliageMat = new THREE.MeshLambertMaterial({
    map: textures.needleColor,
    vertexColors: true,
    bumpMap: textures.needleBump,
    bumpScale: 0.06,
  });

  const tierGeos: THREE.BufferGeometry[] = [];
  const sprayTransforms: {
    pos: [number, number, number];
    rotY: number;
    pitch: number;
    roll: number;
    scale: number;
    tintHex: number;
  }[] = [];
  const pineconeTransforms: { pos: [number, number, number]; rot: [number, number, number] }[] = [];

  const sprayTints = [0xa2bca6, 0xb9cfb8, 0x91ac97, 0xcadaca, 0xacc3ad, 0xd6ded7];

  tiers.forEach((tier, tIdx) => {
    const geo = createRealisticSpruceTierGeometry(
      tier.radius,
      tier.height,
      quality.radialSegments,
      tier.seed,
      tier.brightness,
    );
    geo.rotateY(tIdx * 0.49);
    geo.translate(0, tier.y, 0);
    tierGeos.push(geo);

    const outerCount = Math.max(8, Math.round(26 - tIdx * 2.2));
    for (let b = 0; b < outerCount; b++) {
      const jitterA = Math.sin(b * 3.7 + tIdx * 2.1) * 0.09;
      const a = (b / outerCount) * Math.PI * 2 + tIdx * 0.37 + jitterA;
      const dist = tier.radius * (0.56 + (b % 3) * 0.065);
      const yOffset = -tier.height * (0.24 + (b % 2) * 0.14);
      const baseScale = Math.max(0.42, 0.98 - tIdx * 0.075) * (0.88 + ((b * 17) % 10) * 0.026);
      const droopPitch = 0.3 + (b % 3) * 0.065;

      sprayTransforms.push({
        pos: [Math.sin(a) * dist, tier.y + yOffset, Math.cos(a) * dist],
        rotY: a,
        pitch: droopPitch,
        roll: ((b % 5) - 2) * 0.06,
        scale: baseScale,
        tintHex: sprayTints[(b + tIdx) % sprayTints.length],
      });

      if (tIdx <= 4 && b % 5 === 0) {
        const coneDist = tier.radius * 0.8;
        pineconeTransforms.push({
          pos: [Math.sin(a) * coneDist, tier.y - tier.height * 0.36, Math.cos(a) * coneDist],
          rot: [0.14, a, -0.1],
        });
      }
    }
  });

  const mergedCanopyGeo = BufferGeometryUtils.mergeGeometries(tierGeos, false);
  tierGeos.forEach((g) => g.dispose());
  if (mergedCanopyGeo) {
    const canopyMesh = new THREE.Mesh(mergedCanopyGeo, sharedFoliageMat);
    canopyMesh.castShadow = quality.enableShadows;
    canopyMesh.receiveShadow = quality.enableShadows;
    canopyGroup.add(canopyMesh);
  }

  // Single InstancedMesh for all composite 3-twig pine sprays (fast Lambert shader)
  const sprayGeo = createSpruceSprayGeometry();
  const sprayMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: textures.needleColor,
  });
  const sprayInst = new THREE.InstancedMesh(sprayGeo, sprayMat, sprayTransforms.length);
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();

  sprayTransforms.forEach((item, i) => {
    dummy.position.set(...item.pos);
    dummy.rotation.order = 'YXZ';
    dummy.rotation.set(item.pitch, item.rotY, item.roll);
    dummy.scale.set(item.scale, item.scale, item.scale * 1.05);
    dummy.updateMatrix();
    sprayInst.setMatrixAt(i, dummy.matrix);
    tmpCol.setHex(item.tintHex).multiplyScalar(1.2);
    sprayInst.setColorAt(i, tmpCol);
  });
  sprayInst.instanceMatrix.needsUpdate = true;
  if (sprayInst.instanceColor) sprayInst.instanceColor.needsUpdate = true;
  sprayInst.computeBoundingSphere();
  sprayInst.castShadow = quality.enableShadows;
  sprayInst.receiveShadow = quality.enableShadows;
  canopyGroup.add(sprayInst);

  // Single InstancedMesh for woody pinecones
  if (pineconeTransforms.length > 0) {
    const pineconeGeo = new THREE.DodecahedronGeometry(0.068, 0);
    pineconeGeo.scale(0.82, 1.38, 0.82);
    const pineconeMat = new THREE.MeshLambertMaterial({ color: 0x623b24 });
    const coneInst = new THREE.InstancedMesh(pineconeGeo, pineconeMat, pineconeTransforms.length);
    pineconeTransforms.forEach((item, i) => {
      dummy.position.set(...item.pos);
      dummy.rotation.set(...item.rot);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      coneInst.setMatrixAt(i, dummy.matrix);
    });
    coneInst.instanceMatrix.needsUpdate = true;
    coneInst.computeBoundingSphere();
    canopyGroup.add(coneInst);
  }

  return canopyGroup;
}

function buildInstancedGarlandAndBaubles(): THREE.Group {
  const decoGroup = new THREE.Group();
  const dummy = new THREE.Object3D();

  // 1. Antique champagne-gold beaded garland (1 InstancedMesh draw call)
  const beadCount = 165;
  const turns = 5.6;
  const beadGeo = new THREE.SphereGeometry(0.034, 7, 5);
  const beadMat = new THREE.MeshStandardMaterial({
    color: 0xd6b069,
    emissive: 0x33220a,
    emissiveIntensity: 0.16,
    roughness: 0.28,
    metalness: 0.88,
  });
  const beadInst = new THREE.InstancedMesh(beadGeo, beadMat, beadCount);

  for (let i = 0; i < beadCount; i++) {
    const t = i / (beadCount - 1);
    const y = 1.18 + t * 4.02;
    const baseR = 2.28 * (1 - t) + 0.3 * t;
    const sag = Math.sin(t * turns * Math.PI * 6) * 0.055;
    const angle = t * turns * Math.PI * 2;
    dummy.position.set(
      Math.sin(angle) * (baseR + 0.075),
      y + sag,
      Math.cos(angle) * (baseR + 0.075),
    );
    const s = 0.8 + (i % 2) * 0.26;
    dummy.scale.setScalar(s);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    beadInst.setMatrixAt(i, dummy.matrix);
  }
  beadInst.instanceMatrix.needsUpdate = true;
  beadInst.computeBoundingSphere();
  decoGroup.add(beadInst);

  // 2. 48 heirloom glass baubles (fast MeshStandardMaterial with IBL instead of heavy MeshPhysicalMaterial)
  const baubleCount = 48;
  const baubleColors = [0x8c232b, 0xcba158, 0xe7dfd1, 0x24513a, 0xa24a38, 0xd8bd87];
  const baubleGeo = new THREE.SphereGeometry(0.1, 12, 9);
  const baubleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.72,
  });
  const baubleInst = new THREE.InstancedMesh(baubleGeo, baubleMat, baubleCount);

  const capGeo = new THREE.CylinderGeometry(0.025, 0.029, 0.036, 6);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xe0ba68,
    metalness: 0.9,
    roughness: 0.22,
  });
  const capInst = new THREE.InstancedMesh(capGeo, capMat, baubleCount);

  const col = new THREE.Color();
  for (let i = 0; i < baubleCount; i++) {
    const u = (i + 0.5) / baubleCount;
    const h = 0.07 + (1 - Math.sqrt(1 - u * 0.92)) * 0.85;
    const y = 1.12 + h * 4.18;
    const r = 2.24 * (1 - h) + 0.29 * h + 0.04;
    const angle = i * 2.39996 + 1.15;
    const scale = 0.82 + (i % 4) * 0.11;

    const x = Math.sin(angle) * r;
    const z = Math.cos(angle) * r;

    dummy.position.set(x, y, z);
    dummy.scale.setScalar(scale);
    dummy.rotation.set(0, angle, 0);
    dummy.updateMatrix();
    baubleInst.setMatrixAt(i, dummy.matrix);
    col.setHex(baubleColors[i % baubleColors.length]);
    baubleInst.setColorAt(i, col);

    dummy.position.set(x, y + 0.1 * scale, z);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    capInst.setMatrixAt(i, dummy.matrix);
  }
  baubleInst.instanceMatrix.needsUpdate = true;
  if (baubleInst.instanceColor) baubleInst.instanceColor.needsUpdate = true;
  baubleInst.computeBoundingSphere();
  capInst.instanceMatrix.needsUpdate = true;
  capInst.computeBoundingSphere();

  decoGroup.add(baubleInst, capInst);
  return decoGroup;
}

/**
 * 100% GPU-animated fairy lights: zero per-frame JS loops and zero GPU buffer uploads.
 */
function buildInstancedFairyLights(textures: ProceduralSceneTextures) {
  const group = new THREE.Group();
  const count = 132;

  const bulbGeo = new THREE.SphereGeometry(0.03, 6, 5);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, count);

  const haloPositions = new Float32Array(count * 3);
  const haloColors = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const y = 1.06 + t * 4.35;
    const r = 2.32 * (1 - t) + 0.25 * t + 0.07;
    const angle = t * 9.8 * Math.PI * 2 + (i % 3) * 0.25;
    const x = Math.sin(angle) * r;
    const z = Math.cos(angle) * r;

    dummy.position.set(x, y, z);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);

    haloPositions[i * 3] = x;
    haloPositions[i * 3 + 1] = y;
    haloPositions[i * 3 + 2] = z;

    phases[i] = (i * 0.73) % (Math.PI * 2);
    speeds[i] = 1.7 + (i % 5) * 0.42;
  }
  bulbInst.instanceMatrix.needsUpdate = true;
  bulbInst.computeBoundingSphere();

  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPositions, 3));
  haloGeo.setAttribute('aColor', new THREE.BufferAttribute(haloColors, 3));
  haloGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  haloGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

  const haloMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPointScale: { value: 600 },
      uMap: { value: textures.glowSprite },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aPhase;
      attribute float aSpeed;
      uniform float uTime;
      uniform float uPointScale;
      varying vec3 vColor;
      void main() {
        float wave = 0.52 + 0.48 * sin(uTime * aSpeed + aPhase);
        vColor = aColor * (0.44 + wave * 0.56);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((0.28 * uPointScale) / max(-mvPosition.z, 0.5), 2.0, 44.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec3 vColor;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.02) discard;
        gl_FragColor = vec4(vColor, tex.a * 0.62);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const haloPoints = new THREE.Points(haloGeo, haloMat);

  group.add(bulbInst, haloPoints);

  const baseCol = new THREE.Color();

  const applyTheme = (theme: LightTheme) => {
    const palette = LIGHT_PALETTES[theme] ?? LIGHT_PALETTES['warm-gold'];
    const colorAttr = haloGeo.attributes.aColor as THREE.BufferAttribute;
    const arr = colorAttr.array as Float32Array;
    for (let i = 0; i < count; i++) {
      baseCol.setHex(palette[i % palette.length]);
      bulbInst.setColorAt(i, baseCol);
      arr[i * 3] = baseCol.r;
      arr[i * 3 + 1] = baseCol.g;
      arr[i * 3 + 2] = baseCol.b;
    }
    if (bulbInst.instanceColor) bulbInst.instanceColor.needsUpdate = true;
    colorAttr.needsUpdate = true;
  };

  const updateTwinkle = (elapsedSec: number, pointScale: number) => {
    haloMat.uniforms.uTime.value = elapsedSec;
    haloMat.uniforms.uPointScale.value = pointScale;
  };

  return { group, applyTheme, updateTwinkle };
}

function buildStarTopper(textures: ProceduralSceneTextures) {
  const starGroup = new THREE.Group();
  starGroup.position.set(0, 5.66, 0);

  const starShape = createStarShape(0.39, 0.16, 5);
  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.042,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  starGeo.center();

  const starMaterial = new THREE.MeshStandardMaterial({
    color: 0xe8c47a,
    emissive: 0xc99642,
    emissiveIntensity: 0.65,
    metalness: 0.88,
    roughness: 0.18,
  });
  starGroup.add(new THREE.Mesh(starGeo, starMaterial));

  const collar = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: 0xd1a858, metalness: 0.88, roughness: 0.24 }),
  );
  collar.position.y = -0.32;
  starGroup.add(collar);

  const haloMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: 0xeec980,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const starHalo = new THREE.Sprite(haloMat);
  starHalo.scale.set(1.65, 1.65, 1);
  starGroup.add(starHalo);

  return { starGroup, starMaterial, haloMat, starHalo };
}

function buildGiftBoxesAndLantern(
  textures: ProceduralSceneTextures,
  enableShadows: boolean,
): { group: THREE.Group; flameMesh: THREE.Mesh; lanternHalo: THREE.Sprite; groundGlowMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const gifts = [
    { x: -1.36, z: 0.94, w: 0.72, h: 0.56, d: 0.66, rot: 0.28, box: 0x77232a, ribbon: 0xcfad6d },
    { x: 1.32, z: 0.9, w: 0.66, h: 0.64, d: 0.62, rot: -0.34, box: 0x204231, ribbon: 0x932d35 },
    { x: -0.52, z: 1.5, w: 0.58, h: 0.44, d: 0.54, rot: 0.14, box: 0x293746, ribbon: 0xdfd3bc },
    { x: 0.58, z: 1.44, w: 0.52, h: 0.48, d: 0.5, rot: -0.22, box: 0xa98c61, ribbon: 0x752028 },
    { x: -1.48, z: -0.68, w: 0.68, h: 0.52, d: 0.6, rot: 0.62, box: 0x592a31, ribbon: 0xe2d9cc },
    { x: 1.42, z: -0.74, w: 0.64, h: 0.58, d: 0.64, rot: -0.55, box: 0x314736, ribbon: 0xcfad6d },
  ];

  // 1 InstancedMesh for all gift + lantern contact shadows (1 draw call instead of 7)
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.64,
  });
  const shadowInst = new THREE.InstancedMesh(shadowGeo, shadowMat, gifts.length + 1);
  const dummy = new THREE.Object3D();

  gifts.forEach((g, idx) => {
    const gift = new THREE.Group();
    gift.position.set(g.x, 0, g.z);
    gift.rotation.y = g.rot;

    const sSize = Math.max(g.w, g.d) * 1.75;
    dummy.position.set(g.x, 0.012, g.z);
    dummy.rotation.set(0, g.rot, 0);
    dummy.scale.set(sSize, 1, sSize);
    dummy.updateMatrix();
    shadowInst.setMatrixAt(idx, dummy.matrix);

    // Merge box + lid into 1 geometry (fast matte Lambert with kraft/linen bump)
    const boxPart = new THREE.BoxGeometry(g.w, g.h, g.d);
    boxPart.translate(0, g.h / 2, 0);
    const lidPart = new THREE.BoxGeometry(g.w + 0.042, 0.075, g.d + 0.042);
    lidPart.translate(0, g.h - 0.005, 0);
    const mergedBox = BufferGeometryUtils.mergeGeometries([boxPart, lidPart], false);
    boxPart.dispose();
    lidPart.dispose();

    const boxMat = new THREE.MeshLambertMaterial({
      color: g.box,
      bumpMap: textures.linenBump,
      bumpScale: 0.018,
    });
    if (mergedBox) {
      const boxMesh = new THREE.Mesh(mergedBox, boxMat);
      boxMesh.castShadow = enableShadows;
      boxMesh.receiveShadow = enableShadows;
      gift.add(boxMesh);
    }

    // Merge both ribbons + knot + 4 bow loops into 1 geometry (1 draw call instead of 7!)
    const ribbonParts: THREE.BufferGeometry[] = [];
    const rib1 = new THREE.BoxGeometry(0.082, g.h + 0.045, g.d + 0.056);
    rib1.translate(0, g.h / 2 + 0.01, 0);
    ribbonParts.push(rib1);

    const rib2 = new THREE.BoxGeometry(g.w + 0.056, g.h + 0.045, 0.082);
    rib2.translate(0, g.h / 2 + 0.01, 0);
    ribbonParts.push(rib2);

    const knot = new THREE.SphereGeometry(0.032, 6, 5);
    knot.translate(0, g.h + 0.052, 0);
    ribbonParts.push(knot);

    const bowAngles = [
      { x: -0.058, z: 0, ry: 0.25, rz: 0.55 },
      { x: 0.058, z: 0, ry: -0.25, rz: -0.55 },
      { x: 0, z: 0.05, ry: Math.PI / 2, rz: 0.5 },
      { x: 0, z: -0.05, ry: Math.PI / 2, rz: -0.5 },
    ];
    bowAngles.forEach((b) => {
      const loop = new THREE.TorusGeometry(0.068, 0.019, 5, 10);
      loop.rotateZ(b.rz);
      loop.rotateY(b.ry);
      loop.rotateX(0.28);
      loop.translate(b.x, g.h + 0.064, b.z);
      ribbonParts.push(loop);
    });

    const mergedRibbon = BufferGeometryUtils.mergeGeometries(ribbonParts, false);
    ribbonParts.forEach((p) => p.dispose());
    if (mergedRibbon) {
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: g.ribbon,
        roughness: 0.32,
        metalness: 0.44,
      });
      gift.add(new THREE.Mesh(mergedRibbon, ribbonMat));
    }

    group.add(gift);
  });

  // Composite Antique Brass Candle Lantern (merged brass housing = 1 draw call instead of 11!)
  const lantern = new THREE.Group();
  lantern.position.set(1.9, 0, 1.54);

  dummy.position.set(1.9, 0.013, 1.54);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1.05, 1, 1.05);
  dummy.updateMatrix();
  shadowInst.setMatrixAt(gifts.length, dummy.matrix);
  shadowInst.instanceMatrix.needsUpdate = true;
  shadowInst.computeBoundingSphere();
  group.add(shadowInst);

  const brassParts: THREE.BufferGeometry[] = [];
  const basePlinth = new THREE.CylinderGeometry(0.17, 0.21, 0.065, 6);
  basePlinth.translate(0, 0.032, 0);
  brassParts.push(basePlinth);

  const upperCollar = new THREE.CylinderGeometry(0.175, 0.17, 0.04, 6);
  upperCollar.translate(0, 0.43, 0);
  brassParts.push(upperCollar);

  for (let m = 0; m < 6; m++) {
    const a = (m / 6) * Math.PI * 2;
    const bar = new THREE.CylinderGeometry(0.011, 0.011, 0.37, 5);
    bar.translate(Math.cos(a) * 0.155, 0.245, Math.sin(a) * 0.155);
    brassParts.push(bar);
  }

  const roofDome = new THREE.ConeGeometry(0.2, 0.14, 6);
  roofDome.translate(0, 0.52, 0);
  brassParts.push(roofDome);

  const chimney = new THREE.CylinderGeometry(0.055, 0.07, 0.07, 6);
  chimney.translate(0, 0.6, 0);
  brassParts.push(chimney);

  const handleRing = new THREE.TorusGeometry(0.05, 0.011, 5, 12);
  handleRing.translate(0, 0.675, 0);
  brassParts.push(handleRing);

  const mergedBrass = BufferGeometryUtils.mergeGeometries(brassParts, false);
  brassParts.forEach((p) => p.dispose());

  if (mergedBrass) {
    const agedBrassMat = new THREE.MeshStandardMaterial({
      color: 0x4b3824,
      roughness: 0.42,
      metalness: 0.82,
    });
    lantern.add(new THREE.Mesh(mergedBrass, agedBrassMat));
  }

  // Frosted amber glass housing (fast Lambert transparent — zero heavy physical transmission pass)
  const glassPane = new THREE.Mesh(
    new THREE.CylinderGeometry(0.138, 0.138, 0.35, 6),
    new THREE.MeshLambertMaterial({
      color: 0xffe6b3,
      emissive: 0xd98f36,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  glassPane.position.y = 0.245;
  lantern.add(glassPane);

  const candleBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.052, 0.16, 8),
    new THREE.MeshLambertMaterial({
      color: 0xf0e1be,
      emissive: 0x5c3a14,
      emissiveIntensity: 0.28,
    }),
  );
  candleBody.position.y = 0.14;
  lantern.add(candleBody);

  const flameMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.022, 0.075, 6),
    new THREE.MeshBasicMaterial({ color: 0xffdf8e }),
  );
  flameMesh.position.y = 0.26;
  lantern.add(flameMesh);

  const lanternHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xffc46b,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lanternHalo.position.y = 0.27;
  lanternHalo.scale.set(0.95, 0.95, 1);
  lantern.add(lanternHalo);

  // Zero-cost warm candlelight pool painted softly onto the snow around the lantern
  const groundGlowMat = new THREE.MeshBasicMaterial({
    map: textures.glowSprite,
    color: 0xffb85c,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const groundGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), groundGlowMat);
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.y = 0.02;
  lantern.add(groundGlow);

  group.add(lantern);

  return { group, flameMesh, lanternHalo, groundGlowMat };
}

function createBackgroundPineTierGeometry(radius: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 9, 3, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const deepCol = new THREE.Color(0x0b1610);
  const midCol = new THREE.Color(0x16271d);
  const frostCol = new THREE.Color(0x6d7778);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    const t = Math.max(0, Math.min(1, (height * 0.5 - y) / height));

    if (dist > 0.02) {
      const a = Math.atan2(z, x);
      const lobe = 1 + (Math.sin(a * 6 + y * 2.2) * 0.16 + Math.cos(a * 11) * 0.06) * t;
      pos.setXYZ(i, x * lobe, y - t * t * 0.16, z * lobe);
      tmp.copy(deepCol).lerp(midCol, 0.25 + t * 0.65);
      if (t < 0.42) {
        tmp.lerp(frostCol, (0.42 - t) * 0.55);
      }
    } else {
      tmp.copy(midCol).lerp(frostCol, 0.3);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Merges all 4 tiers of a background pine into 1 single geometry so the entire forest
 * renders in just 2 InstancedMesh draw calls (1 foliage + 1 trunks) instead of 5!
 */
function createMergedBackgroundPineGeometry(): THREE.BufferGeometry {
  const t1 = createBackgroundPineTierGeometry(1.22, 2.05);
  t1.translate(0, 1.8, 0);
  const t2 = createBackgroundPineTierGeometry(0.96, 1.8);
  t2.rotateY(0.6);
  t2.translate(0, 2.9, 0);
  const t3 = createBackgroundPineTierGeometry(0.68, 1.55);
  t3.rotateY(1.2);
  t3.translate(0, 3.92, 0);
  const t4 = createBackgroundPineTierGeometry(0.42, 1.25);
  t4.rotateY(1.9);
  t4.translate(0, 4.78, 0);

  const merged = BufferGeometryUtils.mergeGeometries([t1, t2, t3, t4], false);
  t1.dispose();
  t2.dispose();
  t3.dispose();
  t4.dispose();
  return merged ?? createBackgroundPineTierGeometry(1.22, 2.05);
}

function buildWinterEnvironment(
  textures: ProceduralSceneTextures,
  quality: SceneQualityConfig,
): THREE.Group {
  const envGroup = new THREE.Group();

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(52, 20, 14),
    new THREE.MeshBasicMaterial({
      map: textures.skyDome,
      side: THREE.BackSide,
      fog: false,
    }),
  );
  envGroup.add(skyDome);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xf4eee2, fog: false }),
  );
  moon.position.set(16, 18.5, -34);
  envGroup.add(moon);

  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xd6cbb8,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  moonHalo.position.copy(moon.position);
  moonHalo.scale.set(7.2, 7.2, 1);
  envGroup.add(moonHalo);

  // Moonlit undulating snow meadow (fast Lambert shader — covers ~45% of screen pixels!)
  const groundGeo = new THREE.CircleGeometry(38, 44);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    if (dist > 3.2) {
      const hill =
        Math.sin(x * 0.21) * Math.cos(z * 0.18) * 0.48 + Math.max(0, (dist - 10) * 0.082);
      pos.setY(i, hill);
    }
  }
  groundGeo.computeVertexNormals();

  const snowGround = new THREE.Mesh(
    groundGeo,
    new THREE.MeshLambertMaterial({
      color: 0xc2beb6,
      map: textures.snowGroundColor,
      bumpMap: textures.snowBump,
      bumpScale: 0.05,
    }),
  );
  snowGround.receiveShadow = quality.enableShadows;
  envGroup.add(snowGround);

  // Entire 4-tier alpine forest rendered in just 2 InstancedMesh draw calls
  const treeCount = quality.backgroundTreeCount;
  const bgPineMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x2a1e16 });

  const pineInst = new THREE.InstancedMesh(
    createMergedBackgroundPineGeometry(),
    bgPineMat,
    treeCount,
  );
  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.21, 1.15, 6),
    trunkMat,
    treeCount,
  );

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + (i % 3) * 0.14;
    const radius = 15.6 + ((i * 37) % 13);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const scale = 0.88 + ((i * 19) % 10) * 0.095;
    const baseY = Math.max(0, (radius - 10) * 0.068);

    const shade = 0.82 + (i % 4) * 0.09;
    tint.setRGB(shade, shade * 1.03, shade);

    dummy.position.set(x, baseY + 0.55 * scale, z);
    dummy.scale.setScalar(scale);
    dummy.rotation.set(0, angle, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, baseY, z);
    dummy.updateMatrix();
    pineInst.setMatrixAt(i, dummy.matrix);
    pineInst.setColorAt(i, tint);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  pineInst.instanceMatrix.needsUpdate = true;
  if (pineInst.instanceColor) pineInst.instanceColor.needsUpdate = true;
  pineInst.computeBoundingSphere();
  envGroup.add(trunkInst, pineInst);

  // Night starfield
  const starCount = quality.starfieldCount;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = (i * 2.39996) % (Math.PI * 2);
    const phi = 0.16 + ((i * 73) % 100) * 0.0115;
    const dist = 36 + (i % 7) * 2;
    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * dist;
    starPositions[i * 3 + 1] = Math.cos(phi) * dist + 4;
    starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * dist;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  envGroup.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xeee6d8,
        map: textures.glowSprite,
        size: 0.36,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    ),
  );

  return envGroup;
}

export function buildNewYearTreeScene(
  textures: ProceduralSceneTextures,
  quality: SceneQualityConfig,
): BuiltTreeScene {
  const root = new THREE.Group();

  root.add(buildWinterEnvironment(textures, quality));
  root.add(buildPlanterAndTrunk(textures, quality.enableShadows));
  root.add(buildPineCanopy(textures, quality));
  root.add(buildInstancedGarlandAndBaubles());

  const { group: giftGroup, flameMesh, lanternHalo, groundGlowMat } = buildGiftBoxesAndLantern(
    textures,
    quality.enableShadows,
  );
  root.add(giftGroup);

  const fairySystem = buildInstancedFairyLights(textures);
  root.add(fairySystem.group);

  const { starGroup, starMaterial, haloMat, starHalo } = buildStarTopper(textures);
  root.add(starGroup);

  const applyLightTheme = (theme: LightTheme) => {
    fairySystem.applyTheme(theme);
  };

  const applyStarStyle = (style: StarStyle) => {
    if (style === 'crystal-ice') {
      starMaterial.color.setHex(0xe6e4de);
      starMaterial.emissive.setHex(0xc2beb4);
      starMaterial.emissiveIntensity = 0.52;
      starMaterial.metalness = 0.82;
      starMaterial.roughness = 0.2;
      haloMat.color.setHex(0xded8cc);
    } else {
      starMaterial.color.setHex(0xe6c178);
      starMaterial.emissive.setHex(0xc89542);
      starMaterial.emissiveIntensity = 0.62;
      starMaterial.metalness = 0.88;
      starMaterial.roughness = 0.18;
      haloMat.color.setHex(0xe8c47a);
    }
    starMaterial.needsUpdate = true;
  };

  const updateAnimation = (elapsedSec: number, pointScale: number) => {
    starGroup.rotation.y = Math.sin(elapsedSec * 0.55) * 0.26;
    const starPulse = 1 + Math.sin(elapsedSec * 2.1) * 0.06;
    starHalo.scale.set(1.65 * starPulse, 1.65 * starPulse, 1);

    const flicker = Math.sin(elapsedSec * 4.3) * 0.14 + Math.cos(elapsedSec * 7.1) * 0.06;
    flameMesh.scale.set(1 + flicker * 0.14, 1 + flicker * 0.26, 1 + flicker * 0.14);
    lanternHalo.scale.set(0.95 + flicker * 0.12, 0.95 + flicker * 0.12, 1);
    groundGlowMat.opacity = 0.4 + flicker * 0.16;

    fairySystem.updateTwinkle(elapsedSec, pointScale);
  };

  applyLightTheme('warm-gold');
  applyStarStyle('classic-gold');

  return {
    root,
    starGroup,
    starMaterial,
    applyLightTheme,
    applyStarStyle,
    updateAnimation,
  };
}
