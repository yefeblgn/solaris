import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { useGroups } from '../../store/useGroups';
import { useUI } from '../../store/useUI';
import { useAuth } from '../../store/useAuth';
import { usePresence } from '../../store/usePresence';
import Avatar from '../common/Avatar';
import { useT } from '../../i18n';

export default function CreateGroupModal({ onClose }) {
  const t = useT();
  const me = useAuth((s) => s.user);
  const friends = usePresence((s) => s.friends);
  const launcherUsers = usePresence((s) => s.launcherUsers);
  const createGroup = useGroups((s) => s.createGroup);
  const openGroupPane = useUI((s) => s.openGroupPane);

  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const pool = useMemo(() => {
    const byId = new Map();
    for (const f of friends) byId.set(f.id, { ...f, _friend: true });
    for (const u of launcherUsers) if (!byId.has(u.id)) byId.set(u.id, u);
    byId.delete(me?.id);
    const list = Array.from(byId.values());
    list.sort((a, b) => {
      if (a._friend !== b._friend) return a._friend ? -1 : 1;
      return (a.display_name || a.username || '').localeCompare(b.display_name || b.username || '');
    });
    return list;
  }, [friends, launcherUsers, me?.id]);

  const q = search.toLowerCase();
  const filtered = pool.filter((u) =>
    !q || (u.display_name || '').toLowerCase().includes(q) || (u.username || '').toLowerCase().includes(q)
  );

  const toggle = (id) => {
    setPicked((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) { setErr(t('groups.nameRequired')); return; }
    if (picked.size === 0) { setErr(t('groups.selectMember')); return; }
    setBusy(true);
    setErr(null);
    try {
      const created = await createGroup({ name: trimmed, memberIds: Array.from(picked) });
      openGroupPane(created.id);
      onClose?.();
    } catch (e) {
      setErr(e?.response?.data?.detail || t('groups.createFailed'));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[9300] bg-black/70 backdrop-blur-[4px] flex items-center justify-center p-8"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <motion.div
        className="w-[460px] max-w-full max-h-[80vh] bg-elevated border border-stroke-strong rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
      >
        <div className="flex items-center justify-between p-3.5 px-4.5 border-b border-stroke text-[14px] font-bold text-ink">
          <span>{t('groups.newGroup')}</span>
          <button className="bg-transparent border-none text-ink-dim hover:text-ink text-[22px] leading-none cursor-pointer px-1.5 rounded-md transition-colors hover:bg-hover" onClick={onClose} aria-label={t('common.close')}>×</button>
        </div>

        <div className="flex flex-col gap-2.5 p-3.5 px-4.5 flex-1 min-h-0">
          <input
            className="w-full p-2 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus placeholder:text-ink-dim"
            placeholder={t('groups.groupName')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            autoFocus
          />

          <div className="flex flex-col">
            <input
              className="w-full p-2 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus placeholder:text-ink-dim"
              placeholder={t('groups.searchMember')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-0.5 overflow-y-auto flex-1 min-h-[200px] border border-stroke rounded-lg p-1">
            {filtered.length === 0 && (
              <div className="text-[12px] text-ink-dim text-center py-6 px-3">{t('groups.noMatch')}</div>
            )}
            {filtered.map((u) => {
              const isPicked = picked.has(u.id);
              return (
                <button
                  key={u.id}
                  className={`flex items-center gap-2.5 p-2 px-2.5 border-none bg-transparent rounded-lg cursor-pointer text-left transition-colors text-ink hover:bg-hover ${
                    isPicked ? 'bg-frost-soft/5 hover:bg-frost-soft/10' : ''
                  }`}
                  onClick={() => toggle(u.id)}
                >
                  <Avatar src={u.avatar_url} username={u.username} size={28} />
                  <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                    <span className="text-[13px] font-medium text-ink/90 truncate">{u.display_name || u.username || '?'}</span>
                    {u._friend && <span className="text-[9.5px] font-bold tracking-wider text-ink-dim uppercase">{t('groups.friend')}</span>}
                  </div>
                  <span className={`w-4 h-4 rounded-full border border-stroke-strong flex items-center justify-center text-[10.5px] shrink-0 transition-colors ${
                    isPicked ? 'bg-frost border-frost text-canvas font-bold' : 'bg-transparent text-transparent'
                  }`}>
                    {isPicked && '✓'}
                  </span>
                </button>
              );
            })}
          </div>

          {err && <div className="text-[12px] text-danger p-1">{err}</div>}
        </div>

        <div className="flex items-center justify-between p-3 px-4.5 border-t border-stroke bg-canvas/30 gap-3">
          <span className="text-[12px] text-ink-dim">{t('groups.membersSelected', { n: picked.size })}</span>
          <div className="flex gap-2">
            <button className="h-8.5 px-4 rounded-md text-[12.5px] font-semibold cursor-pointer transition-colors bg-hover border border-stroke text-ink-mid hover:bg-press hover:text-ink" onClick={onClose}>{t('common.cancel')}</button>
            <button
              className="h-8.5 px-4 rounded-md text-[12.5px] font-bold cursor-pointer transition-colors bg-frost text-canvas hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={handleCreate}
              disabled={busy || !name.trim() || picked.size === 0}
            >
              {busy ? t('groups.creating') : t('groups.create')}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
