'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Share2, TreePine, X } from 'lucide-react';
import { PhotoOrnament } from '@/lib/ornamentValidation';
import {
  buildPostcardFilename,
  POSTCARD_THEMES,
  PostcardThemeId,
  renderPostcardToCanvas,
} from '@/lib/postcardRenderer';

interface PostcardModalProps {
  open: boolean;
  year: number;
  treeName: string;
  ornaments: PhotoOrnament[];
  initialOrnamentId?: string | null;
  treeSnapshotUrl?: string | null;
  defaultSignature?: string;
  onClose: () => void;
}

const THEME_LIST: PostcardThemeId[] = ['parchment', 'midnight-pine', 'burgundy-velvet'];

export default function PostcardModal({
  open,
  year,
  treeName,
  ornaments,
  initialOrnamentId = null,
  treeSnapshotUrl = null,
  defaultSignature = '',
  onClose,
}: PostcardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [selectedSource, setSelectedSource] = useState<'tree' | string>(() => {
    if (initialOrnamentId) return initialOrnamentId;
    if (treeSnapshotUrl) return 'tree';
    return ornaments[0]?.id ?? 'tree';
  });
  const [theme, setTheme] = useState<PostcardThemeId>('parchment');
  const [title, setTitle] = useState(`Mutlu Yıllar, ${year}`);
  const [message, setMessage] = useState(
    'Yeni yılın sıcak anılarla, huzurla ve sevdiklerinle dolsun.',
  );
  const [signature, setSignature] = useState(defaultSignature ? `— ${defaultSignature}` : `— ${treeName}`);
  const [rendering, setRendering] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Sync defaults when modal opens with a specific photo or year
  const prevOpenRef = useRef(false);
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      setTitle(`Mutlu Yıllar, ${year}`);
      if (initialOrnamentId) {
        const picked = ornaments.find((o) => o.id === initialOrnamentId);
        setSelectedSource(initialOrnamentId);
        if (picked?.caption) {
          setMessage(picked.caption);
        } else {
          setMessage('Yeni yılın sıcak anılarla, huzurla ve sevdiklerinle dolsun.');
        }
      } else if (treeSnapshotUrl) {
        setSelectedSource('tree');
        setMessage('Yeni yılın sıcak anılarla, huzurla ve sevdiklerinle dolsun.');
      } else if (ornaments[0]) {
        setSelectedSource(ornaments[0].id);
      }
      setSignature(defaultSignature ? `— ${defaultSignature}` : `— ${treeName}`);
      setShareFeedback(null);
    }
    prevOpenRef.current = open;
  }, [open, initialOrnamentId, treeSnapshotUrl, year, treeName, defaultSignature, ornaments]);

  const activeImageUrl =
    selectedSource === 'tree'
      ? treeSnapshotUrl || ornaments[0]?.imageDataUrl || ''
      : ornaments.find((o) => o.id === selectedSource)?.imageDataUrl ||
        treeSnapshotUrl ||
        ornaments[0]?.imageDataUrl ||
        '';

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    let cancelled = false;
    setRendering(true);
    void renderPostcardToCanvas(canvasRef.current, {
      imageUrl: activeImageUrl,
      title,
      message,
      signature,
      year,
      theme,
    }).finally(() => {
      if (!cancelled) setRendering(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, activeImageUrl, title, message, signature, year, theme]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setDownloading(true);
    setShareFeedback(null);
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = buildPostcardFilename(year, theme);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setShareFeedback('Kartpostal PNG olarak indirildi.');
    } catch {
      setShareFeedback('Kartpostal indirilirken bir sorun oluştu.');
    } finally {
      setDownloading(false);
    }
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof navigator === 'undefined' || !navigator.share) {
      handleDownloadPng();
      return;
    }
    setShareFeedback(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      );
      if (!blob) {
        handleDownloadPng();
        return;
      }
      const file = new File([blob], buildPostcardFilename(year, theme), { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title,
          text: message,
          files: [file],
        });
      } else {
        handleDownloadPng();
      }
    } catch {
      // User cancelled share sheet or browser does not support file sharing
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0a09]/90 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="postcard-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[94dvh] w-full max-w-4xl overflow-y-auto rounded-[2px] border border-[#ebe4d6]/16 bg-[#171513] text-[#f3eee4] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#ebe4d6]/12 px-5 py-4 sm:px-6">
          <div>
            <h2
              id="postcard-modal-title"
              className="font-serif text-2xl font-normal text-[#f5f0e7]"
            >
              Yılbaşı Kartpostalı
            </h2>
            <p className="mt-0.5 text-xs text-[#9d9488]">
              {year} arşivinizden seçtiğiniz anıyı veya 3D ağacınızı hatıra kartpostalı olarak indirin.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#9d9488] transition-colors hover:text-[#f3eee4]"
            aria-label="Kartpostal stüdyosunu kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1fr]">
          {/* Live High-Res Postcard Canvas Preview */}
          <div className="flex flex-col items-center justify-center border-b border-[#ebe4d6]/12 bg-[#110f0e] p-5 sm:p-7 md:border-b-0 md:border-r">
            <div className="relative w-full max-w-[330px] shadow-[0_24px_55px_rgba(0,0,0,0.55)]">
              <canvas
                ref={canvasRef}
                data-testid="postcard-preview-canvas"
                className="block h-auto w-full rounded-[1px]"
              />
              {rendering && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#110f0e]/40">
                  <Loader2 className="h-5 w-5 animate-spin text-[#f0eae0]" />
                </div>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-col justify-between gap-6 p-5 sm:p-6">
            <div className="space-y-5">
              {/* Theme selector */}
              <div>
                <span className="block text-xs text-[#9d9488]">Kartpostal Teması</span>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {THEME_LIST.map((themeId) => {
                    const spec = POSTCARD_THEMES[themeId];
                    const active = theme === themeId;
                    return (
                      <button
                        key={themeId}
                        type="button"
                        onClick={() => setTheme(themeId)}
                        className={`rounded-[2px] border px-2.5 py-2 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[#f0eae0] bg-[#f0eae0] text-[#141210]'
                            : 'border-[#ebe4d6]/16 bg-transparent text-[#c8bfb2] hover:border-[#ebe4d6]/45 hover:text-[#f5f0e7]'
                        }`}
                      >
                        {spec.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Photo / 3D Tree Source Picker */}
              <div>
                <span className="block text-xs text-[#9d9488]">Kartpostal Görseli</span>
                <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1">
                  {treeSnapshotUrl && (
                    <button
                      type="button"
                      onClick={() => setSelectedSource('tree')}
                      className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-[2px] border text-[10px] transition-colors ${
                        selectedSource === 'tree'
                          ? 'border-[#f0eae0] bg-[#f0eae0]/15 text-[#f5f0e7]'
                          : 'border-[#ebe4d6]/18 bg-[#12100f] text-[#9d9488] hover:border-[#ebe4d6]/45'
                      }`}
                      aria-label="3D Ağaç görüntüsünü seç"
                    >
                      <TreePine className="h-4 w-4" />
                      <span>3D Ağaç</span>
                    </button>
                  )}

                  {ornaments.map((orn) => (
                    <button
                      key={orn.id}
                      type="button"
                      onClick={() => setSelectedSource(orn.id)}
                      className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-[2px] border bg-[#100e0d] transition-colors ${
                        selectedSource === orn.id
                          ? 'border-[#f0eae0] ring-1 ring-[#f0eae0]'
                          : 'border-[#ebe4d6]/16 opacity-75 hover:opacity-100'
                      }`}
                      aria-label={`${orn.caption || 'Fotoğraf'} görselini kartpostala koy`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={orn.imageDataUrl}
                        alt={orn.caption || 'Kartpostal seçeneği'}
                        className="h-full w-full object-contain"
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Greeting Title */}
              <div>
                <label htmlFor="postcard-title-input" className="block text-xs text-[#9d9488]">
                  Başlık
                </label>
                <input
                  id="postcard-title-input"
                  type="text"
                  maxLength={42}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1.5 w-full border-b border-[#ebe4d6]/22 bg-transparent py-1.5 text-sm text-[#f5f0e7] focus:border-[#f3eee4] focus:outline-none"
                />
              </div>

              {/* Wish Message */}
              <div>
                <label htmlFor="postcard-message-input" className="block text-xs text-[#9d9488]">
                  Yeni Yıl Mesajı
                </label>
                <textarea
                  id="postcard-message-input"
                  rows={2}
                  maxLength={140}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="mt-1.5 w-full resize-none border-b border-[#ebe4d6]/22 bg-transparent py-1.5 text-sm text-[#f5f0e7] focus:border-[#f3eee4] focus:outline-none"
                />
              </div>

              {/* Signature */}
              <div>
                <label htmlFor="postcard-signature-input" className="block text-xs text-[#9d9488]">
                  İmza
                </label>
                <input
                  id="postcard-signature-input"
                  type="text"
                  maxLength={42}
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder="— Adınız veya Aileniz"
                  className="mt-1.5 w-full border-b border-[#ebe4d6]/22 bg-transparent py-1.5 text-sm text-[#f5f0e7] placeholder-[#6e665c] focus:border-[#f3eee4] focus:outline-none"
                />
              </div>

              {shareFeedback && (
                <p className="border-l-2 border-[#6d876a] pl-3 text-xs text-[#d0dfd0]">
                  {shareFeedback}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#ebe4d6]/12 pt-4">
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#ebe4d6]/26 px-4 py-2 text-xs font-medium text-[#e5ddd0] transition-colors hover:border-[#f0eae0] hover:text-[#ffffff]"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Paylaş</span>
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f0eae0] px-5 py-2 text-xs font-medium text-[#141210] transition-colors hover:bg-[#ffffff]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>PNG İndir</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
