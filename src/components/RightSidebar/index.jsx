import { useRef, useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import FriendsTab from './FriendsTab';
import RequestsTab from './RequestsTab';
import GroupsTab from '../Groups/GroupsTab';
import ThreadListPopover from '../Chat/ThreadListPopover';
import Avatar from '../common/Avatar';
import { useChat } from '../../store/useChat';
import { usePresence } from '../../store/usePresence';
import { useAuth } from '../../store/useAuth';
import { useUI } from '../../store/useUI';
import * as friendsApi from '../../lib/api/friends';
import { springSmooth, popVariants, tapIcon } from '../../lib/motion';
import { useT } from '../../i18n';

const TABS = [
  { id: 'friends',  labelKey: 'friends.tabs.friends' },
  { id: 'groups',   labelKey: 'friends.tabs.groups' },
  { id: 'requests', labelKey: 'friends.tabs.requests' },
];

const W_EXPANDED = 264;
const W_RAIL = 56;

const STATUS_RING = {
  online:  'ring-online',
  in_game: 'ring-ingame',
  idle:    'ring-idle',
  dnd:     'ring-dnd',
};

function ChevronIcon({ dir = 'right', size = 14 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      style={{ transform: dir === 'left' ? 'rotate(180deg)' : undefined }}
    >
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

function ChatIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  );
}

function BannedOverlay() {
  const t = useT();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-5 text-center">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" width="30" height="30" className="text-ink-faint">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
        <path d="M7 11V7a5 5 0 0110 0v4"/>
      </svg>
      <span className="text-[13px] font-semibold text-ink-mid">{t('friends.locked')}</span>
      <span className="text-[11.5px] leading-relaxed text-ink-dim">
        {t('friends.lockedDesc')}
      </span>
    </div>
  );
}

function AddFriendPopover({ open, onClose }) {
  const t = useT();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [addState, setAddState] = useState({});
  const me = useAuth(s => s.user);

  const launcherUsers     = usePresence(s => s.launcherUsers);
  const loadLauncherUsers = usePresence(s => s.loadLauncherUsers);
  const friends           = usePresence(s => s.friends);
  const outgoingRequests  = usePresence(s => s.outgoingRequests);
  const loadRequests      = usePresence(s => s.loadRequests);
  const loadFriends       = usePresence(s => s.loadFriends);

  useEffect(() => {
    if (open) {
      loadLauncherUsers({ reset: true });
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      setQuery('');
    }
  }, [open]);

  const friendIdSet = useMemo(() => new Set(friends.map(f => f.id)), [friends]);
  const sentIdSet   = useMemo(
    () => new Set(outgoingRequests.map(r => r.receiver?.id).filter(Boolean)),
    [outgoingRequests],
  );

  const q = query.trim().toLowerCase();
  const candidates = launcherUsers
    .filter(u => u.id !== me?.id && !friendIdSet.has(u.id))
    .filter(u => !q || (u.display_name || u.username || '').toLowerCase().includes(q))
    .slice(0, 30);

  const handleAdd = async (user) => {
    setAddState(s => ({ ...s, [user.id]: 'busy' }));
    try {
      const res = await friendsApi.sendFriendRequest(user.id);

      await Promise.all([
        loadRequests(),
        res?.state === 'accepted' ? loadFriends() : Promise.resolve(),
      ]);
      setAddState(s => { const n = { ...s }; delete n[user.id]; return n; });
    } catch (err) {
      setAddState(s => ({ ...s, [user.id]: 'error' }));
      setTimeout(() => setAddState(s => { const n = { ...s }; delete n[user.id]; return n; }), 2000);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <div className="fixed inset-0 z-[490]" onClick={onClose} />
          <motion.div
            className="absolute right-2 top-11 z-[500] flex max-h-80 w-60 flex-col overflow-hidden rounded-xl border border-stroke bg-overlay shadow-[0_16px_48px_rgba(0,0,0,0.6)]"
            variants={popVariants} initial="initial" animate="animate" exit="exit"
          >
            <div className="p-2.5 pb-1.5">
              <input
                ref={inputRef}
                className="w-full rounded-lg border border-stroke bg-elevated px-3 py-2 text-[12px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-stroke-focus"
                placeholder={t('friends.searchUser')}
                value={query}
                onChange={e => setQuery(e.target.value)}
                maxLength={32}
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-1.5">
              {candidates.length === 0 && (
                <div className="px-2 py-4 text-center text-[11.5px] text-ink-dim">
                  {q ? t('friends.noUserFound') : t('friends.noUserToAdd')}
                </div>
              )}
              {candidates.map(u => {
                const st = addState[u.id] ?? (sentIdSet.has(u.id) ? 'sent' : undefined);
                return (
                  <div key={u.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-hover">
                    <Avatar src={u.avatar_url} username={u.username} size={26} className="rounded-lg" />
                    <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink-mid">
                      {u.display_name || u.username}
                    </span>
                    <button
                      disabled={!!st}
                      onClick={() => !st && handleAdd(u)}
                      aria-label={st === 'sent' ? t('friends.requestSent') : t('friends.addFriend')}
                      className={[
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[13px] font-bold transition-colors',
                        st === 'sent'   ? 'bg-frost-soft text-ink-dim'
                        : st === 'error' ? 'bg-danger/15 text-danger'
                        : st === 'busy'  ? 'text-ink-faint'
                        : 'bg-frost-soft text-ink hover:bg-press',
                      ].join(' ')}
                    >
                      {st === 'busy' ? '…' : st === 'sent' ? '✓' : st === 'error' ? '✕' : '+'}
                    </button>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function Rail({ onExpand, onOpenChat }) {
  const t = useT();
  const friends        = usePresence(s => s.friends);
  const presenceByUser = usePresence(s => s.presenceByUser);
  const threads        = useChat(s => s.threads);
  const showProfile    = useUI(s => s.showProfile);

  const unreadByPeer = useMemo(() => {
    const m = {};
    for (const t of threads) if (t.peer?.id && t.unread_count > 0) m[t.peer.id] = t.unread_count;
    return m;
  }, [threads]);

  const totalUnread = threads.reduce((n, t) => n + (t.unread_count || 0), 0);

  const online = friends.filter(u => {
    const s = presenceByUser[u.id]?.state;
    return s && s !== 'offline' && s !== 'invisible';
  });

  return (
    <div className="flex h-full flex-col items-center" style={{ paddingTop: 8, paddingBottom: 10, gap: 0 }}>
      {}
      <motion.button
        whileTap={tapIcon}
        whileHover={{ backgroundColor: 'rgba(255,255,255,0.06)' }}
        onClick={onExpand}
        aria-label={t('friends.expandPanel')}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-dim transition-colors"
        style={{ marginBottom: 4, marginTop: 2 }}
      >
        <ChevronIcon dir="right" size={13} />
      </motion.button>

      {}
      {online.length > 0 && (
        <span
          className="mb-2 flex h-4 min-w-[18px] items-center justify-center rounded-full bg-frost/20 px-1 text-[8.5px] font-bold text-frost"
          style={{ letterSpacing: '0.02em' }}
        >
          {online.length}
        </span>
      )}

      {}
      <div className="mx-auto h-px w-7 bg-stroke" style={{ marginBottom: 10 }} />

      {}
      <div
        className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto"
        style={{ gap: 8, scrollbarWidth: 'none', paddingBottom: 6 }}
      >
        {online.map(u => {
          const state = presenceByUser[u.id]?.state || 'online';
          const dotColor =
            state === 'online'  ? '#22c55e' :
            state === 'in_game' ? '#3b82f6' :
            state === 'idle'    ? '#f59e0b' :
            state === 'dnd'     ? '#ef4444' : '#22c55e';
          return (
            <motion.button
              key={u.id}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => showProfile(u.id)}
              title={u.display_name || u.username}
              className="relative shrink-0"
              style={{ borderRadius: 10, width: 34, height: 34 }}
            >
              <Avatar
                src={u.avatar_url}
                username={u.username}
                size={34}
                className="block"
                style={{ borderRadius: 10 }}
              />
              {}
              <span
                className="absolute rounded-full ring-[2px] ring-canvas"
                style={{
                  width: 10, height: 10,
                  background: dotColor,
                  boxShadow: `0 0 5px ${dotColor}66`,
                  bottom: -1, right: -1,
                }}
              />
              {}
              {unreadByPeer[u.id] && (
                <span className="absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-frost px-0.5 text-[7.5px] font-extrabold text-canvas">
                  {unreadByPeer[u.id] > 9 ? '9+' : unreadByPeer[u.id]}
                </span>
              )}
            </motion.button>
          );
        })}

        {}
        {online.length === 0 && (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4"
            strokeLinecap="round" strokeLinejoin="round"
            width="16" height="16" className="text-ink-faint opacity-40 mt-1">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
        )}
      </div>

      {}
      <div className="mx-auto h-px w-7 bg-stroke" style={{ marginTop: 8, marginBottom: 10 }} />

      {}
      <motion.button
        whileTap={tapIcon}
        whileHover={{ scale: 1.06 }}
        onClick={onOpenChat}
        aria-label={t('friends.messages')}
        className="relative flex items-center justify-center rounded-xl border border-stroke bg-elevated text-ink-mid transition-colors hover:border-stroke-strong hover:text-ink"
        style={{ width: 36, height: 36 }}
      >
        <ChatIcon size={14} />
        {totalUnread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-frost px-0.5 text-[7.5px] font-extrabold text-canvas">
            {totalUnread > 99 ? '99+' : totalUnread}
          </span>
        )}
      </motion.button>
    </div>
  );
}

export default function RightSidebar() {
  const t = useT();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('friends');
  const [search, setSearch]       = useState('');
  const [chatOpen, setChatOpen]   = useState(false);
  const [addOpen, setAddOpen]     = useState(false);
  const [hydrated, setHydrated]   = useState(false);
  const collapsed = useUI(s => s.socialCollapsed);
  const setCollapsed = useUI(s => s.setSocialCollapsed);
  const { threads } = useChat();

  const loadLauncherUsers = usePresence(s => s.loadLauncherUsers);
  const loadRequests      = usePresence(s => s.loadRequests);
  const friendsList       = usePresence(s => s.friends);
  const presenceByUser    = usePresence(s => s.presenceByUser);
  const incomingRequests  = usePresence(s => s.incomingRequests);

  useEffect(() => {
    window.electronAPI?.store?.get('social.collapsed')
      .then(v => { if (typeof v === 'boolean') setCollapsed(v); })
      .catch(() => {})
      .finally(() => setHydrated(true));
  }, []);

  useEffect(() => { loadLauncherUsers({ reset: true }); }, []);
  useEffect(() => { loadRequests(); }, []);

  const toggleCollapsed = (next) => {
    setCollapsed(next);
    setAddOpen(false);
    setChatOpen(false);
    window.electronAPI?.store?.set('social.collapsed', next).catch(() => {});
  };

  const totalUnread = threads.reduce((n, t) => n + (t.unread_count || 0), 0);

  const onlineCount = friendsList.reduce((n, u) => {
    const s = presenceByUser[u.id]?.state;
    return n + (s && s !== 'offline' && s !== 'invisible' ? 1 : 0);
  }, 0);

  const width = collapsed ? W_RAIL : W_EXPANDED;

  if (user?.is_banned) {
    return (
      <aside className="flex shrink-0 flex-col" style={{ width: W_EXPANDED }}>
        <BannedOverlay />
      </aside>
    );
  }

  return (
    <motion.aside
      className="relative flex shrink-0 flex-col overflow-hidden"
      initial={false}

      animate={{ width }}
      transition={hydrated ? springSmooth : { duration: 0 }}
    >
      {}
      <motion.div
        className="absolute left-0 top-0 bottom-0 border-l border-stroke"
        style={{ width: W_RAIL }}
        animate={{
          opacity: collapsed ? 1 : 0,
          pointerEvents: collapsed ? 'auto' : 'none',
        }}
        transition={{ duration: 0.14 }}
      >
        <Rail
          onExpand={() => toggleCollapsed(false)}
          onOpenChat={() => { toggleCollapsed(false); setTimeout(() => setChatOpen(true), 220); }}
        />
      </motion.div>

      {}
      <motion.div
        className="absolute left-0 top-0 bottom-0 flex flex-col"
        style={{ width: W_EXPANDED }}
        animate={{
          opacity: !collapsed ? 1 : 0,
          pointerEvents: !collapsed ? 'auto' : 'none',
        }}
        transition={{ duration: 0.12 }}
      >
        {}
        <div className="relative flex items-center justify-between py-2 pl-4 pr-2">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-[12.5px] font-semibold tracking-tight text-ink">{t('friends.social')}</span>
            {onlineCount > 0 && (
              <span className="text-[10.5px] font-medium text-ink-dim">{t('layout.onlineCount', { count: onlineCount })}</span>
            )}
          </div>
          <div className="flex items-center gap-0.5">
            <motion.button
              whileTap={tapIcon}
              onClick={() => setAddOpen(v => !v)}
              aria-label={t('friends.addFriend')}
              className={[
                'flex h-7 w-7 items-center justify-center rounded-lg text-[15px] font-semibold transition-colors',
                addOpen ? 'bg-frost-soft text-ink' : 'text-ink-dim hover:bg-hover hover:text-ink',
              ].join(' ')}
            >
              +
            </motion.button>
            <motion.button
              whileTap={tapIcon}
              onClick={() => toggleCollapsed(true)}
              aria-label={t('friends.collapsePanel')}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-dim transition-colors hover:bg-hover hover:text-ink"
            >
              <ChevronIcon />
            </motion.button>
          </div>
          <AddFriendPopover open={addOpen} onClose={() => setAddOpen(false)} />
        </div>

        {}
        <div className="mx-3 flex rounded-lg bg-elevated p-0.5">
          {TABS.map(({ id, labelKey }) => (
            <button
              key={id}
              onClick={() => { setActiveTab(id); setSearch(''); }}
              className={[
                'relative flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition-colors',
                activeTab === id ? 'text-ink' : 'text-ink-dim hover:text-ink-mid',
              ].join(' ')}
            >
              {activeTab === id && (
                <motion.span
                  layoutId="rs-tab-pill"
                  transition={springSmooth}
                  className="absolute inset-0 rounded-md bg-overlay shadow-[0_1px_4px_rgba(0,0,0,0.4)]"
                />
              )}
              <span className="relative z-10">{t(labelKey)}</span>
              {id === 'requests' && incomingRequests.length > 0 && (
                <span className="relative z-10 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-frost px-1 text-[8.5px] font-extrabold text-canvas">
                  {incomingRequests.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {}
        {activeTab === 'friends' && (
          <div className="relative mx-3 mt-2">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              className="w-full rounded-lg border border-stroke bg-elevated py-1.5 pl-8 pr-7 text-[12px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-stroke-focus"
              placeholder={t('friends.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[13px] text-ink-dim hover:text-ink"
                onClick={() => setSearch('')}
              >×</button>
            )}
          </div>
        )}

        {}
        <div className="relative mt-1.5 min-h-0 flex-1">
          <div className={`absolute inset-0 overflow-y-auto px-2 ${activeTab === 'friends' ? '' : 'pointer-events-none invisible'}`}>
            <FriendsTab search={search} />
          </div>
          <div className={`absolute inset-0 overflow-y-auto px-2 ${activeTab === 'groups' ? '' : 'pointer-events-none invisible'}`}>
            <GroupsTab />
          </div>
          <div className={`absolute inset-0 overflow-y-auto px-2 ${activeTab === 'requests' ? '' : 'pointer-events-none invisible'}`}>
            <RequestsTab />
          </div>
        </div>

        {}
        <div className="relative p-2.5">
          <ThreadListPopover open={chatOpen} onClose={() => setChatOpen(false)} anchorBottom />
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={() => setChatOpen(v => !v)}
            aria-label={t('friends.messages')}
            className={[
              'flex w-full items-center justify-center gap-2 rounded-lg border py-2 text-[12px] font-semibold transition-colors',
              chatOpen
                ? 'border-stroke-strong bg-overlay text-ink'
                : 'border-stroke bg-elevated text-ink-mid hover:border-stroke-strong hover:text-ink',
            ].join(' ')}
          >
            <ChatIcon />
            {t('friends.chat')}
            {totalUnread > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-frost px-1 text-[9px] font-extrabold text-canvas">
                {totalUnread > 99 ? '99+' : totalUnread}
              </span>
            )}
          </motion.button>
        </div>
      </motion.div>
    </motion.aside>
  );
}
