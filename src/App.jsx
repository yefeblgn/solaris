import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import LoginScreen from './components/LoginScreen';
import MainLauncher from './components/MainLauncher';

import UpdateBanner from './components/UpdateBanner';
import CloseModal from './components/CloseModal';
import { useAuth } from './store/useAuth';
import { connect as wsConnect, disconnect as wsDisconnect, reconnectNow } from './lib/ws/socket';
import * as presenceApi from './lib/api/presence';
import { registerHandlers } from './lib/ws/handlers';
import { usePresence } from './store/usePresence';
import { useChat } from './store/useChat';
import { useWallet } from './store/useWallet';
import { useAudioSettings } from './store/useAudioSettings';
import { useAccessibility, applyAccessibility } from './store/useAccessibility';
import { useSolarisSettings } from './store/useSolarisSettings';
import ToastStack from './components/common/ToastStack';
import ConfirmModal from './components/common/ConfirmModal';
import TooltipLayer from './components/common/TooltipLayer';
import { setForcedLogoutHandler } from './lib/api/client';
import { t } from './i18n';

const PAGE_VARIANTS = {
  initial: { opacity: 0, scale: 0.97, filter: 'blur(8px)' },
  animate: { opacity: 1, scale: 1,    filter: 'blur(0px)' },
  exit:    { opacity: 0, scale: 1.02, filter: 'blur(8px)' },
};

const PAGE_TRANSITION = {
  duration: 0.45,
  ease: [0.4, 0, 0.2, 1],
};

function dismissBootLoader() {
  const el = document.getElementById('boot-loader');
  if (!el || el.classList.contains('bl-hide')) return;
  
  el.classList.add('bl-done');
  setTimeout(() => {
    el.classList.add('bl-hide');
    setTimeout(() => el.remove(), 600);
  }, 240);
}

export default function App() {

  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  const init = useAuth((s) => s.init);
  const refreshMe = useAuth((s) => s.refreshMe);
  const logout = useAuth((s) => s.logout);

  const [pendingJoin, setPendingJoin] = useState(null);

  const [bootMinDone, setBootMinDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setBootMinDone(true), 1700);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (ready && bootMinDone) dismissBootLoader();
  }, [ready, bootMinDone]);

  useEffect(() => {
    const api = window.electronAPI?.updater;
    if (!api) return;
    const setMsg = (txt) => {
      const el = document.getElementById('bl-update');
      if (el) { el.textContent = txt; el.classList.add('bl-show'); }
    };
    const offs = [
      api.onAvailable?.(() => setMsg(t('app.update.found'))),
      api.onProgress?.((p) => setMsg(t('app.update.downloading', { percent: Math.round(p?.percent || 0) }))),
      api.onDownloaded?.(() => setMsg(t('app.update.ready'))),
    ];
    return () => offs.forEach((o) => o && o());
  }, []);

  useEffect(() => {
    useAccessibility.getState().load().then(() => {
      applyAccessibility(useAccessibility.getState());
    }).catch(() => {});
    
    useSolarisSettings.getState().load().catch(() => {});
    
    return useAccessibility.subscribe(applyAccessibility);
  }, []);

  useEffect(() => { init(); }, [init]);

  useEffect(() => {
    setForcedLogoutHandler(() => useAuth.setState({ user: null }));
    return () => setForcedLogoutHandler(null);
  }, []);

  useEffect(() => {
    if (!user) return;
    if (user.isGuest) return; 

    window.electronAPI?.rpc?.getPendingJoin?.().then((join) => {
      if (join) {
        window.electronAPI.rpc.clearPendingJoin();
        setPendingJoin(join);
      }
    }).catch(() => {});

    wsConnect();

    const off = registerHandlers({
      getUserId: () => user.id,
      onSelfUpdated: () => refreshMe(),
    });

    const pres = usePresence.getState();
    pres.loadFriends();
    pres.loadRequests();
    pres.loadMutuals();
    pres.loadLauncherUsers({ reset: true });
    useChat.getState().loadThreads();
    useAudioSettings.getState().hydrate();

    useWallet.getState().loadBalance().catch(() => {});

    const handleRestore = () => {
      reconnectNow();
      presenceApi.setMyPresence('online').catch(() => {});
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') handleRestore();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    const offShow = window.electronAPI?.app?.onShow?.(handleRestore);

    const presencePoll = setInterval(() => {
      usePresence.getState().loadFriends().catch(() => {});
    }, 60_000);

    return () => {
      off();
      wsDisconnect();
      clearInterval(presencePoll);
      document.removeEventListener('visibilitychange', handleVisibility);
      offShow?.();
    };
  }, [user?.id, refreshMe]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-canvas">
      <UpdateBanner />
      <CloseModal />
      <ToastStack />
      <ConfirmModal />
      <TooltipLayer />
      {}
      <AnimatePresence mode="sync">
        {ready && (user ? (
          <motion.div
            key="launcher"
            style={{ position: 'absolute', inset: 0 }}
            variants={PAGE_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={PAGE_TRANSITION}
          >
            <MainLauncher user={user} onLogout={logout} pendingJoin={pendingJoin} onPendingJoinConsumed={() => setPendingJoin(null)} />
          </motion.div>
        ) : (
          <motion.div
            key="login"
            style={{ position: 'absolute', inset: 0 }}
            variants={PAGE_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={PAGE_TRANSITION}
          >
            <LoginScreen onLogin={() => {  }} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
