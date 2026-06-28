import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePresence } from '../../store/usePresence';
import { useUI } from '../../store/useUI';
import * as friendsApi from '../../lib/api/friends';
import UserRow from './UserRow';
import Avatar from '../common/Avatar';
import { useT } from '../../i18n';

function SectionTitle({ children }) {
  return (
    <div className="px-2 pb-1 pt-3 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
      {children}
    </div>
  );
}

function Section({ title, users, presenceByUser, onUserClick }) {
  if (users.length === 0) return null;
  return (
    <div>
      <SectionTitle>{title} — {users.length}</SectionTitle>
      {users.map(u => (
        <UserRow key={u.id} user={u} presence={presenceByUser[u.id]} onClick={onUserClick} />
      ))}
    </div>
  );
}

function RequestRow({ req, onAccept, onDecline }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const handle = async (fn) => {
    setBusy(true);
    try { await fn(); } catch {} finally { setBusy(false); }
  };
  return (
    <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-hover">
      <Avatar src={req.sender?.avatar_url} username={req.sender?.username} size={26} className="rounded-lg" />
      <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink-mid">
        {req.sender?.display_name || req.sender?.username || '?'}
      </span>
      <button
        disabled={busy}
        onClick={() => handle(onAccept)}
        aria-label={t('friends.accept')}
        className="flex h-6 w-6 items-center justify-center rounded-md bg-frost text-[11px] font-bold text-canvas transition-opacity hover:opacity-90 disabled:opacity-40"
      >✓</button>
      <button
        disabled={busy}
        onClick={() => handle(onDecline)}
        aria-label={t('friends.decline')}
        className="flex h-6 w-6 items-center justify-center rounded-md border border-stroke text-[11px] text-ink-dim transition-colors hover:border-stroke-strong hover:text-ink disabled:opacity-40"
      >✕</button>
    </div>
  );
}

export default function FriendsTab({ search }) {
  const t = useT();
  const {
    friends, presenceByUser, incomingRequests,
    loadFriends, loadRequests,
  } = usePresence();
  const { showProfile } = useUI();
  const [offlineOpen, setOfflineOpen] = useState(false);

  useEffect(() => { loadFriends(); }, []);
  useEffect(() => { loadRequests(); }, []);

  const q = search.toLowerCase();
  const match = (u) => {
    const name = (u.display_name || u.username || '').toLowerCase();
    return !q || name.includes(q);
  };

  const filtered = friends.filter(match);
  const byState = (s) => filtered.filter(u => (presenceByUser[u.id]?.state || 'offline') === s);
  const inGame = byState('in_game');
  const online = byState('online');
  const idle   = byState('idle');
  const dnd    = byState('dnd');
  const offline = filtered.filter(u => {
    const s = presenceByUser[u.id]?.state || 'offline';
    return s === 'offline' || s === 'invisible';
  });

  const offlineVisible = q ? true : offlineOpen;

  return (
    <div className="pb-2">
      {incomingRequests.length > 0 && (
        <div>
          <SectionTitle>{t('friends.incomingTitle')} — {incomingRequests.length}</SectionTitle>
          {incomingRequests.map((req) => (
            <RequestRow
              key={req.id}
              req={req}
              onAccept={async () => {
                await friendsApi.acceptFriendRequest(req.id);
                loadRequests();
                loadFriends();
              }}
              onDecline={async () => {
                await friendsApi.declineFriendRequest(req.id);
                loadRequests();
              }}
            />
          ))}
        </div>
      )}

      {filtered.length === 0 && incomingRequests.length === 0 && (
        <div className="px-3 py-8 text-center text-[12px] leading-relaxed text-ink-dim">
          {q ? t('friends.noResults') : t('friends.noFriends')}
        </div>
      )}

      <Section title={t('friends.sections.inGame')} users={inGame} presenceByUser={presenceByUser} onUserClick={showProfile} />
      <Section title={t('friends.sections.online')} users={online} presenceByUser={presenceByUser} onUserClick={showProfile} />
      <Section title={t('friends.sections.idle')}   users={idle}   presenceByUser={presenceByUser} onUserClick={showProfile} />
      <Section title={t('friends.sections.dnd')}    users={dnd}    presenceByUser={presenceByUser} onUserClick={showProfile} />

      {}
      {offline.length > 0 && (
        <div>
          <button
            onClick={() => setOfflineOpen(v => !v)}
            className="flex w-full items-center gap-1.5 px-2 pb-1 pt-3 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-ink-faint transition-colors hover:text-ink-dim"
          >
            <svg
              width="8" height="8" viewBox="0 0 10 6" fill="none"
              className={`transition-transform duration-200 ${offlineVisible ? 'rotate-180' : ''}`}
            >
              <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            {t('friends.sections.offline')} — {offline.length}
          </button>
          <AnimatePresence initial={false}>
            {offlineVisible && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
                className="overflow-hidden"
              >
                {offline.map(u => (
                  <UserRow key={u.id} user={u} presence={presenceByUser[u.id]} onClick={showProfile} />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
