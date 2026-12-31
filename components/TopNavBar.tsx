'use client';

import { AppViewMode } from '@/lib/performanceProfile';

interface TopNavBarProps {
  isAuthenticated: boolean;
  isGuestPreview: boolean;
  isViewingSharedTree: boolean;
  canContributeToSharedTree?: boolean;
  viewMode: AppViewMode;
  ornamentCount: number;
  pendingInviteCount: number;
  activePanel: 'tree' | 'gallery' | 'groups' | 'github' | 'postcard';
  onChangeViewMode: (mode: AppViewMode) => void;
  onGoToOwnTree: () => void;
  onOpenGallery: () => void;
  onOpenGroups: () => void;
  onOpenPostcard: () => void;
  onOpenGitHub: () => void;
  onOpenAddPhoto: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export default function TopNavBar({
  isAuthenticated,
  isGuestPreview,
  isViewingSharedTree,
  canContributeToSharedTree = false,
  viewMode,
  ornamentCount,
  pendingInviteCount,
  activePanel,
  onChangeViewMode,
  onGoToOwnTree,
  onOpenGallery,
  onOpenGroups,
  onOpenPostcard,
  onOpenGitHub,
  onOpenAddPhoto,
  onSignIn,
  onSignOut,
}: TopNavBarProps) {
  const inWorkspace = isAuthenticated || isGuestPreview;
  const isLightPaper = inWorkspace && viewMode === 'album';

  const headerClass = isLightPaper
    ? 'border-b border-[#1b1815]/12 bg-[#f4efe6]/95 text-[#1b1815]'
    : 'border-b border-[#ebe4d6]/12 bg-[#131110]/90 text-[#f3eee4]';

  const linkClass = (active: boolean) =>
    isLightPaper
      ? active
        ? 'border-b border-[#1b1815] text-[#1b1815]'
        : 'border-b border-transparent text-[#665e54] hover:text-[#1b1815]'
      : active
        ? 'border-b border-[#f3eee4] text-[#f3eee4]'
        : 'border-b border-transparent text-[#a89f92] hover:text-[#f3eee4]';

  const ctaClass = isLightPaper
    ? 'bg-[#1b1815] text-[#f4efe6] hover:bg-[#312c26]'
    : 'bg-[#f0eae0] text-[#141210] hover:bg-[#ffffff]';

  return (
    <header
      className={`fixed inset-x-0 top-0 z-30 h-14 px-3 transition-colors duration-200 sm:px-8 ${headerClass}`}
    >
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Pure editorial serif wordmark — zero icon boxes */}
        <button
          type="button"
          onClick={onGoToOwnTree}
          className="shrink-0 whitespace-nowrap font-serif text-lg font-medium tracking-tight transition-opacity hover:opacity-80 sm:text-2xl"
          aria-label="Anı Çamı ana görünüm"
        >
          Anı Çamı
        </button>

        {/* Zone 2: Clean text-only navigation links */}
        <nav aria-label="Ana gezinme" className="flex min-w-0 items-center gap-2.5 sm:gap-5">
          {inWorkspace && (
            <>
              <button
                type="button"
                onClick={() => onChangeViewMode('tree')}
                aria-pressed={viewMode === 'tree'}
                className={`whitespace-nowrap py-1.5 text-xs font-medium transition-colors sm:py-1 sm:text-[13px] ${linkClass(
                  viewMode === 'tree' && activePanel === 'tree',
                )}`}
              >
                <span className="hidden sm:inline">3D Ağaç</span>
                <span className="sm:hidden">Ağaç</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeViewMode('album')}
                aria-pressed={viewMode === 'album'}
                className={`whitespace-nowrap py-1 text-xs font-medium transition-colors sm:text-[13px] ${linkClass(
                  viewMode === 'album' && activePanel === 'tree',
                )}`}
              >
                Albüm
              </button>

              <button
                type="button"
                onClick={onOpenGallery}
                className={`hidden whitespace-nowrap py-1 text-xs font-medium transition-colors md:inline-block sm:text-[13px] ${linkClass(
                  activePanel === 'gallery',
                )}`}
                aria-label="Fotoğraflarım galerisini aç"
              >
                Fotoğraflar <span className="tabular-nums opacity-60">({ornamentCount})</span>
              </button>

              <button
                type="button"
                onClick={onOpenPostcard}
                className={`whitespace-nowrap py-1 text-xs font-medium transition-colors sm:text-[13px] ${linkClass(
                  activePanel === 'postcard',
                )}`}
                aria-label="Yılbaşı kartpostalı hazırla"
              >
                <span className="hidden sm:inline">Kartpostal</span>
                <span className="sm:hidden">Kart</span>
              </button>

              <button
                type="button"
                onClick={onOpenGroups}
                className={`whitespace-nowrap py-1 text-xs font-medium transition-colors sm:text-[13px] ${linkClass(
                  activePanel === 'groups',
                )}`}
                aria-label="Gruplar ve davetler panelini aç"
              >
                Gruplar
                {pendingInviteCount > 0 && (
                  <span className="ml-1 tabular-nums text-[#9c3239]">({pendingInviteCount})</span>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onOpenGitHub}
            className={`${
              inWorkspace ? 'hidden xl:inline-block' : 'inline-block'
            } whitespace-nowrap py-1 text-xs font-medium transition-colors sm:text-[13px] ${linkClass(
              activePanel === 'github',
            )}`}
            aria-label="GitHub yayın planını aç"
          >
            GitHub
          </button>

          {inWorkspace && isViewingSharedTree && canContributeToSharedTree && (
            <button
              type="button"
              onClick={onGoToOwnTree}
              className={`hidden whitespace-nowrap py-1 text-xs font-medium transition-colors sm:inline-block sm:text-[13px] ${linkClass(
                false,
              )}`}
            >
              Ağacıma Dön
            </button>
          )}

          {inWorkspace && (
            <button
              type="button"
              onClick={onSignOut}
              className={`whitespace-nowrap py-1 text-xs font-medium transition-colors sm:text-[13px] ${linkClass(
                false,
              )}`}
              aria-label={isGuestPreview ? 'Önizlemeden çık' : 'Çıkış yap'}
            >
              {isGuestPreview ? 'Çık' : 'Çıkış'}
            </button>
          )}
        </nav>

        {/* Zone 3: Single crisp primary action */}
        <div className="flex shrink-0 items-center">
          {!inWorkspace ? (
            <button
              type="button"
              onClick={onSignIn}
              className={`whitespace-nowrap rounded-[2px] px-3.5 py-1.5 text-xs font-medium transition-colors sm:px-4 sm:text-[13px] ${ctaClass}`}
            >
              <span className="hidden sm:inline">Google ile Giriş Yap</span>
              <span className="sm:hidden">Giriş Yap</span>
            </button>
          ) : isViewingSharedTree && !canContributeToSharedTree ? (
            <button
              type="button"
              onClick={onGoToOwnTree}
              className={`whitespace-nowrap rounded-[2px] px-3.5 py-1.5 text-xs font-medium transition-colors sm:px-4 sm:text-[13px] ${ctaClass}`}
            >
              Ağacıma Dön
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAddPhoto}
              className={`whitespace-nowrap rounded-[2px] px-3 py-1.5 text-xs font-medium transition-colors sm:px-4 sm:text-[13px] ${ctaClass}`}
            >
              <span className="hidden sm:inline">Fotoğraf Ekle</span>
              <span className="sm:hidden">Ekle</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
