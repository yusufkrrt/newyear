'use client';

import React, { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { BLUEPRINT_LIMITS, PhotoOrnament, validateTreeName } from '@/lib/ornamentValidation';

interface GalleryDrawerProps {
  open: boolean;
  treeName: string;
  ornaments: PhotoOrnament[];
  readOnly: boolean;
  onClose: () => void;
  onSelectOrnament: (ornamentId: string) => void;
  onOpenAddPhoto: () => void;
  onRenameTree: (newName: string) => Promise<void>;
}

export default function GalleryDrawer({
  open,
  treeName,
  ornaments,
  readOnly,
  onClose,
  onSelectOrnament,
  onOpenAddPhoto,
  onRenameTree,
}: GalleryDrawerProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(treeName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

  if (!open) return null;

  const handleSaveTreeName = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateTreeName(draftName);
    if (!check.valid) {
      setNameError(check.error || 'Geçersiz başlık.');
      return;
    }
    setSavingName(true);
    setNameError(null);
    try {
      await onRenameTree(draftName);
      setEditingName(false);
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Başlık güncellenemedi.');
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#0d0c0b]/70 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-[#ebe4d6]/14 bg-[#171513] text-[#f3eee4]"
        role="dialog"
        aria-modal="true"
        aria-label="Fotoğraflar dizini"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#ebe4d6]/12 px-6 py-5">
          <div className="min-w-0 flex-1">
            {!readOnly && editingName ? (
              <form onSubmit={handleSaveTreeName} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.TREE_NAME_MAX}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full border-b border-[#f0eae0] bg-transparent py-1 font-serif text-xl text-[#f5f0e7] focus:outline-none"
                    aria-label="Koleksiyon adı"
                  />
                  <button
                    type="submit"
                    disabled={savingName}
                    className="rounded-[2px] bg-[#f0eae0] p-1.5 text-[#141210]"
                    aria-label="Başlığı kaydet"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </div>
                {nameError && <p className="text-xs text-[#e8c6c8]">{nameError}</p>}
              </form>
            ) : (
              <div className="flex items-baseline gap-2">
                <h2 className="truncate font-serif text-2xl font-normal text-[#f5f0e7]">
                  {treeName}
                </h2>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftName(treeName);
                      setNameError(null);
                      setEditingName(true);
                    }}
                    className="p-1 text-[#857c70] transition-colors hover:text-[#f3eee4]"
                    aria-label="Koleksiyon adını düzenle"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
            <p className="mt-1 tabular-nums text-xs text-[#8c8378]">
              {ornaments.length} / {BLUEPRINT_LIMITS.MAX_ORNAMENTS_PER_TREE} fotoğraf
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#9d9488] transition-colors hover:text-[#f3eee4]"
            aria-label="Galeriyi kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {ornaments.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-serif text-xl text-[#f3eee4]">Henüz fotoğraf eklenmemiş</p>
              <p className="mt-2 text-xs leading-relaxed text-[#9d9488]">
                {readOnly
                  ? 'Bu koleksiyonda henüz sergilenen bir fotoğraf yok.'
                  : 'İlk fotoğrafınızı ekleyerek ağacınızı veya albümünüzü oluşturmaya başlayın.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-6">
              {ornaments.map((orn, index) => (
                <button
                  key={orn.id}
                  type="button"
                  onClick={() => {
                    onSelectOrnament(orn.id);
                    onClose();
                  }}
                  className="group text-left focus:outline-none"
                >
                  <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden border border-[#ebe4d6]/12 bg-[#100e0d] p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={orn.imageDataUrl}
                      alt={orn.caption || 'Ağaç süsü'}
                      className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <p className="truncate font-serif text-sm text-[#e7e0d4] group-hover:text-[#ffffff]">
                      {orn.caption || 'İsimsiz anı'}
                    </p>
                    <span className="shrink-0 tabular-nums text-[11px] text-[#726a60]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {!readOnly && (
          <div className="border-t border-[#ebe4d6]/12 px-6 py-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAddPhoto();
              }}
              className="w-full rounded-[2px] bg-[#f0eae0] py-2.5 text-xs font-medium text-[#141210] transition-colors hover:bg-[#ffffff]"
            >
              Yeni Fotoğraf Ekle
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
