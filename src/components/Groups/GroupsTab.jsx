import { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useGroups } from '../../store/useGroups';
import { useUI } from '../../store/useUI';
import { useVoiceRoom } from '../../store/useVoiceRoom';
import Avatar from '../common/Avatar';
import CreateGroupModal from './CreateGroupModal';
import { useT, t as translate } from '../../i18n';

function timeAgo(isoStr) {
  if (!isoStr) return '';
  const diff = Date.now() - new Date(isoStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return translate('groups.timeNow');
  if (m < 60) return translate('groups.timeMin', { m });
  const h = Math.floor(m / 60);
  if (h < 24) return translate('groups.timeHour', { h });
  const d = Math.floor(h / 24);
  if (d < 7) return translate('groups.timeDay', { d });
  return translate('groups.timeWeek', { w: Math.floor(d / 7) });
}

function GroupAvatar({ group }) {
  if (group.icon_url) {
    return <img src={group.icon_url} alt="" className="w-10 h-10 rounded-[10px] object-cover" />;
  }
  const members = group.member_preview || [];
  if (members.length === 0) {
    return (
      <div className="w-10 h-10 rounded-[10px] bg-gradient-to-br from-white/10 to-white/5 flex items-center justify-center text-[16px] font-bold text-ink/90">
        {group.name?.charAt(0)?.toUpperCase() || '#'}
      </div>
    );
  }
  return (
    <div className="relative w-10 h-10 flex items-center justify-center">
      {members.slice(0, 2).map((m, i) => (
        <Avatar
          key={m.id || i}
          src={m.avatar_url}
          username={m.username}
          size={i === 0 ? 24 : 20}
          className="absolute rounded-md border-2 border-canvas"
          style={{
            zIndex: 2 - i,
            top: i === 0 ? '2px' : 'auto',
            left: i === 0 ? '2px' : 'auto',
            bottom: i === 1 ? '2px' : 'auto',
            right: i === 1 ? '2px' : 'auto',
          }}
        />
      ))}
    </div>
  );
}

function GroupRow({ group, onClick, voiceActive }) {
  const t = useT();
  const lastBody = group.last_message?.body;
  const lastTime = group.last_message?.created_at;
  const preview = lastBody
    ? (lastBody.length > 38 ? lastBody.slice(0, 38) + '…' : lastBody)
    : t('groups.memberCount', { n: group.member_count || 0 });

  return (
    <button className="flex items-center gap-2.5 p-1.5 px-2 bg-transparent border-none text-ink cursor-pointer rounded-lg text-left w-full transition-colors relative hover:bg-hover" onClick={onClick}>
      <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
        <GroupAvatar group={group} />
        {voiceActive && <span className="absolute -right-0.5 -bottom-0.5 w-[11px] h-[11px] rounded-full bg-online border-2 border-canvas shadow-[0_0_6px_rgba(34,197,94,0.55)]" />}
      </div>
      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
        <div className="flex items-baseline gap-1">
          <span className="text-[13px] font-semibold text-ink/90 truncate flex-1 min-w-0">{group.name}</span>
          {lastTime && <span className="text-[10px] text-ink-dim shrink-0">{timeAgo(lastTime)}</span>}
        </div>
        <div className="flex items-center gap-1">
          <span className={`text-[11.5px] text-ink-dim truncate flex-1 min-w-0 leading-normal${group.unread > 0 ? ' text-ink-mid font-medium' : ''}`}>
            {preview}
          </span>
          {group.unread > 0 && (
            <span className="bg-frost text-canvas font-bold text-[10px] px-1.5 py-0.5 rounded-full min-w-[18px] text-center shrink-0 leading-[10px]">{group.unread > 99 ? '99+' : group.unread}</span>
          )}
        </div>
      </div>
    </button>
  );
}

export default function GroupsTab() {
  const t = useT();
  const groups = useGroups((s) => s.groups);
  const loading = useGroups((s) => s.loading);
  const loadGroups = useGroups((s) => s.loadGroups);
  const openGroupPane = useUI((s) => s.openGroupPane);
  const activeVoiceGroupId = useVoiceRoom((s) => s.activeGroupId);

  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => { loadGroups(); }, []);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-2.5 px-3.5 shrink-0">
        <span className="text-[10px] font-bold tracking-[0.08em] uppercase text-ink-dim">{t('groups.title')}</span>
        <button className="w-5.5 h-5.5 rounded bg-transparent border-none text-ink-dim cursor-pointer flex items-center justify-center transition-colors hover:bg-hover hover:text-ink" onClick={() => setCreateOpen(true)} aria-label={t('groups.newGroup')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" width="13" height="13">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </button>
      </div>

      {groups.length === 0 && !loading && (
        <div className="flex flex-col items-center justify-center gap-1 p-7 px-4 flex-1 text-ink-dim">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="28" height="28" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.25, marginBottom: 8 }}>
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
          <span className="text-[12px] text-ink-dim text-center">{t('groups.noGroups')}</span>
          <button className="mt-2 px-3.5 py-1 bg-white/5 border border-stroke text-ink rounded-[7px] text-[11.5px] font-semibold cursor-pointer transition-colors hover:bg-hover" onClick={() => setCreateOpen(true)}>{t('groups.createGroup')}</button>
        </div>
      )}

      <div className="flex flex-col gap-0.5 p-1.5 px-1.5 pb-2 overflow-y-auto flex-1">
        {groups.map((g) => (
          <GroupRow
            key={g.id}
            group={g}
            voiceActive={activeVoiceGroupId === g.id}
            onClick={() => openGroupPane(g.id)}
          />
        ))}
      </div>

      <AnimatePresence>
        {createOpen && <CreateGroupModal onClose={() => setCreateOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}
