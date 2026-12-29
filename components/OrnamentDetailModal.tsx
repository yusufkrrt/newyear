'use client';

import React, { useState } from 'react';
import { Loader2, X } from 'lucide-react';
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
  const [caption, setCaption] = useState(ornament.caption);
  const [frameStyle, setFrameStyle] = useState<FrameStyle>(ornament.frameStyle);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onUpdate(ornament.id, { caption, frameStyle });
      onClose();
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0c0b]/86 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ornament-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-[2px] border border-[#ebe4d6]/16 bg-[#171513] text-[#f3eee4] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ebe4d6]/12 px-6 py-4">
          <div>
            <h2 id="ornament-detail-title" className="font-serif text-2xl font-normal text-[#f5f0e7]">
              {readOnly ? 'Paylaşılan Hatıra' : 'Çerçeveli Hatıra'}
            </h2>
            <p className="text-xs text-[#9d9488]">
              {readOnly && ownerDisplayName
                ? `${ownerDisplayName} · ${getFrameStyleLabel(frameStyle)} · Salt okunur`
                : getFrameStyleLabel(frameStyle)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#9d9488] transition-colors hover:text-[#f3eee4]"
            aria-label="Anı penceresini kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1.08fr_1fr]">
          {/* Framed photo exhibition surface */}
          <div className="flex items-center justify-center border-b border-[#ebe4d6]/12 bg-[#12100f] px-6 py-8 md:border-b-0 md:border-r">
            <FramedPhotoDisplay
              imageDataUrl={ornament.imageDataUrl}
              caption={caption}
              frameStyle={frameStyle}
              showHanger={showMoveBranch}
              size="lg"
              alt={caption || 'Çerçeveli yılbaşı fotoğrafı'}
            />
          </div>

          {/* Right editorial details / controls */}
          <div className="flex flex-col justify-between p-6">
            {readOnly ? (
              <div className="flex h-full flex-col justify-between">
                <div>
                  <p className="text-xs text-[#8c8378]">Anı Notu</p>
                  <p className="mt-2 font-serif text-xl italic leading-relaxed text-[#f5f0e7]">
                    {ornament.caption || 'Bu fotoğraf için bir not eklenmemiş.'}
                  </p>
                </div>
                <div className="mt-8 border-t border-[#ebe4d6]/12 pt-4 text-right">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-[2px] border border-[#ebe4d6]/25 px-5 py-2 text-xs font-medium text-[#f3eee4] transition-colors hover:border-[#f3eee4]"
                  >
                    Kapat
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSave} className="flex h-full flex-col justify-between gap-6">
                <div className="space-y-6">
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
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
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
                    <p className="border-l-2 border-[#9c3239] pl-3 text-xs text-[#e8c6c8]">
                      {error}
                    </p>
                  )}
                </div>

                <div className="space-y-3 border-t border-[#ebe4d6]/12 pt-4">
                  <div className="flex items-center justify-between gap-2">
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
