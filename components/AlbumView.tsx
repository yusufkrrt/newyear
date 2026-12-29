'use client';

import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  FrameStyle,
  PhotoOrnament,
  validateTreeName,
} from '@/lib/ornamentValidation';
import FramedPhotoDisplay, { getFrameStyleLabel } from './FramedPhotoDisplay';

interface AlbumViewProps {
  treeName: string;
  ornaments: PhotoOrnament[];
  readOnly: boolean;
  isGuestPreview: boolean;
  sharedOwnerInfo?: { ownerName: string; groupName: string } | null;
  onSelectOrnament: (ornamentId: string) => void;
  onOpenAddPhoto: () => void;
  onRenameTree: (newName: string) => Promise<void>;
}

const FRAME_FILTER_OPTIONS: { id: 'all' | FrameStyle; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'gold', label: 'Pirinç' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'ruby', label: 'Bordo' },
  { id: 'frost', label: 'Gümüş' },
];

function formatFolio(index: number): string {
  return String(index + 1).padStart(2, '0');
}

export default function AlbumView({
  treeName,
  ornaments,
  readOnly,
  isGuestPreview,
  sharedOwnerInfo,
  onSelectOrnament,
  onOpenAddPhoto,
  onRenameTree,
}: AlbumViewProps) {
  const [layoutMode, setLayoutMode] = useState<'book' | 'grid'>('book');
  const [frameFilter, setFrameFilter] = useState<'all' | FrameStyle>('all');
  const [spreadIndex, setSpreadIndex] = useState(0);

  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(treeName);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [savingTitle, setSavingTitle] = useState(false);

  const filteredOrnaments = useMemo(() => {
    if (frameFilter === 'all') return ornaments;
    return ornaments.filter((o) => o.frameStyle === frameFilter);
  }, [ornaments, frameFilter]);

  const totalSpreads = Math.max(1, Math.ceil(filteredOrnaments.length / 2));
  const safeSpreadIndex = Math.min(spreadIndex, totalSpreads - 1);
  const leftOrnament = filteredOrnaments[safeSpreadIndex * 2] ?? null;
  const rightOrnament = filteredOrnaments[safeSpreadIndex * 2 + 1] ?? null;

  const handleSaveTitle = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateTreeName(draftTitle);
    if (!check.valid) {
      setTitleError(check.error || 'Geçersiz albüm adı.');
      return;
    }
    setSavingTitle(true);
    setTitleError(null);
    try {
      await onRenameTree(draftTitle);
      setEditingTitle(false);
    } catch (err) {
      setTitleError(err instanceof Error ? err.message : 'Albüm adı güncellenemedi.');
    } finally {
      setSavingTitle(false);
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-[#f4efe6] pb-16 pt-20 text-[#1b1815]">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        {/* Editorial Monograph Header */}
        <header className="border-b border-[#1b1815]/14 pb-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="font-serif text-sm italic text-[#6d6459]">
                {sharedOwnerInfo
                  ? `${sharedOwnerInfo.ownerName} · ${sharedOwnerInfo.groupName} (Salt okunur)`
                  : isGuestPreview
                    ? 'Önizleme Arşivi · Yılbaşı Fotoğraf Albümü'
                    : 'Kişisel Kış Arşivi · Yalnızca size ve onaylı davetlilerinize özel'}
              </p>

              {!readOnly && editingTitle ? (
                <form onSubmit={handleSaveTitle} className="mt-1.5 flex max-w-md items-center gap-2">
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.TREE_NAME_MAX}
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="w-full border-b border-[#1b1815] bg-transparent py-1 font-serif text-3xl text-[#1b1815] focus:outline-none"
                    aria-label="Albüm başlığı"
                  />
                  <button
                    type="submit"
                    disabled={savingTitle}
                    className="rounded-[2px] bg-[#1b1815] p-1.5 text-[#f4efe6]"
                    aria-label="Başlığı kaydet"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  {titleError && <p className="text-xs text-[#8f2930]">{titleError}</p>}
                </form>
              ) : (
                <div className="mt-1 flex items-baseline gap-2.5">
                  <h1 className="font-serif text-3xl font-normal tracking-tight text-[#1b1815] sm:text-5xl">
                    {treeName}
                  </h1>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftTitle(treeName);
                        setTitleError(null);
                        setEditingTitle(true);
                      }}
                      className="p-1 text-[#8c8276] transition-colors hover:text-[#1b1815]"
                      aria-label="Albüm adını düzenle"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Quiet inline filter & layout strip */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <div className="flex items-center gap-3.5" role="group" aria-label="Çerçeve filtresi">
                {FRAME_FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setFrameFilter(opt.id);
                      setSpreadIndex(0);
                    }}
                    className={`whitespace-nowrap pb-1 font-medium transition-colors ${
                      frameFilter === opt.id
                        ? 'border-b border-[#1b1815] text-[#1b1815]'
                        : 'border-b border-transparent text-[#7a7065] hover:text-[#1b1815]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <span className="h-3 w-px bg-[#1b1815]/16" aria-hidden="true" />

              <div className="flex items-center gap-3" role="group" aria-label="Albüm düzeni">
                <button
                  type="button"
                  onClick={() => setLayoutMode('book')}
                  className={`whitespace-nowrap pb-1 font-medium transition-colors ${
                    layoutMode === 'book'
                      ? 'border-b border-[#1b1815] text-[#1b1815]'
                      : 'border-b border-transparent text-[#7a7065] hover:text-[#1b1815]'
                  }`}
                >
                  Kitapçık
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('grid')}
                  className={`whitespace-nowrap pb-1 font-medium transition-colors ${
                    layoutMode === 'grid'
                      ? 'border-b border-[#1b1815] text-[#1b1815]'
                      : 'border-b border-transparent text-[#7a7065] hover:text-[#1b1815]'
                  }`}
                >
                  Galeri
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Empty State */}
        {filteredOrnaments.length === 0 ? (
          <div className="mx-auto mt-16 max-w-md py-12 text-center">
            <h2 className="font-serif text-2xl font-normal text-[#1b1815]">
              {ornaments.length === 0
                ? 'Albümünüz henüz boş'
                : 'Bu çerçeve türünde fotoğraf bulunamadı'}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#6d6459]">
              {ornaments.length === 0
                ? readOnly
                  ? 'Bu koleksiyonda henüz sergilenen bir fotoğraf yok.'
                  : 'İlk fotoğrafınızı ekleyin; hem bu arşiv albümünde hem de 3D yılbaşı ağacınızda yerini alsın.'
                : 'Tüm fotoğraflarınızı görmek için Tümü sekmesine geçebilirsiniz.'}
            </p>
            {ornaments.length === 0 && !readOnly && (
              <button
                type="button"
                onClick={onOpenAddPhoto}
                className="mt-6 rounded-[2px] bg-[#1b1815] px-5 py-2.5 text-xs font-medium text-[#f4efe6] transition-colors hover:bg-[#312c26]"
              >
                İlk Fotoğrafı Ekle
              </button>
            )}
          </div>
        ) : layoutMode === 'book' ? (
          /* Archival Paper Two-Page Monograph Spread — clean, un-nested, museum-grade */
          <section className="mt-8">
            <div className="relative grid grid-cols-1 border border-[#1b1815]/14 bg-[#fbf8f2] shadow-[0_24px_60px_rgba(27,24,21,0.08)] md:grid-cols-2">
              {/* Subtle center folio crease on desktop */}
              <div
                className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-px -translate-x-1/2 bg-[#1b1815]/14 md:block"
                aria-hidden="true"
              />

              {/* Left Folio */}
              <div className="flex min-h-[420px] flex-col justify-between border-b border-[#1b1815]/12 p-7 sm:p-12 md:min-h-[510px] md:border-b-0">
                <div className="flex items-center justify-between text-xs text-[#8c8276]">
                  <span className="tabular-nums">{formatFolio(safeSpreadIndex * 2)}</span>
                  <span className="font-serif italic">
                    {leftOrnament ? getFrameStyleLabel(leftOrnament.frameStyle) : ''}
                  </span>
                </div>

                {leftOrnament && (
                  <button
                    type="button"
                    onClick={() => onSelectOrnament(leftOrnament.id)}
                    className="group my-6 flex flex-col items-center text-center focus:outline-none"
                    aria-label={`${leftOrnament.caption || 'Fotoğraf'} detayını çerçevesiyle aç`}
                  >
                    <div className="w-full transition-transform duration-300 group-hover:-translate-y-1">
                      <FramedPhotoDisplay
                        imageDataUrl={leftOrnament.imageDataUrl}
                        caption={leftOrnament.caption}
                        frameStyle={leftOrnament.frameStyle}
                        size="md"
                        alt={leftOrnament.caption || 'Albüm fotoğrafı'}
                      />
                    </div>
                  </button>
                )}

                <div className="border-t border-[#1b1815]/10 pt-3 text-center">
                  <p className="font-serif text-base text-[#1b1815]">
                    {leftOrnament?.frameStyle === 'polaroid'
                      ? `Levha ${formatFolio(safeSpreadIndex * 2)} · Anlık baskı`
                      : leftOrnament?.caption || 'Kış hatırası'}
                  </p>
                </div>
              </div>

              {/* Right Folio */}
              <div className="flex min-h-[420px] flex-col justify-between p-7 sm:p-12 md:min-h-[510px]">
                <div className="flex items-center justify-between text-xs text-[#8c8276]">
                  <span className="font-serif italic">
                    {rightOrnament ? getFrameStyleLabel(rightOrnament.frameStyle) : 'Son sayfa'}
                  </span>
                  <span className="tabular-nums">{formatFolio(safeSpreadIndex * 2 + 1)}</span>
                </div>

                {rightOrnament ? (
                  <button
                    type="button"
                    onClick={() => onSelectOrnament(rightOrnament.id)}
                    className="group my-6 flex flex-col items-center text-center focus:outline-none"
                    aria-label={`${rightOrnament.caption || 'Fotoğraf'} detayını çerçevesiyle aç`}
                  >
                    <div className="w-full transition-transform duration-300 group-hover:-translate-y-1">
                      <FramedPhotoDisplay
                        imageDataUrl={rightOrnament.imageDataUrl}
                        caption={rightOrnament.caption}
                        frameStyle={rightOrnament.frameStyle}
                        size="md"
                        alt={rightOrnament.caption || 'Albüm fotoğrafı'}
                      />
                    </div>
                  </button>
                ) : (
                  <div className="my-6 flex flex-1 flex-col items-center justify-center text-center">
                    <p className="font-serif text-xl italic text-[#7a7065]">
                      Yeni bir anı için ayrılmış sayfa
                    </p>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={onOpenAddPhoto}
                        className="mt-4 border-b border-[#1b1815]/50 pb-0.5 text-xs font-medium text-[#1b1815] transition-colors hover:border-[#1b1815]"
                      >
                        Fotoğraf ekle
                      </button>
                    )}
                  </div>
                )}

                <div className="border-t border-[#1b1815]/10 pt-3 text-center">
                  <p className="font-serif text-base text-[#1b1815]">
                    {rightOrnament
                      ? rightOrnament.frameStyle === 'polaroid'
                        ? `Levha ${formatFolio(safeSpreadIndex * 2 + 1)} · Anlık baskı`
                        : rightOrnament.caption || 'Kış hatırası'
                      : '—'}
                  </p>
                </div>
              </div>
            </div>

            {/* Quiet Folio Pagination */}
            <div className="mt-6 flex items-center justify-between text-xs text-[#6d6459]">
              <button
                type="button"
                disabled={safeSpreadIndex === 0}
                onClick={() => setSpreadIndex((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1.5 py-1 font-medium text-[#1b1815] transition-opacity hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Önceki yaprak</span>
              </button>

              <span className="tabular-nums">
                Sayfa {safeSpreadIndex + 1} / {totalSpreads} · {filteredOrnaments.length} fotoğraf
              </span>

              <button
                type="button"
                disabled={safeSpreadIndex >= totalSpreads - 1}
                onClick={() => setSpreadIndex((p) => Math.min(totalSpreads - 1, p + 1))}
                className="inline-flex items-center gap-1.5 py-1 font-medium text-[#1b1815] transition-opacity hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <span>Sonraki yaprak</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        ) : (
          /* Editorial Exhibition Grid — zero boxed cards, frames breathe directly on warm cotton paper */
          <section className="mt-10 grid grid-cols-1 gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {filteredOrnaments.map((orn, index) => (
              <button
                key={orn.id}
                type="button"
                onClick={() => onSelectOrnament(orn.id)}
                className="group flex flex-col items-center text-center focus:outline-none"
                aria-label={`${orn.caption || 'Fotoğraf'} çerçeveli önizlemeyi aç`}
              >
                <div className="w-full transition-transform duration-300 group-hover:-translate-y-1">
                  <FramedPhotoDisplay
                    imageDataUrl={orn.imageDataUrl}
                    caption={orn.caption}
                    frameStyle={orn.frameStyle}
                    size="md"
                    alt={orn.caption || 'Albüm fotoğrafı'}
                  />
                </div>
                <div className="mt-4 flex w-full max-w-[270px] items-baseline justify-between border-t border-[#1b1815]/12 pt-2.5 text-left">
                  <p className="truncate font-serif text-base text-[#1b1815]">
                    {orn.caption || 'Kış hatırası'}
                  </p>
                  <span className="ml-3 shrink-0 tabular-nums text-[11px] text-[#8c8276]">
                    {formatFolio(index)}
                  </span>
                </div>
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
