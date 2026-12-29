'use client';

import React from 'react';
import { FrameStyle } from '@/lib/ornamentValidation';

interface FramedPhotoDisplayProps {
  imageDataUrl: string;
  caption?: string;
  frameStyle: FrameStyle;
  showHanger?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  alt?: string;
  topRightAction?: React.ReactNode;
}

const FRAME_METADATA: Record<
  FrameStyle,
  {
    label: string;
    outerClass: string;
    matClass: string;
    photoRingClass: string;
    hangerRingClass: string;
    ribbonClass: string;
    plaqueTextClass: string;
    isPolaroid?: boolean;
  }
> = {
  gold: {
    label: 'Antik Pirinç',
    outerClass:
      'bg-gradient-to-br from-[#c9ae7d] via-[#92764a] to-[#5e492b] border border-[#dfc99e]/50 shadow-[0_18px_40px_rgba(12,9,6,0.34)]',
    matClass: 'bg-[#f4efe5] border border-[#8e744b]/35 shadow-inner',
    photoRingClass: 'border border-[#6f5732]/40',
    hangerRingClass: 'border-[#bfa26e]',
    ribbonClass: 'bg-[#7d242a]',
    plaqueTextClass: 'text-[#3a2d1d]',
  },
  polaroid: {
    label: 'Polaroid',
    outerClass:
      'bg-[#faf7f0] border border-[#dcd4c6] shadow-[0_16px_36px_rgba(12,9,6,0.22)]',
    matClass: 'bg-transparent',
    photoRingClass: 'border border-[#cfc7b8]',
    hangerRingClass: 'border-[#c5b9a5]',
    ribbonClass: 'bg-[#6b5d4d]',
    plaqueTextClass: 'text-[#38312a]',
    isPolaroid: true,
  },
  ruby: {
    label: 'Bordo Kadife',
    outerClass:
      'bg-gradient-to-br from-[#6f2329] via-[#4f161b] to-[#310d10] border border-[#9e494f]/40 shadow-[0_18px_40px_rgba(12,9,6,0.36)]',
    matClass: 'bg-[#f3ede2] border border-[#a88e60]/45 shadow-inner',
    photoRingClass: 'border border-[#641d23]/40',
    hangerRingClass: 'border-[#b79862]',
    ribbonClass: 'bg-[#8d7448]',
    plaqueTextClass: 'text-[#382a1e]',
  },
  frost: {
    label: 'Eskitme Gümüş',
    outerClass:
      'bg-gradient-to-br from-[#d3d5d1] via-[#9ea29c] to-[#6a6e69] border border-[#eceee9]/60 shadow-[0_18px_40px_rgba(12,9,6,0.3)]',
    matClass: 'bg-[#f5f4ef] border border-[#90948e]/40 shadow-inner',
    photoRingClass: 'border border-[#7c807a]/45',
    hangerRingClass: 'border-[#c5c7c2]',
    ribbonClass: 'bg-[#6c7571]',
    plaqueTextClass: 'text-[#313432]',
  },
};

export function getFrameStyleLabel(frameStyle: FrameStyle): string {
  return FRAME_METADATA[frameStyle].label;
}

export default function FramedPhotoDisplay({
  imageDataUrl,
  caption,
  frameStyle,
  showHanger = false,
  size = 'lg',
  alt = 'Çerçeveli yılbaşı anısı',
  topRightAction,
}: FramedPhotoDisplayProps) {
  const meta = FRAME_METADATA[frameStyle];

  const outerPadding =
    size === 'sm'
      ? meta.isPolaroid
        ? 'p-2 pb-5'
        : 'p-1.5'
      : size === 'md'
        ? meta.isPolaroid
          ? 'p-2.5 pb-7'
          : 'p-2'
        : size === 'xl'
          ? meta.isPolaroid
            ? 'p-3.5 pb-11 sm:p-4 sm:pb-12'
            : 'p-2.5 sm:p-3.5'
          : meta.isPolaroid
            ? 'p-3 pb-10'
            : 'p-2.5';

  const matPadding = meta.isPolaroid
    ? ''
    : size === 'sm'
      ? 'p-1'
      : size === 'md'
        ? 'p-1.5'
        : size === 'xl'
          ? 'p-2 sm:p-3'
          : 'p-2';

  const maxContainerClass =
    size === 'sm'
      ? 'max-w-[164px]'
      : size === 'md'
        ? 'max-w-[280px]'
        : size === 'xl'
          ? 'max-w-[min(92vw,580px)]'
          : 'max-w-[330px]';

  const imgBoundsClass =
    size === 'sm'
      ? 'max-h-[140px]'
      : size === 'md'
        ? 'max-h-[260px]'
        : size === 'xl'
          ? 'max-h-[68dvh]'
          : 'max-h-[300px]';

  return (
    <div className={`mx-auto flex w-fit flex-col items-center ${maxContainerClass}`}>
      {showHanger && (
        <div className="flex flex-col items-center" aria-hidden="true">
          <div className={`h-4 w-[1.5px] ${meta.ribbonClass} opacity-85 sm:h-5`} />
          <div className={`-mb-1.5 h-3.5 w-3.5 rounded-full border-[1.5px] ${meta.hangerRingClass}`} />
        </div>
      )}

      <div
        className={`relative max-w-full ${
          meta.isPolaroid ? 'rounded-[1px]' : 'rounded-[2px]'
        } ${outerPadding} ${meta.outerClass}`}
      >
        <div
          className={`relative overflow-hidden ${
            meta.isPolaroid ? '' : 'rounded-[1px]'
          } ${matPadding} ${meta.matClass}`}
        >
          <div
            className={`relative flex items-center justify-center overflow-hidden bg-[#141210] ${meta.photoRingClass}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageDataUrl}
              alt={alt}
              className={`block h-auto w-auto max-w-full object-contain ${imgBoundsClass}`}
            />

            {topRightAction && (
              <div className="absolute right-2.5 top-2.5 z-10">{topRightAction}</div>
            )}
          </div>
        </div>

        {meta.isPolaroid && (
          <div className="mt-2.5 min-h-[1.25rem] max-w-[min(80vw,480px)] px-1 text-center">
            <p
              className={`truncate font-serif italic ${
                size === 'xl'
                  ? 'text-base sm:text-lg'
                  : size === 'lg'
                    ? 'text-base'
                    : size === 'md'
                      ? 'text-sm'
                      : 'text-[11px]'
              } ${meta.plaqueTextClass}`}
            >
              {caption || 'Kış hatırası'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
