import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import Avatar from '../common/Avatar';
import { useAuth } from '../../store/useAuth';
import { useGroups } from '../../store/useGroups';
import { useUI } from '../../store/useUI';
import { usePresence } from '../../store/usePresence';
import { useT } from '../../i18n';

export default function GroupSettingsModal({ groupId, onClose }) {
  const t = useT();
  const me = useAuth((s) => s.user);
  const detail = useGroups((s) => s.groupDetails[groupId]);
  const loadDetail = useGroups((s) => s.loadGroupDetail);
  const patch = useGroups((s) => s.patchGroup);
  const addMembers = useGroups((s) => s.addMembers);
  const removeMember = useGroups((s) => s.removeMember);
  const transfer = useGroups((s) => s.transferOwnership);
  const deleteGroup = useGroups((s) => s.deleteGroup);
  const closePane = useUI((s) => s.closeGroupPane);
  const openConfirm = useUI((s) => s.openConfirm);
  const friends = usePresence((s) => s.friends);
  const launcherUsers = usePresence((s) => s.launcherUsers);

  const [name, setName] = useState('');
  const [addSearch, setAddSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => { if (!detail) loadDetail(groupId); }, [groupId]);
  useEffect(() => { if (detail?.name) setName(detail.name); }, [detail?.name]);

  const myRole = detail?.members?.find((m) => m.id === me?.id)?.role;
  const isOwner = myRole === 'owner';
  const canManage = isOwner || myRole === 'admin';

  const candidateUsers = (() => {
    const byId = new Map();
    for (const f of friends) byId.set(f.id, { ...f, _friend: true });
    for (const u of launcherUsers) if (!byId.has(u.id)) byId.set(u.id, u);
    for (const m of (detail?.members || [])) byId.delete(m.id);
    byId.delete(me?.id);
    const list = Array.from(byId.values());
    const q = addSearch.toLowerCase();
    return list.filter((u) =>
      !q || (u.display_name || '').toLowerCase().includes(q) || (u.username || '').toLowerCase().includes(q)
    ).slice(0, 30);
  })();

  const handleRename = async () => {
    const trimmed = name.trim();
    if (!trimmed || trimmed === detail?.name) return;
    setBusy(true); setErr(null);
    try { await patch(groupId, { name: trimmed }); }
    catch (e) { setErr(t('groups.renameFailed')); }
    finally { setBusy(false); }
  };

  const handleAdd = async (uid) => {
    setBusy(true); setErr(null);
    try { await addMembers(groupId, [uid]); }
    catch (e) { setErr(t('groups.addFailed')); }
    finally { setBusy(false); }
  };

  const handleRemove = async (uid) => {
    setBusy(true); setErr(null);
    try { await removeMember(groupId, uid); }
    catch (e) { setErr(t('groups.removeFailed')); }
    finally { setBusy(false); }
  };

  const handleTransfer = (uid) => {
    const member = detail?.members?.find((m) => m.id === uid);
    const memberName = member?.display_name || member?.username || t('groups.thisMember');
    openConfirm({
      title: t('groups.transferTitle'),
      message: t('groups.transferMsg', { name: memberName }),
      confirmLabel: t('groups.transfer'),
      cancelLabel: t('common.cancel'),
      onConfirm: async () => {
        setBusy(true); setErr(null);
        try { await transfer(groupId, uid); }
        catch (e) { setErr(t('groups.transferFailed')); }
        finally { setBusy(false); }
      },
    });
  };

  const handleLeave = () => {
    if (isOwner) {
      setErr(t('groups.leaveOwnerFirst'));
      return;
    }
    openConfirm({
      title: t('groups.leaveTitle'),
      message: t('groups.leaveMsg', { name: detail?.name || t('groups.thisGroup') }),
      confirmLabel: t('groups.leave'),
      cancelLabel: t('groups.cancelLeave'),
      variant: 'danger',
      onConfirm: async () => {
        setBusy(true);
        try {
          await removeMember(groupId, me?.id);
          closePane(groupId);
          onClose();
        } catch { setErr(t('groups.leaveFailed')); }
        finally { setBusy(false); }
      },
    });
  };

  const handleDelete = () => {
    if (!isOwner) return;
    openConfirm({
      title: t('groups.deleteTitle'),
      message: t('groups.deleteMsg', { name: detail?.name || t('groups.thisGroup') }),
      confirmLabel: t('groups.delete'),
      cancelLabel: t('common.cancel'),
      variant: 'danger',
      onConfirm: async () => {
        setBusy(true);
        try {
          await deleteGroup(groupId);
          closePane(groupId);
          onClose();
        } catch { setErr(t('groups.deleteFailed')); }
        finally { setBusy(false); }
      },
    });
  };

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[9300] bg-black/70 backdrop-blur-[4px] flex items-center justify-center p-8"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <motion.div
        className="w-[480px] max-w-full max-h-[80vh] bg-elevated border border-stroke-strong rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
      >
        <div className="flex items-center justify-between p-3.5 px-4.5 border-b border-stroke text-[14px] font-bold text-ink">
          <span>{t('groups.groupSettings')}</span>
          <button className="bg-transparent border-none text-ink-dim hover:text-ink text-[22px] leading-none cursor-pointer px-1.5 rounded-md transition-colors hover:bg-hover" onClick={onClose}>×</button>
        </div>

        <div className="flex flex-col gap-2.5 p-3.5 px-4.5 flex-1 min-h-0 overflow-y-auto">
          <label className="text-[10.5px] font-bold tracking-wider text-ink-dim uppercase pt-1 pb-0.5">{t('groups.groupNameLabel')}</label>
          <div className="flex gap-2">
            <input
              className="w-full p-2 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus placeholder:text-ink-dim disabled:opacity-60"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!canManage}
              maxLength={80}
            />
            {canManage && (
              <button
                className="h-8.5 px-4 rounded-md text-[12.5px] font-bold cursor-pointer transition-colors bg-frost text-canvas hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                onClick={handleRename}
                disabled={busy || !name.trim() || name === detail?.name}
              >
                {t('groups.save')}
              </button>
            )}
          </div>

          <label className="text-[10.5px] font-bold tracking-wider text-ink-dim uppercase pt-1 pb-0.5">{t('groups.members', { n: detail?.members?.length || 0 })}</label>
          <div className="flex flex-col gap-0.5 overflow-y-auto flex-1 min-h-[100px] max-h-[240px] border border-stroke rounded-lg p-1">
            {(detail?.members || []).map((m) => {
              const isMe = m.id === me?.id;
              return (
                <div key={m.id} className="flex items-center gap-2.5 p-2 px-2.5 rounded-lg transition-colors hover:bg-white/3">
                  <Avatar src={m.avatar_url} username={m.username} size={28} />
                  <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                    <span className="text-[13px] font-medium text-ink/90 truncate">{m.display_name || m.username}</span>
                    <span className="text-[10.5px] text-ink-dim font-semibold">{m.role === 'owner' ? t('groups.roleOwner') : m.role === 'admin' ? t('groups.roleAdmin') : t('groups.roleMember')}</span>
                  </div>
                  {canManage && !isMe && m.role !== 'owner' && (
                    <div className="flex gap-1">
                      {isOwner && (
                        <button
                          className="w-6.5 h-6.5 bg-white/5 border-none text-ink-dim flex items-center justify-center rounded-md cursor-pointer text-[13px] transition-colors hover:bg-white/10 hover:text-ink"
                          onClick={() => handleTransfer(m.id)}
                          aria-label={t('groups.transferTitle')}
                        >
                          ⤴
                        </button>
                      )}
                      <button
                        className="w-6.5 h-6.5 bg-white/5 border-none text-danger/70 flex items-center justify-center rounded-md cursor-pointer text-[13px] transition-colors hover:bg-danger/25 hover:text-danger"
                        onClick={() => handleRemove(m.id)}
                        aria-label={t('groups.remove')}
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {canManage && (
            <>
              <label className="text-[10.5px] font-bold tracking-wider text-ink-dim uppercase pt-1 pb-0.5">{t('groups.addMember')}</label>
              <input
                className="w-full p-2 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus placeholder:text-ink-dim"
                placeholder={t('groups.searchUser')}
                value={addSearch}
                onChange={(e) => setAddSearch(e.target.value)}
              />
              <div className="flex flex-col gap-0.5 overflow-y-auto flex-1 min-h-[80px] max-h-[180px] border border-stroke rounded-lg p-1">
                {candidateUsers.map((u) => (
                  <button
                    key={u.id}
                    className="flex items-center gap-2.5 p-2 px-2.5 border-none bg-transparent rounded-lg cursor-pointer text-left transition-colors text-ink hover:bg-hover group"
                    onClick={() => handleAdd(u.id)}
                  >
                    <Avatar src={u.avatar_url} username={u.username} size={26} />
                    <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                      <span className="text-[13px] font-medium text-ink/90 truncate">{u.display_name || u.username}</span>
                      {u._friend && <span className="text-[9.5px] font-bold tracking-wider text-ink-dim uppercase">{t('groups.friend')}</span>}
                    </div>
                    <span className="text-ink-mid group-hover:text-ink font-semibold ml-auto text-[16px] pr-1">+</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {err && <div className="text-[12px] text-danger p-1">{err}</div>}

          <div className="flex gap-2 pt-3 border-t border-stroke mt-1">
            <button
              className="flex-1 bg-white/5 text-ink-mid hover:bg-white/10 border-none rounded-lg p-2.5 text-[12px] font-semibold cursor-pointer transition-colors"
              onClick={handleLeave}
              disabled={busy}
            >
              {t('groups.leaveGroup')}
            </button>
            {isOwner && (
              <button
                className="flex-1 bg-danger/10 text-danger hover:bg-danger/20 border-none rounded-lg p-2.5 text-[12px] font-semibold cursor-pointer transition-colors"
                onClick={handleDelete}
                disabled={busy}
              >
                {t('groups.delete')}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
