import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import BanBanner from '../Ban/BanBanner';
import * as friendsApi from '../../lib/api/friends';
import * as presenceApi from '../../lib/api/presence';
import {
  ChevronDown, Bell, Minus, Maximize2, X,
  Settings, LogOut, ExternalLink,
} from '../../icons/index';
import BlgnLogo from '../../icons/BlgnLogo';
import Avatar from '../common/Avatar';
import BadgeList from '../common/BadgeList';
import { useUI } from '../../store/useUI';
import { usePresence } from '../../store/usePresence';
import { useChat } from '../../store/useChat';
import { useWallet } from '../../store/useWallet';
import { useT } from '../../i18n';
import { popVariants } from '../../lib/motion';

const PRESENCE_OPTS = [
  { state: 'online',    labelKey: 'layout.presence.online',    color: 'var(--color-online)'  },
  { state: 'idle',      labelKey: 'layout.presence.idle',      color: 'var(--color-idle)'    },
  { state: 'dnd',       labelKey: 'layout.presence.dnd',       color: 'var(--color-dnd)'     },
  { state: 'invisible', labelKey: 'layout.presence.invisible', color: 'var(--color-offline)' },
];

const TAB_LABEL_KEYS = {
  home: 'layout.nav.home',
  servers: 'layout.nav.servers',
  discover: 'layout.nav.discover',
  mods: 'layout.nav.mods',
  profiles: 'layout.nav.profiles',
  news: 'layout.nav.news',
  quests: 'layout.nav.quests',
  personalization: 'layout.nav.personalization',
};

const menuItemCls =
  'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[12.5px] font-medium ' +
  'text-ink-mid transition-colors duration-150 hover:bg-hover hover:text-ink';

function MenuSep() {
  return <div className="mx-2 my-1 h-px bg-stroke" />;
}

function useClickOutside(open, setOpen) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open, setOpen]);
  return ref;
}

function LogoDropdown({ onLogout }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, setOpen);

  return (
    <div className="titlebar-no-drag relative" ref={ref}>
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 transition-colors duration-150 hover:bg-hover"
      >
        <BlgnLogo size={20} />
        <span className="font-display text-[13px] font-semibold tracking-tight text-ink">Solaris</span>
        <ChevronDown
          size={13}
          className={`text-ink-dim transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute left-0 top-[calc(100%+6px)] z-[500] w-44 rounded-lg border border-stroke bg-overlay p-1 shadow-[0_16px_48px_rgba(0,0,0,0.6)]"
            variants={popVariants} initial="initial" animate="animate" exit="exit"
          >
            <button className={menuItemCls} onClick={() => {
              setOpen(false);
              window.electronAPI?.shell?.openExternal?.('https://discord.gg/yourserver');
            }}>
              <ExternalLink size={14} /> Discord
            </button>
            <button className={menuItemCls} onClick={() => {
              setOpen(false);
              window.electronAPI?.shell?.openExternal?.('https://example.com');
            }}>
              <ExternalLink size={14} /> Website
            </button>
            <MenuSep />
            <button
              className={`${menuItemCls} text-danger/80 hover:text-danger`}
              onClick={() => { setOpen(false); onLogout?.(); }}
            >
              <LogOut size={14} /> {t('layout.logout')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatusDot({ color, size = 8, ringClass = 'ring-canvas' }) {
  return (
    <span
      className={`absolute -bottom-px -right-px rounded-full ring-2 ${ringClass}`}
      style={{ background: color, width: size, height: size }}
    />
  );
}

function UserDropdown({ user, onLogout, onSettings }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, setOpen);
  const presenceByUser = usePresence(s => s.presenceByUser);
  const isBanned = Boolean(user?.is_banned);

  const liveState = user ? presenceByUser[user.id]?.state : undefined;
  const [currentPresence, setCurrentPresence] = useState(
    liveState && liveState !== 'in_game' ? liveState : 'online'
  );

  const handleSetPresence = (state) => {
    setCurrentPresence(state);
    
    usePresence.getState().setMyPresenceState(state);
    presenceApi.setMyPresence(state).catch(() => {});
  };

  if (!user) return null;
  const name = user.display_name || user.username || '';
  const activeDot = PRESENCE_OPTS.find(o => o.state === currentPresence) || PRESENCE_OPTS[0];

  return (
    <div className="titlebar-no-drag relative" ref={ref}>
      <button
        onClick={() => setOpen(v => !v)}
        aria-label={name}
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors duration-150 hover:bg-hover"
      >
        <div className="relative">
          <Avatar src={user.avatar_url} username={user.username} size={24} className="rounded-lg" />
          <StatusDot color={activeDot.color} size={8} />
        </div>
        <span className="max-w-[120px] truncate text-[12.5px] font-semibold text-ink">{user.username}</span>
        {user.plus_active && (
          <span className="rounded bg-frost px-1.5 py-px text-[9px] font-extrabold tracking-wide text-canvas">PLUS</span>
        )}
        <ChevronDown
          size={12}
          className={`text-ink-dim transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute right-0 top-[calc(100%+6px)] z-[500] w-64 overflow-hidden rounded-xl border border-stroke bg-overlay shadow-[0_16px_48px_rgba(0,0,0,0.6)]"
            variants={popVariants} initial="initial" animate="animate" exit="exit"
          >
            {}
            <div className="relative">
              <div
                className={`h-16 ${user.banner_url ? 'bg-cover bg-center' : 'bg-gradient-to-br from-elevated to-overlay'}`}
                style={user.banner_url ? { backgroundImage: `url(${user.banner_url})` } : undefined}
              />
              <div className="relative -mt-7 px-3.5">
                <div className="relative inline-block">
                  <Avatar src={user.avatar_url} username={user.username} size={56} className="rounded-xl ring-4 ring-overlay" />
                  <StatusDot color={activeDot.color} size={13} ringClass="ring-overlay" />
                </div>
              </div>
              <div className="px-3.5 pb-3 pt-1.5">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[14px] font-bold text-ink">{name}</span>
                  {user.plus_active && (
                    <span className="rounded bg-frost px-1.5 py-px text-[9px] font-extrabold tracking-wide text-canvas">PLUS</span>
                  )}
                </div>
                <div className="text-[12px] text-ink-dim">@{user.username}</div>
                {user.badges?.length > 0 && (
                  <div className="mt-1.5"><BadgeList badges={user.badges} size={20} /></div>
                )}
              </div>
            </div>

            <MenuSep />
            {isBanned ? (
              <div className="px-3.5 py-2 text-[11px] font-medium text-danger/70">
                {t('layout.status')} — {t('layout.accountBanned')}
              </div>
            ) : (
              <div className="px-2 py-1.5">
                <span className="px-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-faint">{t('layout.status')}</span>
                <div className="mt-1 grid grid-cols-2 gap-1">
                  {PRESENCE_OPTS.map(opt => (
                    <button
                      key={opt.state}
                      onClick={() => handleSetPresence(opt.state)}
                      className={[
                        'flex items-center gap-2 rounded-md px-2 py-1.5 text-[11.5px] font-medium transition-colors duration-150',
                        currentPresence === opt.state
                          ? 'bg-frost-soft text-ink'
                          : 'text-ink-mid hover:bg-hover hover:text-ink',
                      ].join(' ')}
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: opt.color }} />
                      {t(opt.labelKey)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <MenuSep />
            <div className="p-1">
              <button className={menuItemCls} onClick={() => { setOpen(false); onSettings?.(); }}>
                <Settings size={14} /> {t('layout.settings')}
              </button>
              <button
                className={`${menuItemCls} text-danger/80 hover:text-danger`}
                onClick={() => { setOpen(false); onLogout?.(); }}
              >
                <LogOut size={14} /> {t('layout.logout')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SuncoinWidget() {
  const t = useT();
  const balance = useWallet((s) => s.balance);
  const setActiveTab = useUI((s) => s.setActiveTab);
  const setPersonalizationTab = useUI((s) => s.setPersonalizationTab);
  return (
    <button
      className="titlebar-no-drag flex items-center gap-1.5 rounded-full border border-stroke bg-elevated px-3 py-1.5 transition-colors duration-150 hover:border-stroke-strong hover:bg-overlay"
      onClick={() => {
        setActiveTab('personalization');
        setPersonalizationTab('store');
      }}
      data-tooltip={t('layout.suncoinBalance')}
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="var(--color-silver)" />
        <text x="12" y="16.5" textAnchor="middle" fontSize="12.5" fill="#1c1c21" fontWeight="bold">S</text>
      </svg>
      <span className="text-[12px] font-bold tabular-nums text-ink">{balance.toLocaleString()}</span>
    </button>
  );
}

function NotifBell() {
  const t = useT();
  const threads = useChat(s => s.threads);
  const unreadChat = threads.reduce((acc, th) => acc + (th.unread_count || 0), 0);
  const { incomingRequests, loadRequests, loadFriends } = usePresence();
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState([]);
  const ref = useClickOutside(open, setOpen);

  useEffect(() => {
    if (!open) return;
    setRequests(incomingRequests);
  }, [open, incomingRequests]);

  const total = unreadChat + incomingRequests.length;

  const handleAccept = async (req) => {
    await friendsApi.acceptFriendRequest(req.id).catch(() => {});
    loadFriends();
    loadRequests();
  };
  const handleDecline = async (req) => {
    await friendsApi.declineFriendRequest(req.id).catch(() => {});
    loadRequests();
  };

  const unreadThreads = threads.filter(th => (th.unread_count || 0) > 0);

  return (
    <div className="titlebar-no-drag relative" ref={ref}>
      <button
        aria-label={t('layout.notifications')}
        onClick={() => setOpen(v => !v)}
        className="relative flex h-8 w-8 items-center justify-center rounded-lg text-ink-dim transition-colors duration-150 hover:bg-hover hover:text-ink"
      >
        <Bell size={16} />
        {total > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-frost px-1 text-[9px] font-extrabold text-canvas">
            {total > 9 ? '9+' : total}
          </span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute right-0 top-[calc(100%+6px)] z-[500] w-72 overflow-hidden rounded-xl border border-stroke bg-overlay shadow-[0_16px_48px_rgba(0,0,0,0.6)]"
            variants={popVariants} initial="initial" animate="animate" exit="exit"
          >
            <div className="px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
              {t('layout.notifications')}
            </div>
            {requests.length === 0 && unreadThreads.length === 0 && (
              <div className="px-3.5 pb-4 pt-1 text-center text-[12px] text-ink-dim">{t('layout.noNotifications')}</div>
            )}
            {requests.map(req => (
              <div key={req.id} className="flex items-start gap-2.5 px-3.5 py-2 transition-colors hover:bg-hover">
                <img
                  src={req.sender?.avatar_url || 'https://cdn.discordapp.com/embed/avatars/0.png'}
                  alt={req.sender?.username}
                  className="mt-0.5 h-8 w-8 rounded-full"
                  onError={e => { e.currentTarget.src = 'https://cdn.discordapp.com/embed/avatars/0.png'; }}
                />
                <div className="min-w-0 flex-1">
                  <span className="block text-[12px] leading-snug text-ink-mid">
                    <b className="text-ink">{req.sender?.display_name || req.sender?.username}</b> {t('layout.sentFriendRequest')}
                  </span>
                  <div className="mt-1.5 flex gap-1.5">
                    <button
                      className="rounded-md bg-frost px-2.5 py-1 text-[11px] font-bold text-canvas transition-opacity hover:opacity-90"
                      onClick={() => handleAccept(req)}
                    >{t('layout.accept')}</button>
                    <button
                      className="rounded-md border border-stroke px-2.5 py-1 text-[11px] font-semibold text-ink-mid transition-colors hover:border-stroke-strong hover:text-ink"
                      onClick={() => handleDecline(req)}
                    >{t('layout.decline')}</button>
                  </div>
                </div>
              </div>
            ))}
            {unreadThreads.map(thread => (
              <div key={thread.id} className="flex cursor-pointer items-center gap-2.5 px-3.5 py-2 transition-colors hover:bg-hover" onClick={() => setOpen(false)}>
                <img
                  src={thread.peer?.avatar_url || 'https://cdn.discordapp.com/embed/avatars/0.png'}
                  alt={thread.peer?.username}
                  className="h-8 w-8 rounded-full"
                  onError={e => { e.currentTarget.src = 'https://cdn.discordapp.com/embed/avatars/0.png'; }}
                />
                <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                  <span className="truncate text-[12px] text-ink-mid">
                    <b className="text-ink">{thread.peer?.display_name || thread.peer?.username}</b> {t('layout.sentMessage')}
                  </span>
                  <span className="shrink-0 rounded-full bg-frost-soft px-2 py-0.5 text-[10px] font-bold text-ink">
                    {t('layout.newCount', { count: thread.unread_count })}
                  </span>
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function WindowControls() {
  const t = useT();
  const handleClose = async () => {
    const closeBehavior = await window.electronAPI?.store?.get('settings.closeBehavior') || 'tray';
    if (closeBehavior === 'tray') {
      window.electronAPI?.window?.close();
    } else {
      window.electronAPI?.app?.quit?.() || window.electronAPI?.window?.close();
    }
  };

  const btnCls =
    'flex h-7 w-7 items-center justify-center rounded-md text-ink-dim transition-colors duration-150';

  return (
    <div className="titlebar-no-drag flex items-center gap-0.5">
      <button className={`${btnCls} hover:bg-hover hover:text-ink`} onClick={() => window.electronAPI?.window?.minimize()} aria-label={t('common.minimize')}>
        <Minus size={12} />
      </button>
      <button className={`${btnCls} hover:bg-hover hover:text-ink`} onClick={() => window.electronAPI?.window?.maximize()} aria-label={t('layout.fitScreen')}>
        <Maximize2 size={11} />
      </button>
      <button className={`${btnCls} hover:bg-danger hover:text-white`} onClick={handleClose} aria-label={t('common.close')}>
        <X size={13} />
      </button>
    </div>
  );
}

export default function TopBar({ user, onLogout }) {
  const t = useT();
  const activeTab = useUI(s => s.activeTab);
  const openSettings = useUI(s => s.openSettings);
  const onlineCount = usePresence(s => s.totalOnline);

  return (
    <div className="z-[100] shrink-0">
      <header className="titlebar-drag flex h-[52px] items-center justify-between pl-3 pr-2">
        {}
        <div className="flex min-w-0 items-center gap-3">
          <LogoDropdown onLogout={onLogout} />
          <div className="h-4 w-px bg-stroke" />
          {onlineCount > 0 && (
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-dim">
              <span className="h-1.5 w-1.5 rounded-full bg-online" />
              {t('layout.onlineCount', { count: onlineCount.toLocaleString() })}
            </span>
          )}
          <span className="truncate text-[12.5px] font-medium text-ink-mid">
            {t(TAB_LABEL_KEYS[activeTab] || 'layout.nav.home')}
          </span>
        </div>

        {}
        <div className="flex items-center gap-1.5">
          {!user?.plus_active && (
            <div className="titlebar-no-drag mr-1 flex items-center">
              <button
                onClick={() => window.electronAPI?.shell?.openExternal?.('https://example.com/plus')}
                className="relative overflow-hidden rounded-lg px-3.5 py-1 text-[11px] font-bold text-white shadow-[0_0_12px_rgba(158,56,255,0.45)] transition-all hover:scale-105 hover:shadow-[0_0_18px_rgba(158,56,255,0.65)] active:scale-95 cursor-pointer select-none"
                style={{
                  background: 'linear-gradient(135deg, #FFA15A 0%, #9E38FF 100%)',
                  border: '1px solid rgba(255, 161, 90, 0.4)'
                }}
              >
                {t('layout.getPlus')}
              </button>
            </div>
          )}
          <SuncoinWidget />
          <NotifBell />
          <UserDropdown
            user={user}
            onLogout={onLogout}
            onSettings={() => openSettings({ tab: user?.is_banned ? 'game' : 'account' })}
          />
          <div className="mx-1 h-4 w-px bg-stroke" />
          <WindowControls />
        </div>
      </header>

      {}
      <AnimatePresence>
        {user?.is_banned && <BanBanner key="ban-banner" user={user} />}
      </AnimatePresence>
    </div>
  );
}
