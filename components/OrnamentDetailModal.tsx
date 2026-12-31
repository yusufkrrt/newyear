'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Mail, Pencil, X } from 'lucide-react';
import { getAdjacentOrnamentId } from '@/lib/archiveHelpers';
import { BLUEPRINT_LIMITS, FrameStyle, PhotoOrnament } from '@/lib/ornamentValidation';
import FramedPhotoDisplay, { getFrameStyleLabel } from './FramedPhotoDisplay';

interface OrnamentDetailModalProps {
  ornament: PhotoOrnament | null;
  ornaments: PhotoOrnament[];
  canEdit: boolean;
  canReposition?: boolean;
  ownerDisplayName?: string;
  onClose: () => void;
  onNavigate?: (ornamentId: string) => void;
  onOpenPostcard?: (ornament: PhotoOrnament) => void;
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
  ornaments,
  canEdit,
  canReposition = true,
  ownerDisplayName,
  onClose,
  onNavigate,
  onOpenPostcard,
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

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const currentIndex = ornaments.findIndex((item) => item.id === ornament.id);
  const hasMultiple = ornaments.length > 1 && Boolean(onNavigate);

  const goPrev = () => {
    if (!onNavigate) return;
    const prevId = getAdjacentOrnamentId(ornaments, ornament.id, -1);
    if (prevId) onNavigate(prevId);
  };

  const goNext = () => {
    if (!onNavigate) return;
    const nextId = getAdjacentOrnamentId(ornaments, ornament.id, 1);
    if (nextId) onNavigate(nextId);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isEditing) {
          setIsEditing(false);
          setConfirmDelete(false);
        } else {
          onClose();
        }
        return;
      }
      if (!isEditing && hasMultiple && onNavigate) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const prevId = getAdjacentOrnamentId(ornaments, ornament.id, -1);
          if (prevId) onNavigate(prevId);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          const nextId = getAdjacentOrnamentId(ornaments, ornament.id, 1);
          if (nextId) onNavigate(nextId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isEditing, hasMultiple, onNavigate, ornaments, ornament.id, onClose]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isEditing || !hasMultiple || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || isEditing || !hasMultiple || e.changedTouches.length !== 1) return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      if (dx < 0) {
        goNext();
      } else {
        goPrev();
      }
    }
  };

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

  // 1. Default Enlarged Photo Lightbox View (click photo -> enlarges cleanly with swipe/arrow nav + top-right Edit button)
  if (!isEditing || !canEdit) {
    return (
      <div
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b0a09]/92 p-4 sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-label={caption || 'Büyütülmüş fotoğraf önizlemesi'}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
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

        {/* Left / Right navigation arrows for desktop & tap on mobile */}
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              className="fixed left-2.5 top-1/2 z-50 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-[2px] border border-[#ebe4d6]/18 bg-[#171513]/85 text-[#e5ddd0] transition-colors hover:border-[#ebe4d6]/55 hover:text-[#ffffff] sm:left-6 sm:h-11 sm:w-11"
              aria-label="Önceki fotoğraf"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              className="fixed right-2.5 top-1/2 z-50 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-[2px] border border-[#ebe4d6]/18 bg-[#171513]/85 text-[#e5ddd0] transition-colors hover:border-[#ebe4d6]/55 hover:text-[#ffffff] sm:right-6 sm:h-11 sm:w-11"
              aria-label="Sonraki fotoğraf"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col items-center justify-center px-8 sm:px-14">
          <FramedPhotoDisplay
            imageDataUrl={ornament.imageDataUrl}
            caption={caption}
            frameStyle={frameStyle}
            showHanger={false}
            size="xl"
            alt={caption || 'Çerçeveli yılbaşı fotoğrafı'}
            topRightAction={
              canEdit ? (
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

          {/* Quiet caption, contributor attribution, counter & postcard shortcut */}
          <div className="mt-4 flex max-w-xl flex-col items-center px-2 text-center">
            {frameStyle !== 'polaroid' && caption && (
              <p className="font-serif text-lg italic text-[#f5f0e7] sm:text-xl">{caption}</p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#9d9488]">
              {hasMultiple && currentIndex >= 0 && (
                <span className="tabular-nums text-[#d8cfc2]">
                  {currentIndex + 1} / {ornaments.length}
                </span>
              )}
              <span>{getFrameStyleLabel(frameStyle)}</span>
              {ornament.contributorName && (
                <span className="text-[#c4b49a]">Ekleyen: {ornament.contributorName}</span>
              )}
              {!canEdit && ownerDisplayName && !ornament.contributorName && (
                <span>{ownerDisplayName} · Salt okunur</span>
              )}
              {onOpenPostcard && (
                <button
                  type="button"
                  onClick={() => onOpenPostcard(ornament)}
                  className="inline-flex items-center gap-1 border-b border-[#ebe4d6]/35 pb-0.5 text-[#f0eae0] transition-colors hover:border-[#f0eae0] hover:text-[#ffffff]"
                >
                  <Mail className="h-3 w-3" />
                  <span>Kartpostal Yap</span>
                </button>
              )}
            </div>
            {hasMultiple && (
              <p className="mt-1.5 text-[11px] text-[#787066] sm:hidden">
                Diğer anılar için sola veya sağa kaydırın
              </p>
            )}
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
              <h2
                id="ornament-edit-title"
                className="font-serif text-xl font-normal text-[#f5f0e7] sm:text-2xl"
              >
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
              showHanger={canReposition}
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
                    {canReposition && (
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
