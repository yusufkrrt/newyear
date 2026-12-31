'use client';

import React, { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import {
  GroupInvite,
  TreeGroup,
  validateGroupName,
  validateInviteEmail,
} from '@/lib/groupValidation';

interface GroupsDrawerProps {
  open: boolean;
  currentUserEmail: string | null;
  ownedGroups: TreeGroup[];
  sentInvites: GroupInvite[];
  incomingInvites: GroupInvite[];
  viewingSharedOwnerUid: string | null;
  onClose: () => void;
  onCreateGroup: (groupName: string, allowContributions: boolean) => Promise<void>;
  onToggleGroupContributions: (group: TreeGroup, allowContributions: boolean) => Promise<void>;
  onDeleteGroup: (groupId: string) => Promise<void>;
  onSendInvite: (group: TreeGroup, email: string) => Promise<void>;
  onRevokeInvite: (invite: GroupInvite) => Promise<void>;
  onAcceptInvite: (invite: GroupInvite) => Promise<void>;
  onDeclineInvite: (invite: GroupInvite) => Promise<void>;
  onLeaveInvite: (invite: GroupInvite) => Promise<void>;
  onViewSharedTree: (invite: GroupInvite) => Promise<void>;
}

const STATUS_LABELS: Record<GroupInvite['status'], { text: string; colorClass: string }> = {
  pending: { text: 'Onay bekliyor', colorClass: 'text-[#c4b49a]' },
  accepted: { text: 'Kabul edildi', colorClass: 'text-[#96ad94]' },
  declined: { text: 'Reddedildi', colorClass: 'text-[#cf8f93]' },
};

export default function GroupsDrawer({
  open,
  currentUserEmail,
  ownedGroups,
  sentInvites,
  incomingInvites,
  viewingSharedOwnerUid,
  onClose,
  onCreateGroup,
  onToggleGroupContributions,
  onDeleteGroup,
  onSendInvite,
  onRevokeInvite,
  onAcceptInvite,
  onDeclineInvite,
  onLeaveInvite,
  onViewSharedTree,
}: GroupsDrawerProps) {
  const [activeTab, setActiveTab] = useState<'my-groups' | 'incoming'>('my-groups');
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCollaborative, setNewGroupCollaborative] = useState(true);
  const [inviteInputs, setInviteInputs] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  if (!open) return null;

  const pendingIncomingCount = incomingInvites.filter((inv) => inv.status === 'pending').length;

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const check = validateGroupName(newGroupName);
    if (!check.valid) {
      setFeedback({ type: 'error', text: check.error || 'Geçersiz grup adı.' });
      return;
    }
    setBusyKey('create-group');
    try {
      await onCreateGroup(newGroupName, newGroupCollaborative);
      setNewGroupName('');
      setFeedback({
        type: 'success',
        text: newGroupCollaborative
          ? 'Ortak grubunuz oluşturuldu. Kabul eden üyeler de ağacınıza fotoğraf asabilecek.'
          : 'Salt okunur grubunuz oluşturuldu. Artık e-posta ile davet gönderebilirsiniz.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Grup oluşturulamadı.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent, group: TreeGroup) => {
    e.preventDefault();
    setFeedback(null);
    const rawEmail = inviteInputs[group.id] ?? '';
    const check = validateInviteEmail(rawEmail, currentUserEmail);
    if (!check.valid) {
      setFeedback({ type: 'error', text: check.error || 'Geçersiz e-posta adresi.' });
      return;
    }
    setBusyKey(`invite-${group.id}`);
    try {
      await onSendInvite(group, rawEmail);
      setInviteInputs((prev) => ({ ...prev, [group.id]: '' }));
      setFeedback({
        type: 'success',
        text: group.allowContributions
          ? 'Ortak ağaç daveti gönderildi. Kabul ettiğinde koleksiyonunuzu görüp kendi fotoğraflarını da ekleyebilecek.'
          : 'Davet kaydedildi. Davet edilen kişi kabul ettiğinde koleksiyonunuzu görüntüleyebilecek.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Davet gönderilemedi.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const runAction = async (key: string, fn: () => Promise<void>, successText?: string) => {
    setFeedback(null);
    setBusyKey(key);
    try {
      await fn();
      if (successText) setFeedback({ type: 'success', text: successText });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'İşlem tamamlanamadı.',
      });
    } finally {
      setBusyKey(null);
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
        className="flex h-full w-full max-w-lg flex-col border-l border-[#ebe4d6]/14 bg-[#171513] text-[#f3eee4]"
        role="dialog"
        aria-modal="true"
        aria-label="Özel gruplar ve e-posta davetleri"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#ebe4d6]/12 px-6 py-5">
          <div>
            <h2 className="font-serif text-2xl font-normal text-[#f5f0e7]">
              Özel Gruplar ve Ortak Ağaç
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#9d9488]">
              Koleksiyonunuz varsayılan olarak gizlidir. Yalnızca e-posta ile davet edip kabul eden yakınlarınız görebilir ve izin verirseniz ağacınıza kendi anılarını asabilir.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#9d9488] transition-colors hover:text-[#f3eee4]"
            aria-label="Gruplar panelini kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Hairline Tabs */}
        <div className="flex items-center gap-8 border-b border-[#ebe4d6]/12 px-6 pt-3 text-xs">
          <button
            type="button"
            onClick={() => {
              setActiveTab('my-groups');
              setFeedback(null);
            }}
            className={`border-b pb-3 font-medium transition-colors ${
              activeTab === 'my-groups'
                ? 'border-[#f3eee4] text-[#f3eee4]'
                : 'border-transparent text-[#8c8378] hover:text-[#f3eee4]'
            }`}
          >
            Gruplarım <span className="tabular-nums opacity-70">({ownedGroups.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('incoming');
              setFeedback(null);
            }}
            className={`border-b pb-3 font-medium transition-colors ${
              activeTab === 'incoming'
                ? 'border-[#f3eee4] text-[#f3eee4]'
                : 'border-transparent text-[#8c8378] hover:text-[#f3eee4]'
            }`}
          >
            Gelen Davetler
            {pendingIncomingCount > 0 && (
              <span className="ml-1 tabular-nums text-[#cf8f93]">({pendingIncomingCount})</span>
            )}
          </button>
        </div>

        {/* Feedback banner */}
        {feedback && (
          <div
            className={`mx-6 mt-4 border-l-2 py-1.5 pl-3 text-xs leading-relaxed ${
              feedback.type === 'error'
                ? 'border-[#9c3239] text-[#e8c6c8]'
                : 'border-[#6d876a] text-[#d0dfd0]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {activeTab === 'my-groups' ? (
            <div className="space-y-8">
              {/* Create new group — unboxed hairline form */}
              <form onSubmit={handleCreateGroup} className="border-b border-[#ebe4d6]/12 pb-6">
                <label htmlFor="new-group-name" className="block text-xs text-[#9d9488]">
                  Yeni Özel Grup Oluştur
                </label>
                <div className="mt-2.5 flex items-end gap-3">
                  <input
                    id="new-group-name"
                    type="text"
                    maxLength={60}
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="Örn: Ailem veya Yakın Arkadaşlar"
                    className="min-w-0 flex-1 border-b border-[#ebe4d6]/22 bg-transparent py-2 text-sm text-[#f5f0e7] placeholder-[#6e665c] focus:border-[#f3eee4] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busyKey === 'create-group'}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] bg-[#f0eae0] px-4 py-2 text-xs font-medium text-[#141210] transition-colors hover:bg-[#ffffff] disabled:opacity-50"
                  >
                    {busyKey === 'create-group' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Grup Oluştur</span>
                  </button>
                </div>

                <label className="mt-3.5 flex cursor-pointer items-center gap-2.5 text-xs text-[#c8bfb2]">
                  <input
                    type="checkbox"
                    checked={newGroupCollaborative}
                    onChange={(e) => setNewGroupCollaborative(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#f0eae0]"
                  />
                  <span>Ortak ağaç: kabul eden üyeler de fotoğraf ekleyebilsin</span>
                </label>
              </form>

              {/* Owned groups list */}
              {ownedGroups.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="font-serif text-xl text-[#f3eee4]">Henüz bir grup oluşturmadınız</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#9d9488]">
                    Şu anda koleksiyonunuzu yalnızca siz görebiliyorsunuz. Paylaşmak veya birlikte süslemek istediğiniz yakınlarınız için yukarıdan bir grup açabilirsiniz.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#ebe4d6]/12">
                  {ownedGroups.map((group) => {
                    const groupInvites = sentInvites.filter((inv) => inv.groupId === group.id);
                    const emailVal = inviteInputs[group.id] ?? '';

                    return (
                      <section key={group.id} className="py-5 first:pt-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-serif text-xl font-normal text-[#f5f0e7]">
                              {group.name}
                            </h3>
                            <p className="mt-0.5 text-xs text-[#8c8378]">
                              <span className="tabular-nums">{groupInvites.length}</span> davetli ·{' '}
                              <span
                                className={
                                  group.allowContributions ? 'text-[#96ad94]' : 'text-[#9d9488]'
                                }
                              >
                                {group.allowContributions
                                  ? 'Ortak ağaç (fotoğraf ekleyebilirler)'
                                  : 'Salt okunur'}
                              </span>
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyKey === `del-grp-${group.id}`}
                            onClick={() =>
                              void runAction(
                                `del-grp-${group.id}`,
                                () => onDeleteGroup(group.id),
                                'Grup ve bağlı tüm erişim izinleri kaldırıldı.',
                              )
                            }
                            className="text-xs text-[#cf8f93] transition-opacity hover:opacity-75"
                            aria-label={`${group.name} grubunu sil`}
                          >
                            Grubu Sil
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-y border-[#ebe4d6]/8 py-2 text-xs">
                          <span className="text-[#9d9488]">Üyelerin fotoğraf ekleme izni</span>
                          <button
                            type="button"
                            disabled={busyKey === `toggle-grp-${group.id}`}
                            onClick={() =>
                              void runAction(
                                `toggle-grp-${group.id}`,
                                () => onToggleGroupContributions(group, !group.allowContributions),
                                !group.allowContributions
                                  ? 'Ortak katkı açıldı. Kabul eden üyeler artık ağacınıza fotoğraf ekleyebilir.'
                                  : 'Grup salt okunur moda alındı.',
                              )
                            }
                            className="border-b border-[#ebe4d6]/35 pb-0.5 text-xs font-medium text-[#e7e0d4] transition-colors hover:border-[#f5f0e7] hover:text-[#ffffff]"
                          >
                            {busyKey === `toggle-grp-${group.id}`
                              ? 'Güncelleniyor...'
                              : group.allowContributions
                                ? 'Salt Okunur Yap'
                                : 'Ortak Katkıyı Aç'}
                          </button>
                        </div>

                        <form
                          onSubmit={(e) => void handleInviteSubmit(e, group)}
                          className="mt-4 flex items-end gap-3"
                        >
                          <input
                            type="email"
                            value={emailVal}
                            onChange={(e) =>
                              setInviteInputs((prev) => ({ ...prev, [group.id]: e.target.value }))
                            }
                            placeholder="arkadas@gmail.com"
                            aria-label={`${group.name} grubuna davet edilecek e-posta`}
                            className="min-w-0 flex-1 border-b border-[#ebe4d6]/20 bg-transparent py-1.5 text-xs text-[#f5f0e7] placeholder-[#6e665c] focus:border-[#f3eee4] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={busyKey === `invite-${group.id}`}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border border-[#ebe4d6]/28 px-3.5 py-1.5 text-xs font-medium text-[#f3eee4] transition-colors hover:border-[#f3eee4]"
                          >
                            {busyKey === `invite-${group.id}` && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            <span>Davet Et</span>
                          </button>
                        </form>

                        {groupInvites.length > 0 && (
                          <ul className="mt-4 divide-y divide-[#ebe4d6]/8">
                            {groupInvites.map((inv) => {
                              const statusMeta = STATUS_LABELS[inv.status];
                              return (
                                <li
                                  key={inv.id}
                                  className="flex items-center justify-between gap-2 py-2.5"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate text-xs text-[#e7e0d4]">
                                      {inv.inviteeEmail}
                                    </p>
                                    <p className={`text-[11px] ${statusMeta.colorClass}`}>
                                      {statusMeta.text}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={busyKey === `revoke-${inv.id}`}
                                    onClick={() =>
                                      void runAction(
                                        `revoke-${inv.id}`,
                                        () => onRevokeInvite(inv),
                                        'Davet ve erişim izni iptal edildi.',
                                      )
                                    }
                                    className="text-xs text-[#9d9488] transition-colors hover:text-[#cf8f93]"
                                    aria-label={`${inv.inviteeEmail} davetini kaldır`}
                                  >
                                    {inv.status === 'accepted' ? 'Erişimi Kaldır' : 'İptal Et'}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[#ebe4d6]/12">
              {incomingInvites.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="font-serif text-xl text-[#f3eee4]">Gelen davet bulunmuyor</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#9d9488]">
                    Bir arkadaşınız Google e-posta adresinizi kendi grubuna eklediğinde davet burada görünür. Kabul etmediğiniz sürece hiçbir koleksiyona erişim açılmaz.
                  </p>
                </div>
              ) : (
                incomingInvites.map((inv) => {
                  const statusMeta = STATUS_LABELS[inv.status];
                  const isCurrentlyViewing = viewingSharedOwnerUid === inv.inviterUid;

                  return (
                    <div key={inv.id} className="py-5 first:pt-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <p className="font-serif text-xl font-normal text-[#f5f0e7]">
                            {inv.inviterName}
                          </p>
                          <p className="text-xs text-[#9d9488]">
                            Grup: {inv.groupName} ·{' '}
                            <span
                              className={
                                inv.allowContributions ? 'text-[#96ad94]' : 'text-[#9d9488]'
                              }
                            >
                              {inv.allowContributions
                                ? 'Ortak ağaç (fotoğraf ekleyebilirsiniz)'
                                : 'Salt okunur'}
                            </span>
                          </p>
                        </div>
                        <span className={`text-xs ${statusMeta.colorClass}`}>
                          {statusMeta.text}
                        </span>
                      </div>

                      {inv.status === 'pending' && (
                        <div className="mt-4 flex items-center gap-3">
                          <button
                            type="button"
                            disabled={busyKey === `accept-${inv.id}`}
                            onClick={() =>
                              void runAction(
                                `accept-${inv.id}`,
                                () => onAcceptInvite(inv),
                                inv.allowContributions
                                  ? `${inv.inviterName} ortak ağaç daveti kabul edildi. Artık hem görüntüleyebilir hem fotoğraf ekleyebilirsiniz.`
                                  : `${inv.inviterName} daveti kabul edildi. Artık koleksiyonunu görüntüleyebilirsiniz.`,
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f0eae0] px-4 py-2 text-xs font-medium text-[#141210] transition-colors hover:bg-[#ffffff]"
                          >
                            {busyKey === `accept-${inv.id}` && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            <span>Kabul Et</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyKey === `decline-${inv.id}`}
                            onClick={() =>
                              void runAction(
                                `decline-${inv.id}`,
                                () => onDeclineInvite(inv),
                                'Davet reddedildi.',
                              )
                            }
                            className="rounded-[2px] border border-[#ebe4d6]/20 px-4 py-2 text-xs font-medium text-[#c8bfb2] transition-colors hover:border-[#ebe4d6]/45 hover:text-[#f3eee4]"
                          >
                            Reddet
                          </button>
                        </div>
                      )}

                      {inv.status === 'accepted' && (
                        <div className="mt-4 flex items-center gap-4">
                          <button
                            type="button"
                            disabled={busyKey === `view-${inv.id}`}
                            onClick={() =>
                              void runAction(`view-${inv.id}`, async () => {
                                await onViewSharedTree(inv);
                                onClose();
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f0eae0] px-4 py-2 text-xs font-medium text-[#141210] transition-colors hover:bg-[#ffffff]"
                          >
                            {busyKey === `view-${inv.id}` && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            <span>
                              {isCurrentlyViewing
                                ? 'Şu An Görüntüleniyor'
                                : inv.allowContributions
                                  ? 'Ortak Ağacı Aç'
                                  : 'Koleksiyonu Görüntüle'}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={busyKey === `leave-${inv.id}`}
                            onClick={() =>
                              void runAction(
                                `leave-${inv.id}`,
                                () => onLeaveInvite(inv),
                                'Gruptan ayrıldınız.',
                              )
                            }
                            className="text-xs text-[#cf8f93] transition-opacity hover:opacity-75"
                          >
                            Ayrıl
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
