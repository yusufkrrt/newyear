'use client';

import { useEffect } from 'react';
import { LightTheme, SnowIntensity, StarStyle } from '@/lib/ornamentValidation';
import { PerformancePreference } from '@/lib/performanceProfile';
import { CameraPreset } from './scene/NewYearTreeCanvas';

interface TreeControlDockProps {
  lightTheme: LightTheme;
  snowIntensity: SnowIntensity;
  starStyle: StarStyle;
  autoRotate: boolean;
  cameraPreset: CameraPreset;
  performancePreference: PerformancePreference;
  isCollapsed: boolean;
  readOnlySettings: boolean;
  onToggleCollapsed: () => void;
  onChangeLightTheme: (theme: LightTheme) => void;
  onChangeSnowIntensity: (intensity: SnowIntensity) => void;
  onChangeStarStyle: (style: StarStyle) => void;
  onToggleAutoRotate: () => void;
  onSelectCameraPreset: (preset: CameraPreset) => void;
  onCyclePerformance: () => void;
}

const LIGHT_LABELS: { id: LightTheme; label: string }[] = [
  { id: 'warm-gold', label: 'Mum' },
  { id: 'festive-multi', label: 'Nostaljik' },
  { id: 'aurora-frost', label: 'Ayaz' },
];

const SNOW_LABELS: { id: SnowIntensity; label: string }[] = [
  { id: 'off', label: 'Kapalı' },
  { id: 'gentle', label: 'Hafif' },
  { id: 'heavy', label: 'Yoğun' },
];

const CAMERA_LABELS: { id: CameraPreset; label: string }[] = [
  { id: 'overview', label: 'Genel' },
  { id: 'closeup', label: 'Yakın' },
  { id: 'star', label: 'Yıldız' },
  { id: 'gifts', label: 'Hediyeler' },
];

const PERF_LABELS: Record<PerformancePreference, string> = {
  auto: 'Oto',
  light: 'Hafif',
  high: 'Yüksek',
};

export default function TreeControlDock({
  lightTheme,
  snowIntensity,
  starStyle,
  autoRotate,
  cameraPreset,
  performancePreference,
  isCollapsed,
  readOnlySettings,
  onToggleCollapsed,
  onChangeLightTheme,
  onChangeSnowIntensity,
  onChangeStarStyle,
  onToggleAutoRotate,
  onSelectCameraPreset,
  onCyclePerformance,
}: TreeControlDockProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        onToggleCollapsed();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggleCollapsed]);

  const itemClass = (active: boolean) =>
    active
      ? 'border-b border-[#f3eee4] text-[#f3eee4]'
      : 'border-b border-transparent text-[#9d9488] hover:text-[#e7e0d4]';

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#ebe4d6]/12 bg-[#131110]/94 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-7xl px-3 sm:px-8">
        {isCollapsed ? (
          <div className="flex h-11 items-center justify-between gap-3 text-xs text-[#9d9488]">
            <span className="truncate font-serif text-sm italic text-[#c7beb0]">
              <span className="hidden sm:inline">Fotoğraflara tıklayıp çerçevesiyle büyütün</span>
              <span className="sm:hidden">Fotoğrafa dokunup büyütün</span>
            </span>
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="shrink-0 whitespace-nowrap rounded-[2px] border border-[#ebe4d6]/18 px-2.5 py-1 text-xs font-medium text-[#e7e0d4] transition-colors hover:border-[#f3eee4]"
              aria-label="Sahne ayarlarını göster"
            >
              <span className="hidden sm:inline">Sahne Ayarları</span>
              <span className="sm:hidden">Ayarlar</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-x-5 gap-y-2 overflow-x-auto py-2.5 text-xs md:flex-wrap md:overflow-visible">
            <div className="flex shrink-0 items-center gap-x-5 gap-y-2 md:flex-wrap">
              {/* Light Theme */}
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-[#726a60]">Işık</span>
                <div className="flex items-center gap-2.5">
                  {LIGHT_LABELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={readOnlySettings}
                      onClick={() => onChangeLightTheme(item.id)}
                      className={`whitespace-nowrap py-0.5 font-medium transition-colors ${itemClass(
                        lightTheme === item.id,
                      )} ${readOnlySettings ? 'cursor-default opacity-60' : ''}`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <span className="hidden h-3 w-px bg-[#ebe4d6]/15 lg:inline-block" aria-hidden="true" />

              {/* Snow */}
              <div className="flex items-center gap-2">
                <span className="text-[#726a60]">Kar</span>
                <div className="flex items-center gap-2.5">
                  {SNOW_LABELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChangeSnowIntensity(item.id)}
                      className={`whitespace-nowrap py-0.5 font-medium transition-colors ${itemClass(
                        snowIntensity === item.id,
                      )}`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <span className="hidden h-3 w-px bg-[#ebe4d6]/15 lg:inline-block" aria-hidden="true" />

              {/* Camera */}
              <div className="flex items-center gap-2">
                <span className="text-[#726a60]">Açı</span>
                <div className="flex items-center gap-2.5">
                  {CAMERA_LABELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectCameraPreset(item.id)}
                      className={`whitespace-nowrap py-0.5 font-medium transition-colors ${itemClass(
                        cameraPreset === item.id,
                      )}`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right controls */}
            <div className="flex items-center gap-4">
              {!readOnlySettings && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeStarStyle(starStyle === 'classic-gold' ? 'crystal-ice' : 'classic-gold')
                  }
                  className="whitespace-nowrap py-0.5 text-[#a89f92] transition-colors hover:text-[#f3eee4]"
                  aria-label="Tepe yıldızı stilini değiştir"
                >
                  Yıldız: <span className="text-[#f3eee4]">{starStyle === 'classic-gold' ? 'Pirinç' : 'Gümüş'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleAutoRotate}
                className={`whitespace-nowrap py-0.5 font-medium transition-colors ${itemClass(
                  autoRotate,
                )}`}
                aria-label="Otomatik döndürmeyi aç veya kapat"
              >
                {autoRotate ? 'Dönüyor' : 'Döndür'}
              </button>

              <button
                type="button"
                onClick={onCyclePerformance}
                className="whitespace-nowrap py-0.5 text-[#a89f92] transition-colors hover:text-[#f3eee4]"
                aria-label="Grafik performans modunu değiştir"
                title="Grafik performans modu (Otomatik / Hafif / Yüksek)"
              >
                Kalite: <span className="text-[#f3eee4]">{PERF_LABELS[performancePreference]}</span>
              </button>

              <button
                type="button"
                onClick={onToggleCollapsed}
                className="whitespace-nowrap py-0.5 text-[#726a60] transition-colors hover:text-[#e7e0d4]"
                aria-label="Sahne ayarlarını gizle"
              >
                Gizle
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
