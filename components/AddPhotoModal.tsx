'use client';

import React, { useRef, useState } from 'react';
import { Loader2, Plus, Trash2, Upload, X } from 'lucide-react';
import { compressImageFileForOrnament } from '@/lib/imageProcessor';
import { BLUEPRINT_LIMITS, FrameStyle, validateCaption } from '@/lib/ornamentValidation';
import FramedPhotoDisplay from './FramedPhotoDisplay';

export interface BatchPhotoUploadItem {
  imageDataUrl: string;
  caption: string;
  frameStyle: FrameStyle;
}

interface QueuedPhoto extends BatchPhotoUploadItem {
  localId: string;
  fileName: string;
}

interface AddPhotoModalProps {
  open: boolean;
  ornamentCount: number;
  selectedYear: number;
  viewMode?: 'tree' | 'album';
  sharedTreeLabel?: string | null;
  onClose: () => void;
  onSaveBatch: (
    items: BatchPhotoUploadItem[],
    onProgress?: (completed: number, total: number) => void,
  ) => Promise<void>;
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
  selectedYear,
  viewMode = 'tree',
  sharedTreeLabel = null,
  onClose,
  onSaveBatch,
}: AddPhotoModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [queue, setQueue] = useState<QueuedPhoto[]>([]);
  const [defaultFrameStyle, setDefaultFrameStyle] = useState<FrameStyle>('gold');
  const [processingCount, setProcessingCount] = useState(0);
  const [submittingProgress, setSubmittingProgress] = useState<{ done: number; total: number } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const remainingSlots = Math.max(0, BLUEPRINT_LIMITS.MAX_ORNAMENTS_PER_TREE - ornamentCount);
  const isAtLimit = remainingSlots <= 0;
  const isProcessing = processingCount > 0;
  const isSubmitting = submittingProgress !== null;

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);

    const maxAddable = Math.min(
      BLUEPRINT_LIMITS.MAX_BATCH_UPLOAD_COUNT - queue.length,
      remainingSlots - queue.length,
    );
    if (maxAddable <= 0) {
      setError(
        `Tek seferde en fazla ${BLUEPRINT_LIMITS.MAX_BATCH_UPLOAD_COUNT} fotoğraf (yıl başına toplam ${BLUEPRINT_LIMITS.MAX_ORNAMENTS_PER_TREE}) ekleyebilirsiniz.`,
      );
      return;
    }

    const files = Array.from(fileList).slice(0, maxAddable);
    const skipped = fileList.length - files.length;
    setProcessingCount(files.length);

    const added: QueuedPhoto[] = [];
    const failures: string[] = [];

    for (const file of files) {
      try {
        const compressed = await compressImageFileForOrnament(file);
        added.push({
          localId: `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          fileName: file.name,
          imageDataUrl: compressed,
          caption: '',
          frameStyle: defaultFrameStyle,
        });
      } catch (err) {
        failures.push(err instanceof Error ? `${file.name}: ${err.message}` : `${file.name} okunamadı.`);
      } finally {
        setProcessingCount((c) => Math.max(0, c - 1));
      }
    }

    if (added.length > 0) {
      setQueue((prev) => [...prev, ...added]);
    }
    if (failures.length > 0) {
      setError(failures[0]);
    } else if (skipped > 0) {
      setError(`Sınır nedeniyle ilk ${files.length} fotoğraf eklendi (${skipped} fotoğraf atlandı).`);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const applyFrameToAll = (style: FrameStyle) => {
    setDefaultFrameStyle(style);
    setQueue((prev) => prev.map((item) => ({ ...item, frameStyle: style })));
  };

  const updateItemCaption = (localId: string, caption: string) => {
    setQueue((prev) => prev.map((item) => (item.localId === localId ? { ...item, caption } : item)));
  };

  const removeItem = (localId: string) => {
    setQueue((prev) => prev.filter((item) => item.localId !== localId));
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isAtLimit) {
      setError(`Bu yıl için en fazla ${BLUEPRINT_LIMITS.MAX_ORNAMENTS_PER_TREE} fotoğraf ekleyebilirsiniz.`);
      return;
    }
    if (queue.length === 0) {
      setError('Lütfen eklemek için en az bir fotoğraf seçin.');
      return;
    }

    for (const item of queue) {
      const capCheck = validateCaption(item.caption);
      if (!capCheck.valid) {
        setError(capCheck.error || 'Geçersiz anı notu.');
        return;
      }
    }

    setSubmittingProgress({ done: 0, total: queue.length });
    try {
      await onSaveBatch(
        queue.map((q) => ({
          imageDataUrl: q.imageDataUrl,
          caption: q.caption,
          frameStyle: q.frameStyle,
        })),
        (done, total) => setSubmittingProgress({ done, total }),
      );
      setQueue([]);
      setDefaultFrameStyle('gold');
      setSubmittingProgress(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fotoğraflar eklenirken bir sorun oluştu.');
      setSubmittingProgress(null);
    }
  };

  const singleItem = queue.length === 1 ? queue[0] : null;
  const maxRemainingBatch = Math.min(
    BLUEPRINT_LIMITS.MAX_BATCH_UPLOAD_COUNT - queue.length,
    remainingSlots - queue.length,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0c0b]/86 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-photo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-[2px] border border-[#ebe4d6]/16 bg-[#171513] p-5 text-[#f3eee4] shadow-2xl sm:p-6">
        <div className="flex items-start justify-between border-b border-[#ebe4d6]/12 pb-4">
          <div>
            <h2 id="add-photo-title" className="font-serif text-2xl font-normal text-[#f5f0e7]">
              {sharedTreeLabel
                ? `Ortak Ağaca Fotoğraf Ekle`
                : viewMode === 'album'
                  ? 'Albüme Fotoğraf Ekle'
                  : 'Ağaca Fotoğraf As'}
            </h2>
            <p className="mt-1 text-xs text-[#9d9488]">
              {sharedTreeLabel
                ? `${sharedTreeLabel} · ${selectedYear} arşivi · Tek seferde birden fazla fotoğraf seçebilirsiniz.`
                : `${selectedYear} arşivi · Tek seferde ${BLUEPRINT_LIMITS.MAX_BATCH_UPLOAD_COUNT} fotoğrafa kadar toplu ekleyebilirsiniz.`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 text-[#9d9488] transition-colors hover:text-[#f3eee4]"
            aria-label="Pencereyi kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="sr-only"
              id="ornament-photo-upload"
            />

            {queue.length === 0 ? (
              <label
                htmlFor="ornament-photo-upload"
                className="flex cursor-pointer flex-col items-center justify-center rounded-[2px] border border-dashed border-[#ebe4d6]/25 bg-[#12100f] px-5 py-9 text-center transition-colors hover:border-[#ebe4d6]/55"
              >
                {isProcessing ? (
                  <Loader2 className="h-6 w-6 animate-spin text-[#c4b49a]" />
                ) : (
                  <Upload className="h-6 w-6 text-[#c4b49a]" />
                )}
                <span className="mt-3 text-sm font-medium text-[#f3eee4]">
                  {isProcessing
                    ? `Fotoğraflar hazırlanıyor (${processingCount})...`
                    : 'Cihazdan fotoğraf seç (çoklu seçim destekli)'}
                </span>
                <span className="mt-1 text-xs text-[#857c70]">
                  JPG, PNG veya WebP · Orijinal oran korunur, kırpılmaz · En fazla{' '}
                  {Math.min(BLUEPRINT_LIMITS.MAX_BATCH_UPLOAD_COUNT, remainingSlots)} fotoğraf
                </span>
              </label>
            ) : singleItem ? (
              <div className="flex flex-col items-center gap-5 border border-[#ebe4d6]/12 bg-[#12100f] p-5 sm:flex-row">
                <div className="w-36 shrink-0">
                  <FramedPhotoDisplay
                    imageDataUrl={singleItem.imageDataUrl}
                    caption={singleItem.caption}
                    frameStyle={singleItem.frameStyle}
                    showHanger={viewMode === 'tree'}
                    size="sm"
                    alt="Seçilen fotoğraf önizlemesi"
                  />
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <p className="font-serif text-lg text-[#f3eee4]">1 fotoğraf hazır</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#9d9488]">
                    Çerçeveyi değiştirebilir veya toplu yüklemek için başka fotoğraflar ekleyebilirsiniz.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-4 sm:justify-start">
                    {maxRemainingBatch > 0 && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 border-b border-[#ebe4d6]/40 pb-0.5 text-xs text-[#e5ddd0] transition-colors hover:border-[#f3eee4]"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Daha fazla ekle</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeItem(singleItem.localId)}
                      className="text-xs text-[#cf8f93] transition-opacity hover:opacity-75"
                    >
                      Kaldır
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Multi-photo batch queue */
              <div className="space-y-3 border border-[#ebe4d6]/12 bg-[#12100f] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#e5ddd0]">
                    <span className="tabular-nums">{queue.length}</span> fotoğraf seçildi
                  </p>
                  <div className="flex items-center gap-3">
                    {maxRemainingBatch > 0 && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 border-b border-[#ebe4d6]/35 pb-0.5 text-xs text-[#e5ddd0] transition-colors hover:border-[#f3eee4]"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Ekle</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setQueue([])}
                      className="text-xs text-[#9d9488] transition-colors hover:text-[#cf8f93]"
                    >
                      Temizle
                    </button>
                  </div>
                </div>

                <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
                  {queue.map((item, idx) => (
                    <div
                      key={item.localId}
                      className="flex items-center gap-3 border-b border-[#ebe4d6]/10 pb-2.5 last:border-b-0 last:pb-0"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[2px] border border-[#ebe4d6]/14 bg-[#0d0c0b]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageDataUrl}
                          alt={`Fotoğraf ${idx + 1}`}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <input
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.CAPTION_MAX}
                        value={item.caption}
                        onChange={(e) => updateItemCaption(item.localId, e.target.value)}
                        placeholder={`Fotoğraf ${idx + 1} için isteğe bağlı not...`}
                        aria-label={`Fotoğraf ${idx + 1} anı notu`}
                        className="min-w-0 flex-1 border-b border-[#ebe4d6]/18 bg-transparent py-1 text-xs text-[#f5f0e7] placeholder-[#6e665c] focus:border-[#f3eee4] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(item.localId)}
                        className="p-1 text-[#8c8378] transition-colors hover:text-[#cf8f93]"
                        aria-label={`Fotoğraf ${idx + 1} öğesini listeden çıkar`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <span className="block text-xs text-[#9d9488]">
              {queue.length > 1 ? 'Tüm Fotoğraflar İçin Çerçeve' : 'Çerçeve'}
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {FRAME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyFrameToAll(opt.id)}
                  className={`rounded-[2px] border px-2.5 py-2 text-xs font-medium transition-colors ${
                    defaultFrameStyle === opt.id
                      ? 'border-[#f0eae0] bg-[#f0eae0] text-[#141210]'
                      : 'border-[#ebe4d6]/16 bg-transparent text-[#c8bfb2] hover:border-[#ebe4d6]/40 hover:text-[#f3eee4]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {singleItem && (
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="ornament-caption" className="text-[#9d9488]">
                  Anı Notu (isteğe bağlı)
                </label>
                <span className="tabular-nums text-[#726a60]">
                  {singleItem.caption.length}/{BLUEPRINT_LIMITS.CAPTION_MAX}
                </span>
              </div>
              <input
                id="ornament-caption"
                type="text"
                maxLength={BLUEPRINT_LIMITS.CAPTION_MAX}
                value={singleItem.caption}
                onChange={(e) => updateItemCaption(singleItem.localId, e.target.value)}
                placeholder={`Örn: Karlı akşam yürüyüşü — ${selectedYear}`}
                className="mt-1.5 w-full border-b border-[#ebe4d6]/22 bg-transparent py-2 text-sm text-[#f5f0e7] placeholder-[#6e665c] focus:border-[#f3eee4] focus:outline-none"
              />
            </div>
          )}

          {error && (
            <p className="border-l-2 border-[#9c3239] pl-3 text-xs text-[#e8c6c8]">{error}</p>
          )}

          <div className="flex items-center justify-between gap-4 border-t border-[#ebe4d6]/12 pt-4">
            <span className="tabular-nums text-[11px] text-[#857c70]">
              {selectedYear} · {ornamentCount}/{BLUEPRINT_LIMITS.MAX_ORNAMENTS_PER_TREE} fotoğraf
            </span>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleClose}
                disabled={isSubmitting}
                className="text-xs font-medium text-[#a89f92] transition-colors hover:text-[#f3eee4] disabled:opacity-45"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isSubmitting || isProcessing || queue.length === 0 || isAtLimit}
                className="inline-flex items-center gap-2 rounded-[2px] bg-[#f0eae0] px-5 py-2.5 text-xs font-medium text-[#141210] transition-colors hover:bg-[#ffffff] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  {submittingProgress
                    ? `Yükleniyor (${submittingProgress.done}/${submittingProgress.total})...`
                    : queue.length > 1
                      ? viewMode === 'album'
                        ? `${queue.length} Fotoğrafı Albüme Ekle`
                        : `${queue.length} Fotoğrafı Ağaca As`
                      : viewMode === 'album'
                        ? 'Albüme Ekle'
                        : 'Ağaca As'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
