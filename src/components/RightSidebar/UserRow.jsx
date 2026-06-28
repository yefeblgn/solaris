import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Avatar from '../common/Avatar';
import LastSeen from '../common/LastSeen';
import { useAuth } from '../../store/useAuth';
import { useUI } from '../../store/useUI';
import { api } from '../../lib/api/client';
import { usePresence } from '../../store/usePresence';
import { popVariants } from '../../lib/motion';
import { useT } from '../../i18n';

const STATUS_OPTIONS = [
  { id: 'online',    labelKey: 'layout.presence.online',    dot: 'var(--color-online)'  },
  { id: 'idle',      labelKey: 'layout.presence.idle',      dot: 'var(--color-idle)'    },
  { id: 'dnd',       labelKey: 'layout.presence.dnd',       dot: 'var(--color-dnd)'     },
  { id: 'invisible', labelKey: 'layout.presence.invisible', dot: 'var(--color-offline)' },
];

const STATUS_RING = {
  online:  'ring-online',
  in_game: 'ring-ingame',
  idle:    'ring-idle',
  dnd:     'ring-dnd',
};

const STATUS_LABEL_KEY = {
  online: 'layout.presence.online',
  idle:   'layout.presence.idle',
  dnd:    'layout.presence.dnd',
};

function MessageIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  );
}

export default function UserRow({ user, presence, onClick }) {
  const t = useT();
  const { user: me } = useAuth();
  const { onPresenceUpdate } = usePresence();
  const openChatPane = useUI(s => s.openChatPane);
  const isMe = me?.id === user?.id;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const state = presence?.state || user?.presence?.state || 'offline';
  const at = presence?.updated_at || user?.last_seen_at;
  const isOff = state === 'offline' || state === 'invisible';
  const displayName = user.display_name || user.username || user.globalName || '?';

  const inGameSub = state === 'in_game'
    ? (presence?.mc_version
        ? (presence.mc_version.startsWith('Solaris Client')
            ? t('friends.playing', { version: presence.mc_version })
            : `${presence.mc_version}${presence?.server ? ` · ${presence.server}` : ''}`)
        : t('friends.sections.inGame'))
    : null;

  const handleClick = () => {
    if (isMe) setMenuOpen(v => !v);
    else onClick?.(user?.id ?? user);
  };

  const handleStatusPick = async (statusId) => {
    setMenuOpen(false);
    try {
      await api.put('/presence/me', { state: statusId });
      onPresenceUpdate({ user_id: me.id, state: statusId, at: new Date().toISOString() });
    } catch (err) {
      console.error('[Presence] update failed:', err);
    }
  };

  return (
    <div className="group relative" ref={menuRef}>
      <button
        onClick={handleClick}
        aria-label={isMe ? t('friends.changeStatus') : displayName}
        className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors duration-150 hover:bg-hover ${isOff ? 'opacity-60 hover:opacity-90' : ''}`}
      >
        <span className="relative shrink-0">
          <Avatar
            src={user.avatar_url || user.avatar}
            username={user.username}
            alt={displayName}
            size={32}
            className={`block rounded-lg ${isOff ? 'grayscale' : ''}`}
          />
          {!isOff && (
            <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-[2.5px] ring-surface group-hover:ring-hover transition-colors shadow-sm ${
              state === 'online' ? 'bg-online shadow-online/30' :
              state === 'in_game' ? 'bg-ingame shadow-ingame/30' :
              state === 'idle' ? 'bg-idle shadow-idle/30' :
              state === 'dnd' ? 'bg-dnd shadow-dnd/30' : 'bg-online'
            }`} />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-1.5 truncate text-[12.5px] font-semibold leading-tight text-ink">
            <span className="truncate">{displayName}</span>
            {isMe && <span className="shrink-0 rounded bg-frost-soft px-1 text-[8.5px] font-bold uppercase text-ink-dim">{t('friends.you')}</span>}
          </span>
          <span className="truncate text-[10.5px] leading-snug">
            {inGameSub
              ? <span className="font-medium text-ingame">⛏ {inGameSub}</span>
              : isOff
                ? <span className="text-ink-faint"><LastSeen at={at} /></span>
                : <span className="text-ink-dim">{t(STATUS_LABEL_KEY[state] || 'layout.presence.online')}</span>}
          </span>
        </span>

        {isMe && (
          <svg className="shrink-0 text-ink-faint" width="10" height="6" viewBox="0 0 10 6">
            <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
          </svg>
        )}
      </button>

      {}
      {!isMe && (
        <button
          onClick={(e) => { e.stopPropagation(); openChatPane(user.id); }}
          aria-label={t('friends.sendMessage')}
          data-tooltip={t('friends.message')}
          className="absolute right-2 top-1/2 flex h-6.5 w-6.5 -translate-y-1/2 items-center justify-center rounded-md border border-stroke bg-overlay text-ink-dim opacity-0 transition-all duration-150 hover:border-stroke-strong hover:text-ink group-hover:opacity-100"
        >
          <MessageIcon />
        </button>
      )}

      <AnimatePresence>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-[399]" onClick={() => setMenuOpen(false)} />
            <motion.div
              className="absolute left-2 right-2 top-full z-[400] mt-1 rounded-xl border border-stroke bg-overlay p-1 shadow-[0_16px_48px_rgba(0,0,0,0.6)]"
              variants={popVariants} initial="initial" animate="animate" exit="exit"
            >
              <div className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
                {t('friends.chooseStatus')}
              </div>
              {STATUS_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  onClick={() => handleStatusPick(opt.id)}
                  className={[
                    'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[11.5px] font-medium transition-colors',
                    state === opt.id ? 'bg-frost-soft text-ink' : 'text-ink-mid hover:bg-hover hover:text-ink',
                  ].join(' ')}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: opt.dot }} />
                  {t(opt.labelKey)}
                  {state === opt.id && <span className="ml-auto text-[10px] text-ink-dim">✓</span>}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
