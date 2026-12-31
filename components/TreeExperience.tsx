'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  canUserEditOrnament,
  collectAvailableYears,
  filterOrnamentsByYear,
  getDefaultArchiveYear,
} from '@/lib/archiveHelpers';
import {
  buildGuestPreviewGroupsAndInvites,
  buildGuestPreviewOrnaments,
  buildPreviewFriendTree,
} from '@/lib/demoSeed';
import {
  acceptGroupInvite,
  createPrivateGroup,
  declineGroupInvite,
  deletePrivateGroup,
  leaveAcceptedInvite,
  loadIncomingInvites,
  loadOwnedGroups,
  loadSentInvites,
  revokeGroupInvite,
  sendGroupEmailInvite,
  toggleGroupContributions,
} from '@/lib/groupStore';
import {
  GroupInvite,
  hasDuplicateActiveInvite,
  normalizeEmail,
  sanitizeGroupName,
  TreeGroup,
} from '@/lib/groupValidation';
import {
  FrameStyle,
  LightTheme,
  PhotoOrnament,
  sanitizeCaption,
  sanitizeContributorName,
  sanitizeTreeName,
  SnowIntensity,
  StarStyle,
  UserTreeProfile,
} from '@/lib/ornamentValidation';
import { AppViewMode, PerformancePreference } from '@/lib/performanceProfile';
import { findNextAvailableSlot } from '@/lib/treePlacement';
import {
  createPhotoOrnament,
  DEFAULT_TREE_PROFILE_SETTINGS,
  deletePhotoOrnament,
  ensureAndLoadUserTree,
  loadSharedOwnerTree,
  loadUserOrnaments,
  repositionOrnament,
  updateOrnamentDetails,
  updateUserTreeSettings,
} from '@/lib/treeStore';
import AddPhotoModal, { BatchPhotoUploadItem } from './AddPhotoModal';
import AlbumView from './AlbumView';
import { useFirebaseAuth } from './FirebaseProvider';
import GalleryDrawer from './GalleryDrawer';
import GitHubDeployModal from './GitHubDeployModal';
import GroupsDrawer from './GroupsDrawer';
import OrnamentDetailModal from './OrnamentDetailModal';
import PostcardModal from './PostcardModal';
import NewYearTreeCanvas, { CameraPreset } from './scene/NewYearTreeCanvas';
import TopNavBar from './TopNavBar';
import TreeControlDock from './TreeControlDock';
import YearArchiveBar from './YearArchiveBar';

interface SharedTreeView {
  ownerUid: string;
  ownerName: string;
  groupName: string;
  canContribute: boolean;
  profile: UserTreeProfile;
  ornaments: PhotoOrnament[];
}

const VIEW_MODE_STORAGE_KEY = 'anicami_view_mode_v1';
const PERF_STORAGE_KEY = 'anicami_perf_pref_v1';

export default function TreeExperience() {
  const { user, authError, signIn, signOut, clearAuthError } = useFirebaseAuth();

  const [guestPreview, setGuestPreview] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<AppViewMode>('tree');
  const [performancePreference, setPerformancePreference] =
    useState<PerformancePreference>('auto');

  const [selectedYear, setSelectedYear] = useState<number>(() => getDefaultArchiveYear());
  const [customYears, setCustomYears] = useState<number[]>([]);

  const [ownProfile, setOwnProfile] = useState<UserTreeProfile>({
    ownerId: 'guest_preview',
    ...DEFAULT_TREE_PROFILE_SETTINGS,
  });
  const [ownOrnaments, setOwnOrnaments] = useState<PhotoOrnament[]>([]);

  const [ownedGroups, setOwnedGroups] = useState<TreeGroup[]>([]);
  const [sentInvites, setSentInvites] = useState<GroupInvite[]>([]);
  const [incomingInvites, setIncomingInvites] = useState<GroupInvite[]>([]);

  const [sharedView, setSharedView] = useState<SharedTreeView | null>(null);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [cameraPresetNonce, setCameraPresetNonce] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [selectedOrnamentId, setSelectedOrnamentId] = useState<string | null>(null);
  const [focusedOrnamentId, setFocusedOrnamentId] = useState<string | null>(null);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const [githubOpen, setGithubOpen] = useState(false);

  const [postcardOpen, setPostcardOpen] = useState(false);
  const [postcardInitialOrnamentId, setPostcardInitialOrnamentId] = useState<string | null>(null);
  const [postcardTreeSnapshot, setPostcardTreeSnapshot] = useState<string | null>(null);
  const treeSnapshotCaptureRef = useRef<(() => string | null) | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(id);
  }, [toast]);

  const initGuestPreviewData = useCallback((demoCount?: number) => {
    setOwnProfile({
      ownerId: 'guest_preview',
      treeName: 'Kış Anıları',
      lightTheme: 'warm-gold',
      snowIntensity: 'gentle',
      starStyle: 'classic-gold',
    });
    setOwnOrnaments(buildGuestPreviewOrnaments(demoCount));
    const seededGroups = buildGuestPreviewGroupsAndInvites();
    setOwnedGroups(seededGroups.ownedGroups);
    setSentInvites(seededGroups.sentInvites);
    setIncomingInvites(seededGroups.incomingInvites);
    setSharedView(null);
    setSelectedYear(getDefaultArchiveYear());
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const shouldAutostart = params.get('autostart') === '1';
    const urlMode = params.get('mode');
    const demoCountParam = Number(params.get('demoCount') || '0');
    const demoCount =
      Number.isFinite(demoCountParam) && demoCountParam > 4 ? demoCountParam : undefined;
    const isNarrowMobile = window.innerWidth < 640 || window.innerHeight < 640;

    let savedMode: AppViewMode | null = null;
    let savedPerf: PerformancePreference | null = null;
    try {
      const m = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (m === 'tree' || m === 'album') savedMode = m;
      const p = window.localStorage.getItem(PERF_STORAGE_KEY);
      if (p === 'auto' || p === 'light' || p === 'high') savedPerf = p;
    } catch {
      // Ignore storage access restrictions
    }

    void Promise.resolve().then(() => {
      if (cancelled) return;
      if (isNarrowMobile) {
        setDockCollapsed(true);
      }
      if (urlMode === 'album' || urlMode === 'tree') {
        setViewMode(urlMode);
      } else if (savedMode) {
        setViewMode(savedMode);
      }
      if (savedPerf) {
        setPerformancePreference(savedPerf);
      }
      if (!user) {
        if (shouldAutostart) {
          initGuestPreviewData(demoCount);
          setGuestPreview(true);
        } else {
          setOwnOrnaments(buildGuestPreviewOrnaments(demoCount));
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [initGuestPreviewData, user]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const loadAll = async () => {
      setGuestPreview(false);
      setSharedView(null);
      setDataLoading(true);
      try {
        const [profile, ornaments, groups, sent, incoming] = await Promise.all([
          ensureAndLoadUserTree(user.uid, user.displayName),
          loadUserOrnaments(user.uid),
          loadOwnedGroups(user.uid),
          loadSentInvites(user.uid),
          user.email ? loadIncomingInvites(user.email) : Promise.resolve([]),
        ]);
        if (!active) return;
        setOwnProfile(profile);
        setOwnOrnaments(ornaments);
        setOwnedGroups(groups);
        setSentInvites(sent);
        setIncomingInvites(incoming);
      } catch (err) {
        console.error('Veri yüklenirken hata:', err);
        if (active) {
          showToast('Veriler yüklenirken bir sorun oluştu.');
        }
      } finally {
        if (active) setDataLoading(false);
      }
    };

    void loadAll();
    return () => {
      active = false;
    };
  }, [user, showToast]);

  const currentActorUid = user?.uid ?? (guestPreview ? 'guest_preview' : null);
  const currentActorName = user?.displayName || user?.email?.split('@')[0] || 'Misafir Kullanıcı';

  const activeProfile = sharedView ? sharedView.profile : ownProfile;
  const allActiveOrnaments = useMemo(
    () => (sharedView ? sharedView.ornaments : ownOrnaments),
    [sharedView, ownOrnaments],
  );
  const isViewingSharedTree = sharedView !== null;
  const canContributeToSharedTree = Boolean(sharedView?.canContribute);
  const canAddPhotos = !isViewingSharedTree || canContributeToSharedTree;
  const isWorkspaceOpen = Boolean(user) || guestPreview;

  const availableYears = useMemo(
    () => collectAvailableYears(allActiveOrnaments, customYears, getDefaultArchiveYear()),
    [allActiveOrnaments, customYears],
  );

  const visibleOrnaments = useMemo(
    () => filterOrnamentsByYear(allActiveOrnaments, selectedYear, getDefaultArchiveYear()),
    [allActiveOrnaments, selectedYear],
  );

  const selectedOrnament = useMemo(
    () => visibleOrnaments.find((o) => o.id === selectedOrnamentId) ?? null,
    [visibleOrnaments, selectedOrnamentId],
  );

  const canEditSelectedOrnament = useMemo(() => {
    if (!selectedOrnament || !isWorkspaceOpen) return false;
    return canUserEditOrnament({
      ornament: selectedOrnament,
      currentUid: currentActorUid,
      isViewingSharedTree,
      canContributeToSharedTree,
    });
  }, [
    selectedOrnament,
    isWorkspaceOpen,
    currentActorUid,
    isViewingSharedTree,
    canContributeToSharedTree,
  ]);

  const pendingInviteCount = useMemo(
    () => incomingInvites.filter((inv) => inv.status === 'pending').length,
    [incomingInvites],
  );

  const activeNavPanel: 'tree' | 'gallery' | 'groups' | 'github' | 'postcard' = postcardOpen
    ? 'postcard'
    : githubOpen
      ? 'github'
      : groupsOpen
        ? 'groups'
        : galleryOpen
          ? 'gallery'
          : 'tree';

  const handleSelectYear = useCallback((year: number) => {
    setSelectedYear(year);
    setSelectedOrnamentId(null);
    setFocusedOrnamentId(null);
  }, []);

  const handleAddYear = useCallback(
    (year: number) => {
      setCustomYears((prev) => (prev.includes(year) ? prev : [...prev, year]));
      setSelectedYear(year);
      setSelectedOrnamentId(null);
      setFocusedOrnamentId(null);
      showToast(`${year} arşivi açıldı.`);
    },
    [showToast],
  );

  const handleOpenPostcard = useCallback(
    (ornament?: PhotoOrnament) => {
      const snapshot = viewMode === 'tree' ? treeSnapshotCaptureRef.current?.() ?? null : null;
      setPostcardTreeSnapshot(snapshot);
      setPostcardInitialOrnamentId(ornament ? ornament.id : null);
      setSelectedOrnamentId(null);
      setGalleryOpen(false);
      setGroupsOpen(false);
      setGithubOpen(false);
      setPostcardOpen(true);
    },
    [viewMode],
  );

  const handleChangeViewMode = useCallback((nextMode: AppViewMode) => {
    setViewMode(nextMode);
    setSelectedOrnamentId(null);
    setFocusedOrnamentId(null);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleCyclePerformance = useCallback(() => {
    setPerformancePreference((prev) => {
      const next: PerformancePreference =
        prev === 'auto' ? 'light' : prev === 'light' ? 'high' : 'auto';
      try {
        window.localStorage.setItem(PERF_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      const label =
        next === 'light'
          ? 'Hafif performans modu açıldı.'
          : next === 'high'
            ? 'Yüksek kalite modu açıldı.'
            : 'Otomatik cihaz optimizasyonu açıldı.';
      showToast(label);
      return next;
    });
  }, [showToast]);

  const handleWebGLUnavailable = useCallback(() => {
    setViewMode('album');
    showToast('Cihazınızda 3D grafik sınırlı olduğu için Yılbaşı Albümü görünümüne geçildi.');
  }, [showToast]);

  const handleChangeLightTheme = useCallback(
    async (lightTheme: LightTheme) => {
      if (isViewingSharedTree) return;
      setOwnProfile((prev) => ({ ...prev, lightTheme }));
      if (user) {
        await updateUserTreeSettings(user.uid, { lightTheme });
      }
    },
    [isViewingSharedTree, user],
  );

  const handleChangeSnowIntensity = useCallback(
    async (snowIntensity: SnowIntensity) => {
      if (isViewingSharedTree) {
        setSharedView((prev) =>
          prev ? { ...prev, profile: { ...prev.profile, snowIntensity } } : null,
        );
        return;
      }
      setOwnProfile((prev) => ({ ...prev, snowIntensity }));
      if (user) {
        await updateUserTreeSettings(user.uid, { snowIntensity });
      }
    },
    [isViewingSharedTree, user],
  );

  const handleChangeStarStyle = useCallback(
    async (starStyle: StarStyle) => {
      if (isViewingSharedTree) return;
      setOwnProfile((prev) => ({ ...prev, starStyle }));
      if (user) {
        await updateUserTreeSettings(user.uid, { starStyle });
      }
    },
    [isViewingSharedTree, user],
  );

  const handleRenameTree = useCallback(
    async (newName: string) => {
      if (isViewingSharedTree) return;
      const clean = sanitizeTreeName(newName);
      setOwnProfile((prev) => ({ ...prev, treeName: clean }));
      if (user) {
        await updateUserTreeSettings(user.uid, { treeName: clean });
      }
      showToast('Başlık güncellendi.');
    },
    [isViewingSharedTree, user, showToast],
  );

  const handleAddPhotosBatch = useCallback(
    async (
      items: BatchPhotoUploadItem[],
      onProgress?: (completed: number, total: number) => void,
    ) => {
      if (items.length === 0) return;
      if (isViewingSharedTree && !canContributeToSharedTree) {
        throw new Error('Bu koleksiyon salt okunur.');
      }

      const targetOwnerUid = sharedView ? sharedView.ownerUid : user?.uid ?? 'guest_preview';
      const contributorUid = currentActorUid ?? targetOwnerUid;
      const contributorName = sharedView
        ? sanitizeContributorName(currentActorName)
        : '';

      const placedSlots = visibleOrnaments.map((o) => ({
        tier: o.tier,
        angle: o.angle,
        heightRatio: o.heightRatio,
      }));

      const newlyCreated: PhotoOrnament[] = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const slot = findNextAvailableSlot(placedSlots, placedSlots.length);
        placedSlots.push(slot);

        if (user) {
          const created = await createPhotoOrnament(targetOwnerUid, {
            caption: item.caption,
            imageDataUrl: item.imageDataUrl,
            frameStyle: item.frameStyle,
            slot,
            year: selectedYear,
            contributorUid,
            contributorName,
          });
          newlyCreated.push(created);
        } else {
          const created: PhotoOrnament = {
            id: `preview_${Date.now().toString(36)}_${i}`,
            ownerId: targetOwnerUid,
            contributorUid,
            contributorName: contributorName || undefined,
            year: selectedYear,
            caption: sanitizeCaption(item.caption),
            imageDataUrl: item.imageDataUrl,
            frameStyle: item.frameStyle,
            tier: slot.tier,
            angle: slot.angle,
            heightRatio: slot.heightRatio,
            createdAtMs: Date.now() + i,
          };
          newlyCreated.push(created);
        }

        onProgress?.(i + 1, items.length);
      }

      if (sharedView) {
        setSharedView((prev) =>
          prev ? { ...prev, ornaments: [...prev.ornaments, ...newlyCreated] } : null,
        );
      } else {
        setOwnOrnaments((prev) => [...prev, ...newlyCreated]);
      }

      const lastAdded = newlyCreated[newlyCreated.length - 1];
      if (lastAdded) {
        setFocusedOrnamentId(lastAdded.id);
      }

      const countLabel = newlyCreated.length > 1 ? `${newlyCreated.length} fotoğraf` : 'Fotoğrafınız';
      showToast(
        sharedView
          ? `${countLabel} ${sharedView.ownerName} ortak ağacına (${selectedYear}) eklendi.`
          : viewMode === 'album'
            ? `${countLabel} ${selectedYear} albümüne eklendi.`
            : `${countLabel} ${selectedYear} ağacına asıldı.`,
      );
    },
    [
      isViewingSharedTree,
      canContributeToSharedTree,
      sharedView,
      user,
      currentActorUid,
      currentActorName,
      visibleOrnaments,
      selectedYear,
      viewMode,
      showToast,
    ],
  );

  const handleUpdateOrnament = useCallback(
    async (ornamentId: string, details: { caption: string; frameStyle: FrameStyle }) => {
      const cleanCaption = sanitizeCaption(details.caption);
      const targetOwnerUid = sharedView ? sharedView.ownerUid : user?.uid ?? 'guest_preview';

      if (sharedView) {
        setSharedView((prev) =>
          prev
            ? {
                ...prev,
                ornaments: prev.ornaments.map((o) =>
                  o.id === ornamentId
                    ? { ...o, caption: cleanCaption, frameStyle: details.frameStyle }
                    : o,
                ),
              }
            : null,
        );
      } else {
        setOwnOrnaments((prev) =>
          prev.map((o) =>
            o.id === ornamentId
              ? { ...o, caption: cleanCaption, frameStyle: details.frameStyle }
              : o,
          ),
        );
      }

      if (user) {
        await updateOrnamentDetails(targetOwnerUid, ornamentId, {
          caption: cleanCaption,
          frameStyle: details.frameStyle,
        });
      }
      showToast('Çerçeve ve anı bilgileri kaydedildi.');
    },
    [sharedView, user, showToast],
  );

  const handleRepositionOrnament = useCallback(
    async (ornamentId: string) => {
      if (isViewingSharedTree) return;
      const others = visibleOrnaments
        .filter((o) => o.id !== ornamentId)
        .map((o) => ({ tier: o.tier, angle: o.angle, heightRatio: o.heightRatio }));
      const randomOffset = Math.floor(Math.random() * 36);
      const nextSlot = findNextAvailableSlot(others, randomOffset);

      setOwnOrnaments((prev) =>
        prev.map((o) =>
          o.id === ornamentId
            ? { ...o, tier: nextSlot.tier, angle: nextSlot.angle, heightRatio: nextSlot.heightRatio }
            : o,
        ),
      );
      setFocusedOrnamentId(ornamentId);
      if (user) {
        await repositionOrnament(user.uid, ornamentId, nextSlot);
      }
      showToast('Fotoğraf yeni bir dala taşındı.');
    },
    [isViewingSharedTree, visibleOrnaments, user, showToast],
  );

  const handleDeleteOrnament = useCallback(
    async (ornamentId: string) => {
      const targetOwnerUid = sharedView ? sharedView.ownerUid : user?.uid ?? 'guest_preview';
      if (sharedView) {
        setSharedView((prev) =>
          prev
            ? { ...prev, ornaments: prev.ornaments.filter((o) => o.id !== ornamentId) }
            : null,
        );
      } else {
        setOwnOrnaments((prev) => prev.filter((o) => o.id !== ornamentId));
      }
      setSelectedOrnamentId(null);
      if (user) {
        await deletePhotoOrnament(targetOwnerUid, ornamentId);
      }
      showToast('Fotoğraf kaldırıldı.');
    },
    [sharedView, user, showToast],
  );

  const handleCreateGroup = useCallback(
    async (groupName: string, allowContributions: boolean) => {
      if (user) {
        const created = await createPrivateGroup(
          user.uid,
          user.displayName || user.email || 'Kullanıcı',
          groupName,
          allowContributions,
        );
        setOwnedGroups((prev) => [created, ...prev]);
      } else {
        const created: TreeGroup = {
          id: `demo_grp_${Date.now().toString(36)}`,
          ownerId: 'guest_preview',
          ownerName: 'Misafir Kullanıcı',
          name: sanitizeGroupName(groupName),
          allowContributions,
          createdAtMs: Date.now(),
        };
        setOwnedGroups((prev) => [created, ...prev]);
      }
    },
    [user],
  );

  const handleToggleGroupContributions = useCallback(
    async (group: TreeGroup, allowContributions: boolean) => {
      if (user) {
        await toggleGroupContributions(
          user.uid,
          group.id,
          allowContributions,
          ownedGroups,
          sentInvites,
        );
      }
      setOwnedGroups((prev) =>
        prev.map((g) => (g.id === group.id ? { ...g, allowContributions } : g)),
      );
      setSentInvites((prev) =>
        prev.map((inv) =>
          inv.groupId === group.id && (inv.status === 'pending' || inv.status === 'accepted')
            ? { ...inv, allowContributions }
            : inv,
        ),
      );
    },
    [user, ownedGroups, sentInvites],
  );

  const handleDeleteGroup = useCallback(
    async (groupId: string) => {
      if (user) {
        await deletePrivateGroup(user.uid, groupId, sentInvites);
      }
      setOwnedGroups((prev) => prev.filter((g) => g.id !== groupId));
      setSentInvites((prev) => prev.filter((inv) => inv.groupId !== groupId));
    },
    [user, sentInvites],
  );

  const handleSendInvite = useCallback(
    async (group: TreeGroup, email: string) => {
      if (user) {
        const created = await sendGroupEmailInvite({
          uid: user.uid,
          inviterName: user.displayName || user.email || 'Kullanıcı',
          inviterEmail: user.email,
          group,
          inviteeEmail: email,
          existingSentInvites: sentInvites,
        });
        setSentInvites((prev) => [created, ...prev]);
      } else {
        if (hasDuplicateActiveInvite(sentInvites, group.id, email)) {
          throw new Error('Bu e-posta adresine bu grup için zaten aktif bir davet gönderilmiş.');
        }
        const created: GroupInvite = {
          id: `demo_inv_${Date.now().toString(36)}`,
          groupId: group.id,
          groupName: group.name,
          inviterUid: 'guest_preview',
          inviterName: 'Misafir Kullanıcı',
          inviteeEmail: normalizeEmail(email),
          allowContributions: group.allowContributions,
          status: 'pending',
          acceptedByUid: '',
          createdAtMs: Date.now(),
        };
        setSentInvites((prev) => [created, ...prev]);
      }
    },
    [user, sentInvites],
  );

  const handleRevokeInvite = useCallback(
    async (invite: GroupInvite) => {
      if (user) {
        await revokeGroupInvite(user.uid, invite, sentInvites);
      }
      setSentInvites((prev) => prev.filter((inv) => inv.id !== invite.id));
    },
    [user, sentInvites],
  );

  const handleAcceptInvite = useCallback(
    async (invite: GroupInvite) => {
      if (user) {
        await acceptGroupInvite(user.uid, invite);
        setIncomingInvites((prev) =>
          prev.map((item) =>
            item.id === invite.id
              ? { ...item, status: 'accepted', acceptedByUid: user.uid }
              : item,
          ),
        );
      } else {
        setIncomingInvites((prev) =>
          prev.map((item) =>
            item.id === invite.id
              ? { ...item, status: 'accepted', acceptedByUid: 'guest_preview' }
              : item,
          ),
        );
      }
    },
    [user],
  );

  const handleDeclineInvite = useCallback(
    async (invite: GroupInvite) => {
      if (user) {
        await declineGroupInvite(invite.id);
      }
      setIncomingInvites((prev) =>
        prev.map((item) => (item.id === invite.id ? { ...item, status: 'declined' } : item)),
      );
    },
    [user],
  );

  const handleLeaveInvite = useCallback(
    async (invite: GroupInvite) => {
      if (user) {
        await leaveAcceptedInvite(user.uid, invite, incomingInvites);
      }
      setIncomingInvites((prev) => prev.filter((item) => item.id !== invite.id));
      if (sharedView?.ownerUid === invite.inviterUid) {
        setSharedView(null);
        setSelectedOrnamentId(null);
      }
    },
    [user, incomingInvites, sharedView],
  );

  const handleViewSharedTree = useCallback(
    async (invite: GroupInvite) => {
      if (invite.status !== 'accepted') {
        throw new Error('Bu ağacı görüntülemek için önce daveti kabul etmelisiniz.');
      }
      setSelectedOrnamentId(null);
      setFocusedOrnamentId(null);

      if (user) {
        const loaded = await loadSharedOwnerTree(invite.inviterUid, user.uid);
        setSharedView({
          ownerUid: invite.inviterUid,
          ownerName: invite.inviterName,
          groupName: invite.groupName,
          canContribute: loaded.canContribute || invite.allowContributions,
          profile: loaded.profile,
          ornaments: loaded.ornaments,
        });
      } else {
        const friendDemo = buildPreviewFriendTree();
        setSharedView({
          ownerUid: invite.inviterUid,
          ownerName: invite.inviterName,
          groupName: invite.groupName,
          canContribute: invite.allowContributions,
          profile: friendDemo.profile,
          ornaments: friendDemo.ornaments,
        });
      }
      setSelectedYear(getDefaultArchiveYear());
      setCameraPreset('overview');
      setCameraPresetNonce((n) => n + 1);
      showToast(
        invite.allowContributions
          ? `${invite.inviterName} ortak ağacı açıldı. Siz de fotoğraf ekleyebilirsiniz.`
          : `${invite.inviterName} kullanıcısının yılbaşı koleksiyonu açıldı.`,
      );
    },
    [user, showToast],
  );

  const handleGoToOwnTree = useCallback(() => {
    setSharedView(null);
    setSelectedOrnamentId(null);
    setFocusedOrnamentId(null);
    setGalleryOpen(false);
    setGroupsOpen(false);
    setGithubOpen(false);
    setPostcardOpen(false);
    setCameraPreset('overview');
    setCameraPresetNonce((n) => n + 1);
  }, []);

  const handleSignOutOrExit = useCallback(async () => {
    setSharedView(null);
    setGalleryOpen(false);
    setGroupsOpen(false);
    setPostcardOpen(false);
    setSelectedOrnamentId(null);
    if (user) {
      await signOut();
      setOwnOrnaments(buildGuestPreviewOrnaments());
    } else {
      setGuestPreview(false);
    }
  }, [user, signOut]);

  const handleStartGuestPreview = useCallback(
    (initialMode: AppViewMode) => {
      initGuestPreviewData();
      setViewMode(initialMode);
      setGuestPreview(true);
      setCameraPreset('overview');
      setCameraPresetNonce((n) => n + 1);
    },
    [initGuestPreviewData],
  );

  const show3DCanvas = !isWorkspaceOpen || viewMode === 'tree';

  return (
    <main
      className={`relative h-[100dvh] w-screen overflow-hidden ${
        show3DCanvas ? 'bg-[#131110] text-[#f3eee4]' : 'bg-[#f4efe6] text-[#1b1815]'
      }`}
    >
      {/* Main Experience Surface: 3D New Year Tree */}
      {show3DCanvas ? (
        <div className="absolute inset-0">
          <NewYearTreeCanvas
            ornaments={visibleOrnaments}
            lightTheme={activeProfile.lightTheme}
            snowIntensity={activeProfile.snowIntensity}
            starStyle={activeProfile.starStyle}
            autoRotate={autoRotate}
            cameraPreset={cameraPreset}
            cameraPresetNonce={cameraPresetNonce}
            focusedOrnamentId={focusedOrnamentId}
            selectedOrnamentId={selectedOrnamentId}
            performancePreference={performancePreference}
            snapshotCaptureRef={treeSnapshotCaptureRef}
            onWebGLUnavailable={handleWebGLUnavailable}
            onSelectOrnament={(id) => {
              setSelectedOrnamentId(id);
              setFocusedOrnamentId(id);
            }}
          />
        </div>
      ) : (
        <AlbumView
          treeName={activeProfile.treeName}
          ornaments={visibleOrnaments}
          availableYears={availableYears}
          selectedYear={selectedYear}
          readOnly={isViewingSharedTree}
          canAddPhotos={canAddPhotos}
          isGuestPreview={guestPreview}
          sharedOwnerInfo={
            sharedView
              ? {
                  ownerName: sharedView.ownerName,
                  groupName: sharedView.groupName,
                  canContribute: sharedView.canContribute,
                }
              : null
          }
          onSelectYear={handleSelectYear}
          onAddYear={handleAddYear}
          onSelectOrnament={(id) => setSelectedOrnamentId(id)}
          onOpenAddPhoto={() => setAddModalOpen(true)}
          onOpenPostcard={() => handleOpenPostcard()}
          onRenameTree={handleRenameTree}
        />
      )}

      {/* Top Navigation Bar */}
      <TopNavBar
        isAuthenticated={Boolean(user)}
        isGuestPreview={guestPreview}
        isViewingSharedTree={isViewingSharedTree}
        canContributeToSharedTree={canContributeToSharedTree}
        viewMode={viewMode}
        ornamentCount={visibleOrnaments.length}
        pendingInviteCount={pendingInviteCount}
        activePanel={activeNavPanel}
        onChangeViewMode={handleChangeViewMode}
        onGoToOwnTree={handleGoToOwnTree}
        onOpenGallery={() => {
          setGroupsOpen(false);
          setGithubOpen(false);
          setPostcardOpen(false);
          setGalleryOpen(true);
        }}
        onOpenGroups={() => {
          setGalleryOpen(false);
          setGithubOpen(false);
          setPostcardOpen(false);
          setGroupsOpen(true);
        }}
        onOpenPostcard={() => handleOpenPostcard()}
        onOpenGitHub={() => {
          setGalleryOpen(false);
          setGroupsOpen(false);
          setPostcardOpen(false);
          setGithubOpen(true);
        }}
        onOpenAddPhoto={() => setAddModalOpen(true)}
        onSignIn={() => void signIn()}
        onSignOut={() => void handleSignOutOrExit()}
      />

      {/* Unboxed Editorial Landing Overlay */}
      {!isWorkspaceOpen && (
        <section className="pointer-events-none fixed inset-0 z-20 flex items-end justify-start sm:items-center">
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#131110]/92 via-[#131110]/35 to-transparent sm:bg-gradient-to-r sm:from-[#131110]/88 sm:via-[#131110]/45 sm:to-transparent"
            aria-hidden="true"
          />

          <div className="pointer-events-auto relative max-w-lg px-6 pb-9 pt-20 sm:px-14 sm:pb-0 sm:pt-0">
            <p className="font-serif text-base italic text-[#c4b49a] sm:text-lg">
              Kış Arşivi — Yıllık Hatıra Koleksiyonu
            </p>
            <h1 className="mt-2 font-serif text-4xl font-normal leading-[1.08] tracking-tight text-[#f6f1e8] sm:text-6xl">
              Anılarınızı çam ağacına asın, ya da kış albümünde saklayın.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#bdb4a7]">
              Her yıl için ayrı 3D yılbaşı ağacı veya sade fotoğraf albümü hazırlayın. İsterseniz ailenizle ortak ağaç süsleyin ve anılarınızı yılbaşı kartpostalı olarak indirin.
            </p>

            {authError && (
              <div className="mt-4 flex items-start justify-between gap-3 border-l-2 border-[#9c3239] bg-[#1b1514]/90 px-3.5 py-2.5 text-xs text-[#e8c6c8]">
                <span>{authError}</span>
                <button
                  type="button"
                  onClick={clearAuthError}
                  className="shrink-0 text-[#f3eee4]"
                  aria-label="Hata mesajını kapat"
                >
                  ×
                </button>
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button
                type="button"
                onClick={() => void signIn()}
                className="rounded-[2px] bg-[#f0eae0] px-5 py-2.5 text-sm font-medium text-[#141210] transition-colors hover:bg-[#ffffff]"
              >
                Google ile Başla
              </button>

              <div className="flex items-center gap-4 text-sm text-[#d6cec1]">
                <button
                  type="button"
                  onClick={() => handleStartGuestPreview('tree')}
                  className="border-b border-[#ebe4d6]/40 pb-0.5 transition-colors hover:border-[#f3eee4] hover:text-[#ffffff]"
                >
                  3D ağacı incele
                </button>
                <span className="text-[#726a60]" aria-hidden="true">
                  /
                </span>
                <button
                  type="button"
                  onClick={() => handleStartGuestPreview('album')}
                  className="border-b border-[#ebe4d6]/40 pb-0.5 transition-colors hover:border-[#f3eee4] hover:text-[#ffffff]"
                >
                  Albüme göz at
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Workspace quiet top-left unboxed editorial title & Year Switcher (3D Tree mode only) */}
      {isWorkspaceOpen && viewMode === 'tree' && (
        <div className="pointer-events-none fixed left-3.5 top-16 z-20 max-w-[165px] sm:left-8 sm:top-20 sm:max-w-xs">
          <h1 className="font-serif text-xl font-normal leading-tight tracking-tight text-[#f5f0e7] sm:text-3xl">
            {activeProfile.treeName}
          </h1>
          <div className="mt-1.5">
            <YearArchiveBar
              years={availableYears}
              selectedYear={selectedYear}
              allowAddYear={canAddPhotos}
              tone="dark"
              onSelectYear={handleSelectYear}
              onAddYear={handleAddYear}
            />
          </div>
          <p className="mt-1 hidden text-xs text-[#a89f92] sm:block">
            {isViewingSharedTree && sharedView
              ? sharedView.canContribute
                ? `${sharedView.ownerName} · ${sharedView.groupName} (Ortak ağaç · Fotoğraf ekleyebilirsiniz)`
                : `${sharedView.ownerName} · ${sharedView.groupName} (Salt okunur)`
              : guestPreview
                ? 'Önizleme modu · Fotoğraflara tıklayıp çerçevesiyle inceleyin'
                : 'Yalnızca size ve onaylı grup davetlilerinize görünür'}
          </p>
          {isViewingSharedTree && sharedView && (
            <div className="pointer-events-auto mt-1 flex items-center gap-2 text-[11px] leading-snug text-[#a89f92] sm:hidden">
              <span>{sharedView.canContribute ? 'Ortak ağaç' : 'Salt okunur'}</span>
              {sharedView.canContribute && (
                <button
                  type="button"
                  onClick={handleGoToOwnTree}
                  className="border-b border-[#ebe4d6]/35 text-[#f0eae0]"
                >
                  Ağacıma dön
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Loading indicator */}
      {dataLoading && (
        <div className="pointer-events-none fixed inset-x-0 top-18 z-30 flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-[2px] border border-[#ebe4d6]/16 bg-[#171513]/95 px-4 py-2 text-xs text-[#e5ddd0]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Koleksiyon yükleniyor...</span>
          </div>
        </div>
      )}

      {/* Transient toast message */}
      {toast && (
        <div
          role="status"
          className="fixed right-4 top-18 z-40 max-w-sm rounded-[2px] border border-[#ebe4d6]/20 bg-[#171513]/96 px-4 py-2.5 text-xs text-[#f3eee4] shadow-lg sm:right-8"
        >
          {toast}
        </div>
      )}

      {/* Bottom minimalist editorial scene bar */}
      {isWorkspaceOpen && viewMode === 'tree' && (
        <TreeControlDock
          lightTheme={activeProfile.lightTheme}
          snowIntensity={activeProfile.snowIntensity}
          starStyle={activeProfile.starStyle}
          autoRotate={autoRotate}
          cameraPreset={cameraPreset}
          performancePreference={performancePreference}
          isCollapsed={dockCollapsed}
          readOnlySettings={isViewingSharedTree}
          onToggleCollapsed={() => setDockCollapsed((c) => !c)}
          onChangeLightTheme={(t) => void handleChangeLightTheme(t)}
          onChangeSnowIntensity={(s) => void handleChangeSnowIntensity(s)}
          onChangeStarStyle={(st) => void handleChangeStarStyle(st)}
          onToggleAutoRotate={() => setAutoRotate((r) => !r)}
          onSelectCameraPreset={(preset) => {
            setFocusedOrnamentId(null);
            setCameraPreset(preset);
            setCameraPresetNonce((n) => n + 1);
          }}
          onCyclePerformance={handleCyclePerformance}
        />
      )}

      {/* Modals & Drawers */}
      <AddPhotoModal
        open={addModalOpen && canAddPhotos}
        ornamentCount={visibleOrnaments.length}
        selectedYear={selectedYear}
        viewMode={viewMode}
        sharedTreeLabel={
          sharedView ? `${sharedView.ownerName} · ${sharedView.groupName}` : null
        }
        onClose={() => setAddModalOpen(false)}
        onSaveBatch={handleAddPhotosBatch}
      />

      <OrnamentDetailModal
        ornament={selectedOrnament}
        ornaments={visibleOrnaments}
        canEdit={canEditSelectedOrnament}
        canReposition={viewMode === 'tree' && !isViewingSharedTree}
        ownerDisplayName={sharedView?.ownerName}
        onClose={() => setSelectedOrnamentId(null)}
        onNavigate={(nextId) => {
          setSelectedOrnamentId(nextId);
          setFocusedOrnamentId(nextId);
        }}
        onOpenPostcard={(orn) => handleOpenPostcard(orn)}
        onUpdate={handleUpdateOrnament}
        onReposition={handleRepositionOrnament}
        onDelete={handleDeleteOrnament}
      />

      <PostcardModal
        open={postcardOpen}
        year={selectedYear}
        treeName={activeProfile.treeName}
        ornaments={visibleOrnaments}
        initialOrnamentId={postcardInitialOrnamentId}
        treeSnapshotUrl={postcardTreeSnapshot}
        defaultSignature={user?.displayName || ''}
        onClose={() => setPostcardOpen(false)}
      />

      <GalleryDrawer
        open={galleryOpen}
        treeName={`${activeProfile.treeName} (${selectedYear})`}
        ornaments={visibleOrnaments}
        readOnly={!canAddPhotos}
        onClose={() => setGalleryOpen(false)}
        onSelectOrnament={(id) => {
          setSelectedOrnamentId(id);
          setFocusedOrnamentId(id);
        }}
        onOpenAddPhoto={() => setAddModalOpen(true)}
        onRenameTree={handleRenameTree}
      />

      <GroupsDrawer
        open={groupsOpen}
        currentUserEmail={user?.email ?? 'misafir@ornek.com'}
        ownedGroups={ownedGroups}
        sentInvites={sentInvites}
        incomingInvites={incomingInvites}
        viewingSharedOwnerUid={sharedView?.ownerUid ?? null}
        onClose={() => setGroupsOpen(false)}
        onCreateGroup={handleCreateGroup}
        onToggleGroupContributions={handleToggleGroupContributions}
        onDeleteGroup={handleDeleteGroup}
        onSendInvite={handleSendInvite}
        onRevokeInvite={handleRevokeInvite}
        onAcceptInvite={handleAcceptInvite}
        onDeclineInvite={handleDeclineInvite}
        onLeaveInvite={handleLeaveInvite}
        onViewSharedTree={handleViewSharedTree}
      />

      <GitHubDeployModal open={githubOpen} onClose={() => setGithubOpen(false)} />
    </main>
  );
}
