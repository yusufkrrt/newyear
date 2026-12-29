'use client';

import { BLUEPRINT_LIMITS } from './ornamentValidation';

const MAX_LONG_EDGE = 540;

/**
 * Compresses an uploaded image while preserving its full natural aspect ratio
 * (no center cropping — landscape, portrait, and square photos remain 100% visible).
 */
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

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (natW <= 0 || natH <= 0) {
      throw new Error('Geçersiz görsel boyutları.');
    }

    const scale = Math.min(1, MAX_LONG_EDGE / Math.max(natW, natH));
    const targetW = Math.max(1, Math.round(natW * scale));
    const targetH = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Tarayıcı görsel işleme motoru başlatılamadı.');
    }

    ctx.fillStyle = '#171513';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const qualities = [0.84, 0.74, 0.64, 0.52];
    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= BLUEPRINT_LIMITS.IMAGE_DATA_URL_MAX - 4000) {
        return dataUrl;
      }
    }

    const fallbackScale = Math.min(1, 340 / Math.max(natW, natH));
    const fbW = Math.max(1, Math.round(natW * fallbackScale));
    const fbH = Math.max(1, Math.round(natH * fallbackScale));
    const fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.width = fbW;
    fallbackCanvas.height = fbH;
    const fCtx = fallbackCanvas.getContext('2d');
    if (fCtx) {
      fCtx.drawImage(canvas, 0, 0, fbW, fbH);
      return fallbackCanvas.toDataURL('image/jpeg', 0.66);
    }

    throw new Error('Görsel sıkıştırılamadı. Lütfen daha küçük bir fotoğraf seçin.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
