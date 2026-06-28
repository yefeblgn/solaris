import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Avatar from '../common/Avatar';
import { useVoiceCall } from '../../store/useVoiceCall';
import { useAuth } from '../../store/useAuth';
import { usePresence } from '../../store/usePresence';
import { voiceCallManager } from '../../lib/webrtc/voiceCallManager';
import { callSounds } from '../../lib/audio/callSounds';
import { send } from '../../lib/ws/socket';
import { useT, t as translate } from '../../i18n';

export default function IncomingCallModal() {
  const t = useT();
  const { callState, peerUser, pendingOffer, handleCallAnswered, resetCall } = useVoiceCall();
  const show = callState === 'incoming';

  useEffect(() => {
    if (!show) return;

    const caller = useVoiceCall.getState().peerUser;
    const presStore = usePresence.getState();
    const explicit = presStore.myPresenceState;
    const isDnd = explicit !== null && explicit !== undefined
      ? explicit === 'dnd'
      : (() => {
          const myId = useAuth.getState().user?.id;
          return myId ? presStore.presenceByUser[myId]?.state === 'dnd' : false;
        })();

    if (isDnd) return;

    window.electronAPI?.store?.get?.('settings')
      .then(s => {
        if (s?.notifCall === false) return;
        callSounds.startRingtone();
        if (caller) {
          window.electronAPI?.notify?.show?.({
            title: caller.display_name || caller.username || translate('misc.toast.someone'),
            body: translate('voice.callingYou'),
            kind: 'call',
          });
        }
      })
      .catch(() => callSounds.startRingtone());

    return () => callSounds.stopRingtone();
  }, [show]);

  const frozenPeer = useRef(peerUser);
  if (peerUser) frozenPeer.current = peerUser;
  const peer = frozenPeer.current;

  const displayName = peer?.display_name || peer?.username || '?';

  const handleAccept = async () => {
    if (!pendingOffer || !peer) return;
    try {
      const answer = await voiceCallManager.acceptCall(pendingOffer, peer.id);
      send({ type: 'call.answer', payload: { target_id: peer.id, answer } });
      callSounds.stopRingtone();
      callSounds.join();
      handleCallAnswered();
    } catch (err) {
      console.error('[VoiceCall] accept error', err);
      callSounds.stopRingtone();
      send({ type: 'call.reject', payload: { target_id: peer.id } });
      voiceCallManager.cleanup();
      resetCall();
    }
  };

  const handleDecline = () => {
    callSounds.stopRingtone();
    send({ type: 'call.reject', payload: { target_id: peer?.id } });
    voiceCallManager.cleanup();
    resetCall();
  };

  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div
          key="incoming-modal"
          className="liquid-glass liquid-glass--bright !fixed bottom-6 right-6 z-[10000] w-[310px] rounded-2xl p-4 overflow-hidden pointer-events-auto visible font-sans"
          initial={{ opacity: 0, x: 40, scale: 0.88 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 40, scale: 0.92 }}
          transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        >
          <div className="absolute inset-0 rounded-inherit bg-[radial-gradient(ellipse_80%_60%_at_50%_110%,rgba(255,255,255,0.08)_0%,transparent_70%)] animate-[pulse_2s_infinite] pointer-events-none" />
          <div className="flex items-center gap-3 relative">
            <div className="relative shrink-0">
              <Avatar
                src={peer?.avatar_url}
                username={peer?.username}
                size={52}
              />
              <div className="absolute inset-[-6px] rounded-[22px] border-[1.5px] border-white/25 pointer-events-none animate-[droplet-ring_1.8s_ease-out_infinite]" />
              <div className="absolute inset-[-11px] rounded-[27px] border-[1.5px] border-white/10 pointer-events-none animate-[droplet-ring_1.8s_ease-out_infinite] [animation-delay:0.6s]" />
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-ink whitespace-nowrap overflow-hidden text-ellipsis">{displayName}</span>
              <span className="text-[11px] text-ink-dim">{t('voice.callingYou')}</span>
            </div>
            <div className="flex gap-2 shrink-0">
              <button className="w-9.5 h-9.5 rounded-full border-none cursor-pointer flex items-center justify-center transition-all duration-150 active:scale-92 bg-green-500 text-white hover:brightness-110" onClick={handleAccept} aria-label={t('friends.accept')}>
                <svg className="w-4.5 h-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.8a19.79 19.79 0 01-3.07-8.7A2 2 0 012.17 0h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 14.92v2z"/>
                </svg>
              </button>
              <button className="w-9.5 h-9.5 rounded-full border-none cursor-pointer flex items-center justify-center transition-all duration-150 active:scale-92 bg-red-500 text-white hover:brightness-110" onClick={handleDecline} aria-label={t('friends.decline')}>
                <svg className="w-4.5 h-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
