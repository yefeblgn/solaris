import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { useUI } from '../../store/useUI';
import { acceptFriendRequest, declineFriendRequest } from '../../lib/api/friends';
import { usePresence } from '../../store/usePresence';
import { useT } from '../../i18n';

const DISMISS_MS = 5000;
const TICK_MS    = 50;

const VARIANTS = {
  initial: { opacity: 0, x: 72, scale: 0.94 },
  animate: { opacity: 1, x: 0,  scale: 1    },
  exit:    { opacity: 0, x: 72, scale: 0.94  },
};
const TRANSITION = { duration: 0.28, ease: [0.4, 0, 0.2, 1] };

function useProgressTimer(onDone) {
  const [progress, setProgress]  = useState(100);
  const remainingRef = useRef(DISMISS_MS);
  const startRef     = useRef(null);
  const timerRef     = useRef(null);
  const tickRef      = useRef(null);

  const clearAll = () => {
    clearTimeout(timerRef.current);
    clearInterval(tickRef.current);
  };

  const start = () => {
    startRef.current = Date.now();
    timerRef.current = setTimeout(onDone, remainingRef.current);
    tickRef.current  = setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      const rem = remainingRef.current - elapsed;
      setProgress(Math.max(0, (rem / DISMISS_MS) * 100));
    }, TICK_MS);
  };

  const pause = () => {
    const elapsed = Date.now() - (startRef.current || Date.now());
    remainingRef.current = Math.max(0, remainingRef.current - elapsed);
    clearAll();
  };

  const resume = () => start();

  useEffect(() => {
    start();
    return clearAll;
  }, []);

  return { progress, pause, resume, clearAll };
}

function ProgressBar({ progress, colorClass }) {
  return (
    <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/5">
      <div
        className={`h-full transition-all duration-75 ease-linear rounded-tr-[2px] ${colorClass}`}
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

function Toast({ toast }) {
  const t = useT();
  const removeToast = useUI((s) => s.removeToast);
  const dismiss = () => removeToast(toast.id);

  const { progress, pause, resume, clearAll } = useProgressTimer(dismiss);

  useEffect(() => {
    try {
      const audio = new Audio('./sounds/notification.mp3');
      audio.volume = 0.3;
      audio.play().catch(() => {});
    } catch {}
  }, []);

  async function handleAccept() {
    clearAll();
    try {
      await acceptFriendRequest(toast.payload.id);
      usePresence.getState().loadFriends();
      usePresence.getState().loadRequests();
    } catch {}
    dismiss();
  }

  async function handleDecline() {
    clearAll();
    try {
      await declineFriendRequest(toast.payload.id);
      usePresence.getState().loadRequests();
    } catch {}
    dismiss();
  }

  const baseProps = {
    layout: true,
    variants: VARIANTS,
    initial: 'initial',
    animate: 'animate',
    exit: 'exit',
    transition: TRANSITION,
    onMouseEnter: pause,
    onMouseLeave: resume,
  };

  if (toast.type === 'chat.message') {
    const { peerName, preview, sender_id } = toast.payload || {};
    return (
      <motion.div
        {...baseProps}
        className="pointer-events-auto flex gap-3 w-[300px] p-[14px_14px_18px_14px] rounded-lg border bg-surface/95 backdrop-blur-md shadow-2xl relative overflow-hidden border-stroke-strong/60"
        onClick={() => { if (sender_id) useUI.getState().openChatPane(sender_id); dismiss(); }}
        style={{ cursor: 'pointer' }}
      >
        <div className="w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center mt-0.5 bg-silver/10 text-silver">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
        </div>
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <p className="m-0 text-[12.5px] leading-relaxed text-ink/90 font-normal"><span className="font-bold text-ink">{peerName || t('misc.toast.message')}</span></p>
          {preview && <p className="m-0 text-[11.5px] text-ink-mid truncate max-w-[240px]">{preview}</p>}
        </div>
        <button className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full border-none bg-transparent text-ink-dim hover:bg-hover hover:text-ink text-[10px] cursor-pointer flex items-center justify-center p-0 transition-colors" onClick={(e) => { e.stopPropagation(); dismiss(); }}>✕</button>
        <ProgressBar progress={progress} colorClass="bg-silver/40" />
      </motion.div>
    );
  }

  if (toast.type === 'friend.request') {
    const username = toast.payload?.from_username ?? t('misc.toast.someone');
    return (
      <motion.div {...baseProps} className="pointer-events-auto flex gap-3 w-[300px] p-[14px_14px_18px_14px] rounded-lg border bg-surface/95 backdrop-blur-md shadow-2xl relative overflow-hidden border-stroke-strong/60">
        <div className="w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center mt-0.5 bg-silver/10 text-silver">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>
        </div>
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <p className="m-0 text-[12.5px] leading-relaxed text-ink/90 font-normal"><span className="font-bold text-ink">{username}</span> {t('misc.toast.friendRequest')}</p>
          <div className="flex gap-1.5">
            <button className="flex-1 py-1.5 rounded-md text-[11.5px] font-semibold transition-all duration-150 select-none active:scale-95 cursor-pointer bg-frost text-canvas hover:bg-white" onClick={handleAccept}>{t('misc.toast.accept')}</button>
            <button className="flex-1 py-1.5 rounded-md text-[11.5px] font-semibold transition-all duration-150 select-none active:scale-95 cursor-pointer bg-hover border border-stroke text-ink-mid hover:bg-press hover:text-ink" onClick={handleDecline}>{t('misc.toast.decline')}</button>
          </div>
        </div>
        <button className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full border-none bg-transparent text-ink-dim hover:bg-hover hover:text-ink text-[10px] cursor-pointer flex items-center justify-center p-0 transition-colors" onClick={dismiss}>✕</button>
        <ProgressBar progress={progress} colorClass="bg-silver/40" />
      </motion.div>
    );
  }

  if (toast.type === 'friend.accepted') {
    const username = toast.payload?.by_username ?? t('misc.toast.someone2');
    return (
      <motion.div {...baseProps} className="pointer-events-auto flex gap-3 w-[300px] p-[14px_14px_18px_14px] rounded-lg border bg-surface/95 backdrop-blur-md shadow-2xl relative overflow-hidden border-online/20">
        <div className="w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center mt-0.5 bg-online/10 text-online">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <p className="m-0 text-[12.5px] leading-relaxed text-ink/90 font-normal"><span className="font-bold text-ink">{username}</span> {t('misc.toast.acceptedRequest')}</p>
          <p className="m-0 text-[11.5px] text-ink-mid">{t('misc.toast.nowFriends')}</p>
        </div>
        <button className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full border-none bg-transparent text-ink-dim hover:bg-hover hover:text-ink text-[10px] cursor-pointer flex items-center justify-center p-0 transition-colors" onClick={dismiss}>✕</button>
        <ProgressBar progress={progress} colorClass="bg-online/50" />
      </motion.div>
    );
  }

  if (toast.type === 'friend.online') {
    const { username, state } = toast.payload || {};
    return (
      <motion.div
        {...baseProps}
        className="pointer-events-auto flex gap-3 w-[300px] p-[14px_14px_18px_14px] rounded-lg border bg-surface/95 backdrop-blur-md shadow-2xl relative overflow-hidden border-stroke-strong/40"
        onClick={() => { if (toast.payload?.userId) useUI.getState().showProfile(toast.payload.userId); dismiss(); }}
        style={{ cursor: 'pointer' }}
      >
        <div className="w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center mt-0.5 bg-online/10 text-online">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
        </div>
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <p className="m-0 text-[12.5px] leading-relaxed text-ink/90 font-normal"><span className="font-bold text-ink">{username || t('misc.toast.friend')}</span> {t('misc.toast.cameOnline')}</p>
          {state === 'in_game' && <p className="m-0 text-[11.5px] text-ink-mid">{t('misc.toast.playing')}</p>}
        </div>
        <button className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full border-none bg-transparent text-ink-dim hover:bg-hover hover:text-ink text-[10px] cursor-pointer flex items-center justify-center p-0 transition-colors" onClick={(e) => { e.stopPropagation(); dismiss(); }}>✕</button>
        <ProgressBar progress={progress} colorClass="bg-online/40" />
      </motion.div>
    );
  }

  if (toast.type === 'server.started') {
    const { serverName } = toast.payload || {};
    return (
      <motion.div
        {...baseProps}
        className="pointer-events-auto flex gap-3 w-[300px] p-[14px_14px_18px_14px] rounded-lg border bg-surface/95 backdrop-blur-md shadow-2xl relative overflow-hidden border-stroke-strong/40"
        onClick={() => { useUI.getState().setActiveTab('servers'); dismiss(); }}
        style={{ cursor: 'pointer' }}
      >
        <div className="w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center mt-0.5 bg-silver/10 text-silver">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="2" width="20" height="8" rx="2" ry="2"/>
            <rect x="2" y="14" width="20" height="8" rx="2" ry="2"/>
            <line x1="6" y1="6" x2="6.01" y2="6"/>
            <line x1="6" y1="18" x2="6.01" y2="18"/>
          </svg>
        </div>
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <p className="m-0 text-[12.5px] leading-relaxed text-ink/90 font-normal">{t('misc.toast.serverReady')}</p>
          {serverName && <p className="m-0 text-[11.5px] text-ink-mid">{serverName}</p>}
        </div>
        <button className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full border-none bg-transparent text-ink-dim hover:bg-hover hover:text-ink text-[10px] cursor-pointer flex items-center justify-center p-0 transition-colors" onClick={(e) => { e.stopPropagation(); dismiss(); }}>✕</button>
        <ProgressBar progress={progress} colorClass="bg-silver/40" />
      </motion.div>
    );
  }

  if (toast.type === 'friend.removed') {
    return (
      <motion.div {...baseProps} className="pointer-events-auto flex gap-3 w-[300px] p-[14px_14px_18px_14px] rounded-lg border bg-surface/95 backdrop-blur-md shadow-2xl relative overflow-hidden border-danger/20">
        <div className="w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center mt-0.5 bg-danger/10 text-danger">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <line x1="23" y1="11" x2="17" y2="11"/>
          </svg>
        </div>
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <p className="m-0 text-[12.5px] leading-relaxed text-ink/90 font-normal">{t('misc.toast.friendRemoved')}</p>
          <p className="m-0 text-[11.5px] text-ink-mid">{t('misc.toast.friendListUpdated')}</p>
        </div>
        <button className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full border-none bg-transparent text-ink-dim hover:bg-hover hover:text-ink text-[10px] cursor-pointer flex items-center justify-center p-0 transition-colors" onClick={dismiss}>✕</button>
        <ProgressBar progress={progress} colorClass="bg-danger/55" />
      </motion.div>
    );
  }

  return (
    <motion.div {...baseProps} className="pointer-events-auto flex gap-3 w-[300px] p-[14px_14px_18px_14px] rounded-lg border bg-surface/95 backdrop-blur-md shadow-2xl relative overflow-hidden border-stroke/60">
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        <p className="m-0 text-[12.5px] leading-relaxed text-ink/90 font-normal">{toast.message ?? t('misc.toast.notification')}</p>
      </div>
      <button className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full border-none bg-transparent text-ink-dim hover:bg-hover hover:text-ink text-[10px] cursor-pointer flex items-center justify-center p-0 transition-colors" onClick={dismiss}>✕</button>
      <ProgressBar progress={progress} colorClass="bg-white/20" />
    </motion.div>
  );
}

export default function ToastStack() {
  const toasts = useUI((s) => s.toasts);
  return createPortal(
    <div className="fixed bottom-6 left-5 z-[9999] flex flex-col gap-2.5 items-start pointer-events-none">
      <AnimatePresence initial={false} mode="sync">
        {toasts.map((t) => <Toast key={t.id} toast={t} />)}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
