export type PostcardThemeId = 'parchment' | 'midnight-pine' | 'burgundy-velvet';

export interface PostcardThemeSpec {
  id: PostcardThemeId;
  label: string;
  bg: string;
  matBg: string;
  border: string;
  accent: string;
  ink: string;
  mutedInk: string;
  snowTint: string | null;
}

export const POSTCARD_THEMES: Record<PostcardThemeId, PostcardThemeSpec> = {
  parchment: {
    id: 'parchment',
    label: 'Kış Parşömeni',
    bg: '#f4efe6',
    matBg: '#fbf8f2',
    border: '#9d8052',
    accent: '#8a6b3d',
    ink: '#1d1916',
    mutedInk: '#6a6054',
    snowTint: null,
  },
  'midnight-pine': {
    id: 'midnight-pine',
    label: 'Gece Çamı',
    bg: '#131915',
    matBg: '#1b221e',
    border: '#c7a974',
    accent: '#d8be8f',
    ink: '#f4efe6',
    mutedInk: '#aba294',
    snowTint: 'rgba(244, 239, 230, 0.22)',
  },
  'burgundy-velvet': {
    id: 'burgundy-velvet',
    label: 'Bordo Kadife',
    bg: '#2b1217',
    matBg: '#f6f1e7',
    border: '#c9a972',
    accent: '#dec28d',
    ink: '#f6f1e7',
    mutedInk: '#cbb8b0',
    snowTint: 'rgba(246, 241, 231, 0.16)',
  },
};

export const POSTCARD_WIDTH = 1200;
export const POSTCARD_HEIGHT = 1600;

export interface ContainRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Computes an uncropped object-contain bounding box centered inside a target frame.
 */
export function computeContainRect(
  srcWidth: number,
  srcHeight: number,
  boxX: number,
  boxY: number,
  boxWidth: number,
  boxHeight: number,
): ContainRect {
  const safeW = srcWidth > 0 ? srcWidth : 1;
  const safeH = srcHeight > 0 ? srcHeight : 1;
  const srcRatio = safeW / safeH;
  const boxRatio = boxWidth / boxHeight;

  let drawW = boxWidth;
  let drawH = boxHeight;
  if (srcRatio > boxRatio) {
    drawW = boxWidth;
    drawH = boxWidth / srcRatio;
  } else {
    drawH = boxHeight;
    drawW = boxHeight * srcRatio;
  }

  return {
    x: Math.round(boxX + (boxWidth - drawW) / 2),
    y: Math.round(boxY + (boxHeight - drawH) / 2),
    width: Math.round(drawW),
    height: Math.round(drawH),
  };
}

/**
 * Splits postcard message text into readable lines bounded by maxCharsPerLine.
 */
export function wrapPostcardLines(text: string, maxCharsPerLine = 44, maxLines = 4): string[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return [];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word.slice(0, maxCharsPerLine);
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function buildPostcardFilename(year: number, theme: PostcardThemeId): string {
  const safeYear = Number.isInteger(year) ? year : 2026;
  return `ani-cami-kartpostal-${safeYear}-${theme}.png`;
}

export interface PostcardRenderOptions {
  imageUrl: string;
  title: string;
  message: string;
  signature: string;
  year: number;
  theme: PostcardThemeId;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Kartpostal görseli yüklenemedi.'));
    img.src = src;
  });
}

/**
 * Renders a high-resolution archival New Year Postcard onto the provided 2D canvas.
 */
export async function renderPostcardToCanvas(
  canvas: HTMLCanvasElement,
  options: PostcardRenderOptions,
): Promise<void> {
  canvas.width = POSTCARD_WIDTH;
  canvas.height = POSTCARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const spec = POSTCARD_THEMES[options.theme];

  // 1. Background card stock
  ctx.fillStyle = spec.bg;
  ctx.fillRect(0, 0, POSTCARD_WIDTH, POSTCARD_HEIGHT);

  // Subtle deterministic snowfall / archival grain specks on dark themes
  if (spec.snowTint) {
    ctx.fillStyle = spec.snowTint;
    for (let i = 0; i < 64; i++) {
      const sx = ((i * 197 + 83) % (POSTCARD_WIDTH - 80)) + 40;
      const sy = ((i * 311 + 61) % (POSTCARD_HEIGHT - 80)) + 40;
      const r = 1.2 + (i % 3) * 0.9;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Archival double hairline frame
  ctx.strokeStyle = spec.border;
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = 2;
  ctx.strokeRect(46, 46, POSTCARD_WIDTH - 92, POSTCARD_HEIGHT - 92);
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1;
  ctx.strokeRect(60, 60, POSTCARD_WIDTH - 120, POSTCARD_HEIGHT - 120);
  ctx.globalAlpha = 1;

  // 3. Top archival year header
  ctx.fillStyle = spec.accent;
  ctx.font = '500 22px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`KIŞ ARŞİVİ  ·  ${options.year}`, POSTCARD_WIDTH / 2, 120);

  // Subtle ornament rule
  ctx.strokeStyle = spec.border;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(POSTCARD_WIDTH / 2 - 70, 144);
  ctx.lineTo(POSTCARD_WIDTH / 2 + 70, 144);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 4. Museum photo mat + uncropped photo
  const matX = 112;
  const matY = 180;
  const matW = POSTCARD_WIDTH - 224;
  const matH = 820;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = spec.matBg;
  ctx.fillRect(matX, matY, matW, matH);
  ctx.restore();

  ctx.strokeStyle = spec.border;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(matX, matY, matW, matH);
  ctx.globalAlpha = 1;

  const photoPad = 36;
  const innerX = matX + photoPad;
  const innerY = matY + photoPad;
  const innerW = matW - photoPad * 2;
  const innerH = matH - photoPad * 2;

  if (options.imageUrl) {
    try {
      const img = await loadImageElement(options.imageUrl);
      const rect = computeContainRect(
        img.naturalWidth || img.width,
        img.naturalHeight || img.height,
        innerX,
        innerY,
        innerW,
        innerH,
      );
      ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height);
      ctx.strokeStyle = 'rgba(20, 18, 16, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
    } catch {
      ctx.fillStyle = spec.mutedInk;
      ctx.font = 'italic 26px "Newsreader", Georgia, serif';
      ctx.fillText('Görsel hazırlanıyor', POSTCARD_WIDTH / 2, innerY + innerH / 2);
    }
  }

  // 5. Serif greeting headline
  const titleText = options.title.trim() || `Mutlu Yıllar, ${options.year}`;
  ctx.fillStyle = spec.ink;
  ctx.font = '400 62px "Newsreader", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(titleText.slice(0, 42), POSTCARD_WIDTH / 2, 1110);

  // 6. Wrapped warm wish lines
  const lines = wrapPostcardLines(options.message, 46, 4);
  ctx.fillStyle = spec.mutedInk;
  ctx.font = 'italic 30px "Newsreader", Georgia, serif';
  lines.forEach((line, idx) => {
    ctx.fillText(line, POSTCARD_WIDTH / 2, 1185 + idx * 46);
  });

  // 7. Signature & quiet footer colophon
  if (options.signature.trim()) {
    ctx.fillStyle = spec.accent;
    ctx.font = '500 28px "Newsreader", Georgia, serif';
    ctx.fillText(options.signature.trim().slice(0, 42), POSTCARD_WIDTH / 2, 1412);
  }

  ctx.fillStyle = spec.mutedInk;
  ctx.globalAlpha = 0.72;
  ctx.font = '400 18px "Inter", system-ui, sans-serif';
  ctx.fillText(`ANI ÇAMI  ·  ${options.year} HATIRA KARTPOSTALI`, POSTCARD_WIDTH / 2, 1502);
  ctx.globalAlpha = 1;
}
