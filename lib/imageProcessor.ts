'use client';

import { BLUEPRINT_LIMITS } from './ornamentValidation';

const MAX_DIMENSION = 420;

export async function compressImageFileForOrnament(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Lütfen yalnızca görsel dosyaları (JPG, PNG, WebP) seçin.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Görsel okunamadı. Lütfen başka bir fotoğraf deneyin.'));
      image.src = bitmapUrl;
    });

    const sourceSize = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    if (sourceSize <= 0) {
      throw new Error('Geçersiz görsel boyutları.');
    }

    const sx = ((img.naturalWidth || img.width) - sourceSize) / 2;
    const sy = ((img.naturalHeight || img.height) - sourceSize) / 2;

    const targetSize = Math.min(MAX_DIMENSION, sourceSize);
    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Tarayıcı görsel işleme motoru başlatılamadı.');
    }

    ctx.fillStyle = '#182230';
    ctx.fillRect(0, 0, targetSize, targetSize);
    ctx.drawImage(img, sx, sy, sourceSize, sourceSize, 0, 0, targetSize, targetSize);

    const qualities = [0.82, 0.72, 0.62, 0.5];
    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= BLUEPRINT_LIMITS.IMAGE_DATA_URL_MAX - 4000) {
        return dataUrl;
      }
    }

    const fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.width = 280;
    fallbackCanvas.height = 280;
    const fCtx = fallbackCanvas.getContext('2d');
    if (fCtx) {
      fCtx.drawImage(canvas, 0, 0, 280, 280);
      return fallbackCanvas.toDataURL('image/jpeg', 0.65);
    }

    throw new Error('Görsel sıkıştırılamadı. Lütfen daha küçük bir fotoğraf seçin.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
