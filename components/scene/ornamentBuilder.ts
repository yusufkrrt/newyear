'use client';

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FrameStyle, PhotoOrnament } from '@/lib/ornamentValidation';
import { computeOrnamentScale, slotToWorldPosition } from '@/lib/treePlacement';

export interface OrnamentMeshEntry {
  ornamentId: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  baseRotationZ: number;
  swayPhase: number;
  dispose: () => void;
}

const FRAME_CONFIG: Record<
  FrameStyle,
  {
    color: number;
    innerTrim: number;
    metalness: number;
    roughness: number;
    polaroidChin: boolean;
    emissive?: number;
  }
> = {
  gold: {
    color: 0xd4ae62,
    innerTrim: 0x3b2712,
    metalness: 0.84,
    roughness: 0.26,
    polaroidChin: false,
    emissive: 0x1f1406,
  },
  polaroid: {
    color: 0xf4ede0,
    innerTrim: 0xd3c7b4,
    metalness: 0.03,
    roughness: 0.68,
    polaroidChin: true,
  },
  ruby: {
    color: 0x88242e,
    innerTrim: 0xd4ae62,
    metalness: 0.36,
    roughness: 0.32,
    polaroidChin: false,
    emissive: 0x1e070a,
  },
  frost: {
    color: 0xd2d4cf,
    innerTrim: 0x7d8384,
    metalness: 0.66,
    roughness: 0.28,
    polaroidChin: false,
    emissive: 0x181a1a,
  },
};

function createMergedBrassHangerGeo(): THREE.BufferGeometry {
  const cap = new THREE.CylinderGeometry(0.055, 0.065, 0.042, 8);
  cap.translate(0, -0.005, 0);
  const ring = new THREE.TorusGeometry(0.058, 0.015, 6, 12);
  ring.translate(0, 0.045, 0);
  const merged = BufferGeometryUtils.mergeGeometries([cap, ring], false);
  cap.dispose();
  ring.dispose();
  return merged ?? new THREE.CylinderGeometry(0.055, 0.065, 0.042, 8);
}

function createMergedRibbonBowGeo(): THREE.BufferGeometry {
  const left = new THREE.TorusGeometry(0.045, 0.014, 5, 10);
  left.rotateZ(0.45);
  left.rotateY(0.3);
  left.rotateX(0.2);
  left.translate(-0.042, 0.015, 0.025);

  const right = new THREE.TorusGeometry(0.045, 0.014, 5, 10);
  right.rotateZ(-0.45);
  right.rotateY(-0.3);
  right.rotateX(0.2);
  right.translate(0.042, 0.015, 0.025);

  const merged = BufferGeometryUtils.mergeGeometries([left, right], false);
  left.dispose();
  right.dispose();
  return merged ?? new THREE.TorusGeometry(0.045, 0.014, 5, 10);
}

const sharedBackGeo = new THREE.BoxGeometry(0.64, 0.66, 0.052);
const sharedPolaroidBackGeo = new THREE.BoxGeometry(0.63, 0.74, 0.048);
const sharedInnerTrimGeo = new THREE.PlaneGeometry(0.555, 0.555);
const sharedPhotoGeo = new THREE.PlaneGeometry(0.515, 0.515);
const sharedHangerGeo = createMergedBrassHangerGeo();
const sharedBowGeo = createMergedRibbonBowGeo();
const sharedHitGeo = new THREE.BoxGeometry(0.88, 0.94, 0.28);

const sharedBrassMat = new THREE.MeshStandardMaterial({
  color: 0xd4ae62,
  metalness: 0.86,
  roughness: 0.24,
});

const sharedRibbonMat = new THREE.MeshLambertMaterial({
  color: 0x8c252d,
});

const sharedHitMat = new THREE.MeshBasicMaterial({
  colorWrite: false,
  depthWrite: false,
});

// Shared material caches by FrameStyle so 60 ornaments reuse 4 compiled shaders instead of 180
const frameMatCache = new Map<string, THREE.Material>();
const trimMatCache = new Map<FrameStyle, THREE.Material>();

function getSharedFrameMaterial(style: FrameStyle, isHighlighted: boolean): THREE.Material {
  const key = `${style}:${isHighlighted ? '1' : '0'}`;
  const existing = frameMatCache.get(key);
  if (existing) return existing;

  const cfg = FRAME_CONFIG[style] ?? FRAME_CONFIG.gold;
  const mat =
    style === 'polaroid' && !isHighlighted
      ? new THREE.MeshLambertMaterial({ color: cfg.color })
      : new THREE.MeshStandardMaterial({
          color: cfg.color,
          metalness: cfg.metalness,
          roughness: cfg.roughness,
          emissive: isHighlighted ? 0xffd166 : (cfg.emissive ?? 0x000000),
          emissiveIntensity: isHighlighted ? 0.52 : 0.22,
        });
  frameMatCache.set(key, mat);
  return mat;
}

function getSharedTrimMaterial(style: FrameStyle): THREE.Material {
  const existing = trimMatCache.get(style);
  if (existing) return existing;
  const cfg = FRAME_CONFIG[style] ?? FRAME_CONFIG.gold;
  const mat = new THREE.MeshLambertMaterial({ color: cfg.innerTrim });
  trimMatCache.set(style, mat);
  return mat;
}

export function createPhotoOrnamentMesh(
  ornament: PhotoOrnament,
  index: number,
  isHighlighted: boolean,
  totalOrnaments = 1,
): OrnamentMeshEntry {
  const style: FrameStyle = ornament.frameStyle in FRAME_CONFIG ? ornament.frameStyle : 'gold';
  const cfg = FRAME_CONFIG[style];
  const group = new THREE.Group();
  const placement = slotToWorldPosition({
    tier: ornament.tier,
    angle: ornament.angle,
    heightRatio: ornament.heightRatio,
  });

  group.position.set(placement.x, placement.y, placement.z);
  group.rotation.order = 'YXZ';
  group.rotation.y = placement.rotationY;
  group.rotation.x = placement.tiltX;

  const baseRotationZ = ((index % 5) - 2) * 0.032;
  group.rotation.z = baseRotationZ;

  // Adaptively scale ornament frames as collection grows so up to 60 photos hang cleanly
  const adaptiveScale = computeOrnamentScale(totalOrnaments);
  group.scale.setScalar(adaptiveScale);

  // 1. Sculpted outer frame (shared cached material)
  const frameMesh = new THREE.Mesh(
    cfg.polaroidChin ? sharedPolaroidBackGeo : sharedBackGeo,
    getSharedFrameMaterial(style, isHighlighted),
  );
  if (cfg.polaroidChin) {
    frameMesh.position.y = -0.04;
  }
  group.add(frameMesh);

  // 2. Inner bevel fillet trim (shared cached material)
  const trimMesh = new THREE.Mesh(sharedInnerTrimGeo, getSharedTrimMaterial(style));
  trimMesh.position.set(0, 0.006, 0.027);
  group.add(trimMesh);

  // 3. Crisp photo print surface (fast Lambert shader — zero PBR IBL cost on flat print)
  const photoMat = new THREE.MeshLambertMaterial({
    color: 0xfaf6ee,
    emissive: 0x26211a,
    emissiveIntensity: 0.16,
  });

  const photoMesh = new THREE.Mesh(sharedPhotoGeo, photoMat);
  photoMesh.position.set(0, 0.006, 0.031);
  group.add(photoMesh);

  let disposed = false;
  let loadedTexture: THREE.Texture | null = null;
  if (ornament.imageDataUrl && typeof Image !== 'undefined') {
    const img = new Image();
    const bindDecodedImage = () => {
      if (disposed || img.naturalWidth === 0 || img.naturalHeight === 0) return;
      const aspect = img.naturalWidth / img.naturalHeight;
      if (aspect > 1.01) {
        photoMesh.scale.set(1, 1 / aspect, 1);
      } else if (aspect < 0.99) {
        photoMesh.scale.set(aspect, 1, 1);
      } else {
        photoMesh.scale.set(1, 1, 1);
      }
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 2;
      tex.needsUpdate = true;
      loadedTexture = tex;
      photoMat.map = tex;
      photoMat.needsUpdate = true;
    };
    img.onload = bindDecodedImage;
    img.src = ornament.imageDataUrl;
    if (img.complete && img.naturalWidth > 0) {
      bindDecodedImage();
    }
  }

  // 4. Merged brass hanger (1 draw call) & merged ribbon bow (1 draw call)
  const topY = cfg.polaroidChin ? 0.34 : 0.35;
  const hanger = new THREE.Mesh(sharedHangerGeo, sharedBrassMat);
  hanger.position.set(0, topY, 0);
  group.add(hanger);

  const bow = new THREE.Mesh(sharedBowGeo, sharedRibbonMat);
  bow.position.set(0, topY, 0);
  group.add(bow);

  // 5. Raycast-only proxy box on Layer 1 (camera renders Layer 0 -> 0 GPU draw calls!)
  const hitMesh = new THREE.Mesh(sharedHitGeo, sharedHitMat);
  hitMesh.layers.set(1);
  hitMesh.userData.ornamentId = ornament.id;
  group.add(hitMesh);

  return {
    ornamentId: ornament.id,
    group,
    hitMesh,
    baseRotationZ,
    swayPhase: index * 1.17,
    dispose: () => {
      disposed = true;
      photoMat.dispose();
      if (loadedTexture) {
        loadedTexture.dispose();
        loadedTexture = null;
      }
    },
  };
}
