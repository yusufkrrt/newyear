'use client';

import cabinImg from '@/src/assets/images/winter_cabin_snow_1798551422351.jpg';
import cocoaImg from '@/src/assets/images/spiced_cocoa_window_1798551423438.jpg';
import lanternImg from '@/src/assets/images/winter_lantern_pine_1798551424481.jpg';
import pathImg from '@/src/assets/images/snowy_forest_path_1798551426080.jpg';
import hearthImg from '@/src/assets/images/winter_hearth_ornaments_1798551423779.jpg';
import { GroupInvite, TreeGroup } from './groupValidation';
import { FrameStyle, PhotoOrnament, UserTreeProfile } from './ornamentValidation';
import { computeSpiralSlot, findNextAvailableSlot, TreeSlot } from './treePlacement';

interface DemoPhotoSpec {
  caption: string;
  frameStyle: FrameStyle;
  src: string;
}

const OWN_DEMO_PHOTOS: DemoPhotoSpec[] = [
  {
    caption: 'Karlı dağ kulübesi — Aralık 2026',
    frameStyle: 'polaroid',
    src: cabinImg.src,
  },
  {
    caption: 'Pencere kenarında tarçınlı kakao',
    frameStyle: 'gold',
    src: cocoaImg.src,
  },
  {
    caption: 'Akşam karanlığında pirinç fener',
    frameStyle: 'ruby',
    src: lanternImg.src,
  },
  {
    caption: 'Sessiz çam ormanı yürüyüşü',
    frameStyle: 'frost',
    src: pathImg.src,
  },
];

const ALL_DEMO_PHOTOS: DemoPhotoSpec[] = [
  ...OWN_DEMO_PHOTOS,
  {
    caption: 'Şömine başında yılbaşı süsleri',
    frameStyle: 'gold',
    src: hearthImg.src,
  },
];

const FRIEND_DEMO_PHOTOS: DemoPhotoSpec[] = [
  {
    caption: 'Şömine başında yılbaşı süsleri',
    frameStyle: 'gold',
    src: hearthImg.src,
  },
  {
    caption: 'Uludağ sabah yürüyüşü',
    frameStyle: 'frost',
    src: pathImg.src,
  },
  {
    caption: 'Kış akşamı mum ışığı',
    frameStyle: 'ruby',
    src: lanternImg.src,
  },
];

const CURATED_FRONT_SLOTS = [
  { tier: 1, angle: 0.42, heightRatio: 0.28 },
  { tier: 2, angle: 5.75, heightRatio: 0.46 },
  { tier: 3, angle: 0.22, heightRatio: 0.64 },
  { tier: 1, angle: 1.48, heightRatio: 0.36 },
];

export function buildGuestPreviewOrnaments(count?: number): PhotoOrnament[] {
  const targetCount = count && count > 4 ? Math.min(60, Math.floor(count)) : OWN_DEMO_PHOTOS.length;
  if (targetCount === OWN_DEMO_PHOTOS.length) {
    return OWN_DEMO_PHOTOS.map((photo, idx) => {
      const slot = CURATED_FRONT_SLOTS[idx] ?? computeSpiralSlot(idx);
      return {
        id: `preview_${idx + 1}`,
        ownerId: 'guest_preview',
        caption: photo.caption,
        imageDataUrl: photo.src,
        frameStyle: photo.frameStyle,
        tier: slot.tier,
        angle: slot.angle,
        heightRatio: slot.heightRatio,
        createdAtMs: Date.now() - (OWN_DEMO_PHOTOS.length - idx) * 60_000,
      };
    });
  }

  const placedSlots: TreeSlot[] = [];
  const list: PhotoOrnament[] = [];
  for (let i = 0; i < targetCount; i++) {
    const photo = ALL_DEMO_PHOTOS[i % ALL_DEMO_PHOTOS.length];
    const slot = findNextAvailableSlot(placedSlots, i);
    placedSlots.push(slot);
    list.push({
      id: `preview_${i + 1}`,
      ownerId: 'guest_preview',
      caption: `${photo.caption} (${i + 1})`,
      imageDataUrl: photo.src,
      frameStyle: photo.frameStyle,
      tier: slot.tier,
      angle: slot.angle,
      heightRatio: slot.heightRatio,
      createdAtMs: Date.now() - (targetCount - i) * 60_000,
    });
  }
  return list;
}

export function buildPreviewFriendTree(): {
  profile: UserTreeProfile;
  ornaments: PhotoOrnament[];
} {
  const ornaments: PhotoOrnament[] = FRIEND_DEMO_PHOTOS.map((photo, idx) => {
    const slot = CURATED_FRONT_SLOTS[idx] ?? computeSpiralSlot(idx * 3);
    return {
      id: `friend_orn_${idx + 1}`,
      ownerId: 'demo_elif_uid',
      caption: photo.caption,
      imageDataUrl: photo.src,
      frameStyle: photo.frameStyle,
      tier: slot.tier,
      angle: slot.angle,
      heightRatio: slot.heightRatio,
      createdAtMs: Date.now() - (FRIEND_DEMO_PHOTOS.length - idx) * 60_000,
    };
  });

  return {
    profile: {
      ownerId: 'demo_elif_uid',
      treeName: 'Elif Yılmaz — Kış Arşivi',
      lightTheme: 'aurora-frost',
      snowIntensity: 'gentle',
      starStyle: 'crystal-ice',
    },
    ornaments,
  };
}

export function buildGuestPreviewGroupsAndInvites(): {
  ownedGroups: TreeGroup[];
  sentInvites: GroupInvite[];
  incomingInvites: GroupInvite[];
} {
  return {
    ownedGroups: [
      {
        id: 'demo_grp_own',
        ownerId: 'guest_preview',
        ownerName: 'Misafir Kullanıcı',
        name: 'Yakın Arkadaşlarım',
        createdAtMs: Date.now() - 3600_000,
      },
    ],
    sentInvites: [
      {
        id: 'demo_sent_1',
        groupId: 'demo_grp_own',
        groupName: 'Yakın Arkadaşlarım',
        inviterUid: 'guest_preview',
        inviterName: 'Misafir Kullanıcı',
        inviteeEmail: 'deniz.kaya@gmail.com',
        status: 'pending',
        acceptedByUid: '',
        createdAtMs: Date.now() - 1800_000,
      },
    ],
    incomingInvites: [
      {
        id: 'demo_incoming_elif',
        groupId: 'demo_grp_elif',
        groupName: 'Aile Yılbaşı Grubu',
        inviterUid: 'demo_elif_uid',
        inviterName: 'Elif Yılmaz',
        inviteeEmail: 'misafir@ornek.com',
        status: 'pending',
        acceptedByUid: '',
        createdAtMs: Date.now() - 900_000,
      },
    ],
  };
}
