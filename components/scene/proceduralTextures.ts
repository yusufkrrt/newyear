'use client';

import * as THREE from 'three';

export interface ProceduralSceneTextures {
  snowBump: THREE.CanvasTexture;
  snowGroundColor: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  needleColor: THREE.CanvasTexture;
  needleBump: THREE.CanvasTexture;
  linenBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  snowflake: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  skyDome: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height = width): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createSnowBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 640; i++) {
    const x = (i * 97 + 13) % 256;
    const y = (i * 53 + 29) % 256;
    const r = 4 + (i % 18);
    const shade = i % 2 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.09)';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, shade);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine granular snow crystal noise
  for (let i = 0; i < 900; i++) {
    const x = (i * 61 + 17) % 256;
    const y = (i * 131 + 31) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(240,240,240,0.18)' : 'rgba(30,30,30,0.14)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  return tex;
}

function createSnowGroundColorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512);
  ctx.fillStyle = '#c4c0b8';
  ctx.fillRect(0, 0, 512, 512);

  // Soft undulating twilight snow drifts (cool slate troughs + warm cream ridges)
  for (let i = 0; i < 140; i++) {
    const x = (i * 137 + 23) % 512;
    const y = (i * 89 + 41) % 512;
    const r = 36 + (i % 54);
    const isCrest = i % 2 === 0;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, isCrest ? 'rgba(232,229,222,0.22)' : 'rgba(138,144,152,0.16)');
    g.addColorStop(1, 'rgba(196,192,184,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle moonlight snow crystal glints
  for (let i = 0; i < 420; i++) {
    const x = (i * 193 + 7) % 512;
    const y = (i * 107 + 19) % 512;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(255,252,245,0.45)' : 'rgba(225,228,232,0.22)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  return tex;
}

function createBarkColorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = '#43291b';
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 4) {
    const dark = (x * 17) % 3 === 0;
    ctx.fillStyle = dark ? 'rgba(24, 13, 7, 0.62)' : 'rgba(98, 66, 44, 0.32)';
    ctx.fillRect(x, 0, 2 + (x % 3), 256);
  }
  for (let i = 0; i < 220; i++) {
    const x = (i * 41) % 256;
    const y = (i * 83) % 256;
    ctx.fillStyle = 'rgba(18, 9, 5, 0.5)';
    ctx.fillRect(x, y, 2, 12 + (i % 26));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  return tex;
}

function createNeedleColorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512);
  ctx.fillStyle = '#143321';
  ctx.fillRect(0, 0, 512, 512);

  const needlePalette = [
    'rgba(12, 34, 21, 0.85)',
    'rgba(22, 56, 35, 0.82)',
    'rgba(30, 72, 45, 0.78)',
    'rgba(40, 86, 54, 0.65)',
    'rgba(18, 45, 29, 0.88)',
  ];

  // Layered directional evergreen pine needle clusters
  for (let i = 0; i < 3400; i++) {
    const x = (i * 113 + (i % 17) * 19) % 512;
    const y = (i * 179 + (i % 13) * 23) % 512;
    const spread = ((i % 11) - 5) * 0.22;
    const len = 10 + (i % 16);
    ctx.strokeStyle = needlePalette[i % needlePalette.length];
    ctx.lineWidth = i % 4 === 0 ? 2.0 : 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(spread) * len, y + Math.cos(spread) * len);
    ctx.stroke();
  }

  // Delicate frost-kissed needle tips
  for (let i = 0; i < 420; i++) {
    const x = (i * 149 + 11) % 512;
    const y = (i * 97 + 29) % 512;
    const spread = ((i % 7) - 3) * 0.28;
    ctx.strokeStyle = 'rgba(218, 222, 216, 0.26)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(spread) * 8, y + Math.cos(spread) * 8);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createNeedleBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512);
  ctx.fillStyle = '#6c6c6c';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i++) {
    const x = (i * 127 + 7) % 512;
    const y = (i * 163 + 19) % 512;
    const angle = ((i % 11) - 5) * 0.23;
    const len = 9 + (i % 14);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(245,245,245,0.52)' : 'rgba(18,18,18,0.52)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(angle) * len, y + Math.cos(angle) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createLinenBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, 0, 2, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(14, 12, 10, 0.72)');
  g.addColorStop(0.55, 'rgba(18, 15, 12, 0.32)');
  g.addColorStop(1, 'rgba(18, 15, 12, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function createSnowflakeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64);
  const g = ctx.createRadialGradient(32, 32, 1.5, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 253, 248, 1)');
  g.addColorStop(0.38, 'rgba(244, 240, 232, 0.86)');
  g.addColorStop(0.74, 'rgba(224, 218, 208, 0.22)');
  g.addColorStop(1, 'rgba(224, 218, 208, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  ctx.strokeStyle = 'rgba(255,252,245,0.62)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(32, 32);
    ctx.lineTo(32 + Math.cos(a) * 13, 32 + Math.sin(a) * 13);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64);
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255, 249, 236, 1)');
  g.addColorStop(0.25, 'rgba(248, 224, 178, 0.72)');
  g.addColorStop(0.62, 'rgba(220, 174, 108, 0.16)');
  g.addColorStop(1, 'rgba(220, 174, 108, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWinterSkyDomeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#0b0d12');
  grad.addColorStop(0.38, '#13161d');
  grad.addColorStop(0.66, '#1e2026');
  grad.addColorStop(0.84, '#272320');
  grad.addColorStop(1.0, '#141210');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const duskGlow = ctx.createRadialGradient(256, 206, 16, 256, 208, 240);
  duskGlow.addColorStop(0, 'rgba(196, 152, 104, 0.14)');
  duskGlow.addColorStop(0.5, 'rgba(132, 104, 80, 0.07)');
  duskGlow.addColorStop(1, 'rgba(20, 18, 16, 0)');
  ctx.fillStyle = duskGlow;
  ctx.fillRect(0, 0, 512, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralSceneTextures(): ProceduralSceneTextures {
  const snowBump = createSnowBumpTexture();
  const snowGroundColor = createSnowGroundColorTexture();
  const barkColor = createBarkColorTexture();
  const needleColor = createNeedleColorTexture();
  const needleBump = createNeedleBumpTexture();
  const linenBump = createLinenBumpTexture();
  const contactShadow = createContactShadowTexture();
  const snowflake = createSnowflakeTexture();
  const glowSprite = createGlowSpriteTexture();
  const skyDome = createWinterSkyDomeTexture();

  return {
    snowBump,
    snowGroundColor,
    barkColor,
    needleColor,
    needleBump,
    linenBump,
    contactShadow,
    snowflake,
    glowSprite,
    skyDome,
    dispose: () => {
      snowBump.dispose();
      snowGroundColor.dispose();
      barkColor.dispose();
      needleColor.dispose();
      needleBump.dispose();
      linenBump.dispose();
      contactShadow.dispose();
      snowflake.dispose();
      glowSprite.dispose();
      skyDome.dispose();
    },
  };
}
