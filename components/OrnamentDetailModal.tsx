'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, Pencil, X } from 'lucide-react';
import { BLUEPRINT_LIMITS, FrameStyle, PhotoOrnament } from '@/lib/ornamentValidation';
import FramedPhotoDisplay, { getFrameStyleLabel } from './FramedPhotoDisplay';

interface OrnamentDetailModalProps {
  ornament: PhotoOrnament | null;
  readOnly: boolean;
  showMoveBranch?: boolean;
  ownerDisplayName?: string;
  onClose: () => void;
  onUpdate: (ornamentId: string, details: { caption: string; frameStyle: FrameStyle }) => Promise<void>;
  onReposition: (ornamentId: string) => Promise<void>;
  onDelete: (ornamentId: string) => Promise<void>;
}

const FRAME_LABELS: { id: FrameStyle; label: string }[] = [
  { id: 'gold', label: 'Antik Pirinç' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'ruby', label: 'Bordo Kadife' },
  { id: 'frost', label: 'Eskitme Gümüş' },
];

export default function OrnamentDetailModal(props: OrnamentDetailModalProps) {
  if (!props.ornament) return null;
  return <OrnamentDetailContent key={props.ornament.id} {...props} ornament={props.ornament} />;
}

function OrnamentDetailContent({
  ornament,
  readOnly,
  showMoveBranch = true,
  ownerDisplayName,
  onClose,
  onUpdate,
  onReposition,
  onDelete,
}: Omit<OrnamentDetailModalProps, 'ornament'> & { ornament: PhotoOrnament }) {
  const [isEditing, setIsEditing] = useState(false);
  const [caption, setCaption] = useState(ornament.caption);
  const [frameStyle, setFrameStyle] = useState<FrameStyle>(ornament.frameStyle);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isEditing) {
          setIsEditing(false);
          setConfirmDelete(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isEditing, onClose]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onUpdate(ornament.id, { caption, frameStyle });
      setIsEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Değişiklikler kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async () => {
    setBusy(true);
    setError(null);
    try {
      await onReposition(ornament.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dal konumu değiştirilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await onDelete(ornament.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fotoğraf silinemedi.');
    } finally {
      setBusy(false);
    }
  };

  // 1. Default Enlarged Photo Lightbox View (click photo -> enlarges cleanly with top-right Edit button)
  if (!isEditing || readOnly) {
    return (
      <div
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b0a09]/92 p-4 sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-label={caption || 'Büyütülmüş fotoğraf önizlemesi'}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {/* Top-right lightbox close button */}
        <button
          type="button"
          onClick={onClose}
          className="fixed right-4 top-4 z-50 flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#ebe4d6]/18 bg-[#171513]/90 text-[#d8cfc2] transition-colors hover:border-[#ebe4d6]/50 hover:text-[#ffffff] sm:right-6 sm:top-6"
          aria-label="Fotoğrafı kapat"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col items-center justify-center">
          <FramedPhotoDisplay
            imageDataUrl={ornament.imageDataUrl}
            caption={caption}
            frameStyle={frameStyle}
            showHanger={false}
            size="xl"
            alt={caption || 'Çerçeveli yılbaşı fotoğrafı'}
            topRightAction={
              !readOnly ? (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setConfirmDelete(false);
                    setIsEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#ebe4d6]/30 bg-[#141210]/85 px-2.5 py-1.5 text-xs font-medium text-[#f5f0e7] shadow-md transition-colors hover:bg-[#f0eae0] hover:text-[#141210]"
                  aria-label="Fotoğrafı düzenle"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Düzenle</span>
                </button>
              ) : undefined
            }
          />

          {/* Quiet caption & metadata beneath the enlarged frame */}
          <div className="mt-4 max-w-xl px-2 text-center">
            {frameStyle !== 'polaroid' && caption && (
              <p className="font-serif text-lg italic text-[#f5f0e7] sm:text-xl">{caption}</p>
            )}
            <p className="mt-1 text-xs text-[#9d9488]">
              {readOnly && ownerDisplayName
                ? `${ownerDisplayName} · ${getFrameStyleLabel(frameStyle)} · Salt okunur`
                : getFrameStyleLabel(frameStyle)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 2. Editing View (entered only when clicking the top-right "Düzenle" button on the photo)
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0c0b]/88 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ornament-edit-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-[2px] border border-[#ebe4d6]/16 bg-[#171513] text-[#f3eee4] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ebe4d6]/12 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setCaption(ornament.caption);
                setFrameStyle(ornament.frameStyle);
                setConfirmDelete(false);
                setError(null);
                setIsEditing(false);
              }}
              className="inline-flex items-center gap-1 rounded-[2px] border border-[#ebe4d6]/16 px-2 py-1 text-xs text-[#c8bfb2] transition-colors hover:border-[#ebe4d6]/45 hover:text-[#f5f0e7]"
              aria-label="Fotoğraf görünümüne dön"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Geri</span>
            </button>
            <div>
              <h2 id="ornament-edit-title" className="font-serif text-xl font-normal text-[#f5f0e7] sm:text-2xl">
                Fotoğrafı Düzenle
              </h2>
              <p className="text-xs text-[#9d9488]">{getFrameStyleLabel(frameStyle)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#9d9488] transition-colors hover:text-[#f3eee4]"
            aria-label="Düzenleme penceresini kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1fr]">
          {/* Live framed preview */}
          <div className="flex items-center justify-center border-b border-[#ebe4d6]/12 bg-[#12100f] px-5 py-6 md:border-b-0 md:border-r">
            <FramedPhotoDisplay
              imageDataUrl={ornament.imageDataUrl}
              caption={caption}
              frameStyle={frameStyle}
              showHanger={showMoveBranch}
              size="md"
              alt={caption || 'Çerçeveli yılbaşı fotoğrafı'}
            />
          </div>

          {/* Edit form */}
          <div className="flex flex-col justify-between p-5 sm:p-6">
            <form onSubmit={handleSave} className="flex h-full flex-col justify-between gap-6">
              <div className="space-y-5">
                <div>
                  <label htmlFor="edit-ornament-caption" className="block text-xs text-[#9d9488]">
                    Anı Notu
                  </label>
                  <input
                    id="edit-ornament-caption"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.CAPTION_MAX}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Kısa bir kış notu yazın..."
                    className="mt-1.5 w-full border-b border-[#ebe4d6]/22 bg-transparent py-2 text-sm text-[#f5f0e7] placeholder-[#6e665c] focus:border-[#f3eee4] focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block text-xs text-[#9d9488]">Çerçeve</span>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {FRAME_LABELS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setFrameStyle(item.id)}
                        className={`rounded-[2px] border px-3 py-2 text-left text-xs font-medium transition-colors ${
                          frameStyle === item.id
                            ? 'border-[#f0eae0] bg-[#f0eae0] text-[#141210]'
                            : 'border-[#ebe4d6]/15 bg-transparent text-[#c8bfb2] hover:border-[#ebe4d6]/40 hover:text-[#f3eee4]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {error && (
                  <p className="border-l-2 border-[#9c3239] pl-3 text-xs text-[#e8c6c8]">{error}</p>
                )}
              </div>

              <div className="space-y-3 border-t border-[#ebe4d6]/12 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-4 text-xs">
                    {showMoveBranch && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleMove}
                        className="border-b border-transparent pb-0.5 text-[#c8bfb2] transition-colors hover:border-[#f3eee4] hover:text-[#f3eee4]"
                      >
                        Dal Değiştir
                      </button>
                    )}

                    {!confirmDelete ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDelete(true)}
                        className="border-b border-transparent pb-0.5 text-[#d19599] transition-colors hover:border-[#d19599]"
                      >
                        Kaldır
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleDelete}
                        className="rounded-[2px] bg-[#7f252c] px-2.5 py-1 text-xs font-medium text-[#fdf7f2] transition-colors hover:bg-[#962d35]"
                      >
                        Silmeyi Onayla
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f0eae0] px-5 py-2 text-xs font-medium text-[#141210] transition-colors hover:bg-[#ffffff]"
                  >
                    {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Kaydet</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
