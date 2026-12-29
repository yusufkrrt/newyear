'use client';

import React, { useRef, useState } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import { compressImageFileForOrnament } from '@/lib/imageProcessor';
import { BLUEPRINT_LIMITS, FrameStyle, validateCaption } from '@/lib/ornamentValidation';
import FramedPhotoDisplay from './FramedPhotoDisplay';

interface AddPhotoModalProps {
  open: boolean;
  ornamentCount: number;
  viewMode?: 'tree' | 'album';
  onClose: () => void;
  onSave: (payload: {
    imageDataUrl: string;
    caption: string;
    frameStyle: FrameStyle;
  }) => Promise<void>;
}

const FRAME_OPTIONS: { id: FrameStyle; label: string }[] = [
  { id: 'gold', label: 'Antik Pirinç' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'ruby', label: 'Bordo Kadife' },
  { id: 'frost', label: 'Eskitme Gümüş' },
];

export default function AddPhotoModal({
  open,
  ornamentCount,
  viewMode = 'tree',
  onClose,
  onSave,
}: AddPhotoModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [caption, setCaption] = useState<string>('');
  const [frameStyle, setFrameStyle] = useState<FrameStyle>('gold');
  const [processing, setProcessing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const isAtLimit = ornamentCount >= BLUEPRINT_LIMITS.MAX_ORNAMENTS_PER_TREE;

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setProcessing(true);
    try {
      const compressed = await compressImageFileForOrnament(file);
      setImageDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fotoğraf işlenemedi.');
    } finally {
      setProcessing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isAtLimit) {
      setError(`En fazla ${BLUEPRINT_LIMITS.MAX_ORNAMENTS_PER_TREE} fotoğraf ekleyebilirsiniz.`);
      return;
    }
    if (!imageDataUrl) {
      setError('Lütfen eklemek için bir fotoğraf seçin.');
      return;
    }

    const capCheck = validateCaption(caption);
    if (!capCheck.valid) {
      setError(capCheck.error || 'Geçersiz anı notu.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({ imageDataUrl, caption, frameStyle });
      setImageDataUrl('');
      setCaption('');
      setFrameStyle('gold');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fotoğraf eklenirken bir sorun oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0c0b]/86 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-photo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-[2px] border border-[#ebe4d6]/16 bg-[#171513] p-6 text-[#f3eee4] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#ebe4d6]/12 pb-4">
          <div>
            <h2 id="add-photo-title" className="font-serif text-2xl font-normal text-[#f5f0e7]">
              {viewMode === 'album' ? 'Albüme Fotoğraf Ekle' : 'Ağaca Fotoğraf As'}
            </h2>
            <p className="mt-1 text-xs text-[#9d9488]">
              Seçtiğiniz çerçeveyle hem 3D ağacınızda hem albümünüzde saklanır.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#9d9488] transition-colors hover:text-[#f3eee4]"
            aria-label="Pencereyi kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleFileSelected(e.target.files?.[0])}
              className="sr-only"
              id="ornament-photo-upload"
            />
            {!imageDataUrl ? (
              <label
                htmlFor="ornament-photo-upload"
                className="flex cursor-pointer flex-col items-center justify-center rounded-[2px] border border-dashed border-[#ebe4d6]/25 bg-[#12100f] px-5 py-9 text-center transition-colors hover:border-[#ebe4d6]/55"
              >
                {processing ? (
                  <Loader2 className="h-6 w-6 animate-spin text-[#c4b49a]" />
                ) : (
                  <Upload className="h-6 w-6 text-[#c4b49a]" />
                )}
                <span className="mt-3 text-sm font-medium text-[#f3eee4]">
                  {processing ? 'Fotoğraf hazırlanıyor...' : 'Cihazdan fotoğraf seç'}
                </span>
                <span className="mt-1 text-xs text-[#857c70]">
                  JPG, PNG veya WebP · Orijinal oran korunur, kırpılmaz
                </span>
              </label>
            ) : (
              <div className="flex flex-col items-center gap-5 border border-[#ebe4d6]/12 bg-[#12100f] p-5 sm:flex-row">
                <div className="w-36 shrink-0">
                  <FramedPhotoDisplay
                    imageDataUrl={imageDataUrl}
                    caption={caption}
                    frameStyle={frameStyle}
                    showHanger={viewMode === 'tree'}
                    size="sm"
                    alt="Seçilen fotoğraf önizlemesi"
                  />
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <p className="font-serif text-lg text-[#f3eee4]">Önizleme hazır</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#9d9488]">
                    Aşağıdan çerçeve stilini değiştirdikçe önizleme anında güncellenir.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 border-b border-[#ebe4d6]/40 pb-0.5 text-xs text-[#e5ddd0] transition-colors hover:border-[#f3eee4]"
                  >
                    Başka fotoğraf seç
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <span className="block text-xs text-[#9d9488]">Çerçeve</span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {FRAME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFrameStyle(opt.id)}
                  className={`rounded-[2px] border px-2.5 py-2 text-xs font-medium transition-colors ${
                    frameStyle === opt.id
                      ? 'border-[#f0eae0] bg-[#f0eae0] text-[#141210]'
                      : 'border-[#ebe4d6]/16 bg-transparent text-[#c8bfb2] hover:border-[#ebe4d6]/40 hover:text-[#f3eee4]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="ornament-caption" className="text-[#9d9488]">
                Anı Notu (isteğe bağlı)
              </label>
              <span className="tabular-nums text-[#726a60]">
                {caption.length}/{BLUEPRINT_LIMITS.CAPTION_MAX}
              </span>
            </div>
            <input
              id="ornament-caption"
              type="text"
              maxLength={BLUEPRINT_LIMITS.CAPTION_MAX}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Örn: Karlı akşam yürüyüşü — 2026"
              className="mt-1.5 w-full border-b border-[#ebe4d6]/22 bg-transparent py-2 text-sm text-[#f5f0e7] placeholder-[#6e665c] focus:border-[#f3eee4] focus:outline-none"
            />
          </div>

          {error && (
            <p className="border-l-2 border-[#9c3239] pl-3 text-xs text-[#e8c6c8]">{error}</p>
          )}

          <div className="flex items-center justify-end gap-4 border-t border-[#ebe4d6]/12 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-[#a89f92] transition-colors hover:text-[#f3eee4]"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={submitting || processing || !imageDataUrl || isAtLimit}
              className="inline-flex items-center gap-2 rounded-[2px] bg-[#f0eae0] px-5 py-2.5 text-xs font-medium text-[#141210] transition-colors hover:bg-[#ffffff] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{viewMode === 'album' ? 'Albüme Ekle' : 'Ağaca As'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
