import { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Avatar from '../common/Avatar';
import { useAuth } from '../../store/useAuth';
import { useVoiceCall } from '../../store/useVoiceCall';
import { useAudioSettings } from '../../store/useAudioSettings';
import { useUI } from '../../store/useUI';
import { voiceCallManager } from '../../lib/webrtc/voiceCallManager';
import { callSounds } from '../../lib/audio/callSounds';
import { send } from '../../lib/ws/socket';
import { useCornerSnap } from '../../lib/useCornerSnap';
import { useT } from '../../i18n';
import { InputDeviceMenu, OutputDeviceMenu } from './DeviceMenu';
import PingIndicator from './PingIndicator';

function CallAvatar({ user, size = 44, speaking, muted, deafened, ringing }) {
  const radius = Math.round(size * 0.3) + 3;
  return (
    <div className="relative shrink-0 pointer-events-none">
      <Avatar src={user?.avatar_url} username={user?.username} size={size} />
      {ringing && (
        <>
          <div className="absolute inset-[-7px] border-[1.5px] border-white/30 pointer-events-none animate-[droplet-ring_1.8s_ease-out_infinite]" style={{ borderRadius: radius + 5 }} />
          <div className="absolute inset-[-13px] border-[1.5px] border-white/10 pointer-events-none animate-[droplet-ring_1.8s_ease-out_infinite] [animation-delay:0.6s]" style={{ borderRadius: radius + 10 }} />
        </>
      )}
      <AnimatePresence>
        {speaking && !deafened && !muted && (
          <motion.div
            className="absolute inset-[-3px] border-2 border-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)] pointer-events-none"
            style={{ borderRadius: radius }}
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.88 }}
            transition={{ duration: 0.18 }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {(muted || deafened) && (
          <motion.div
            className="absolute bottom-[-3px] right-[-3px] w-4.5 h-4.5 rounded-full bg-red-500/95 border-2 border-overlay text-white flex items-center justify-center pointer-events-none"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ type: 'spring', stiffness: 600, damping: 22 }}
          >
            {deafened ? <PeerDeafenedIcon /> : <PeerMutedIcon />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function formatDuration(ms) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60).toString().padStart(2, '0');
  const s = (total % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export default function CallScreen() {
  const t = useT();
  const {
    callState, peerUser, isMuted, isDeafened, callStartedAt,
    isPeerSpeaking, isSpeaking, isPeerMuted, isPeerDeafened,
    setMuted, setDeafened, resetCall, reconnecting, mediaState,
  } = useVoiceCall();
  const { loadDevices } = useAudioSettings();
  const openSettings = useUI((s) => s.openSettings);
  const me = useAuth((s) => s.user);

  const [elapsed, setElapsed] = useState(0);
  const [inputOpen, setInputOpen] = useState(false);
  const [outputOpen, setOutputOpen] = useState(false);
  const timerRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const cardRef = useRef(null);
  const micChevronRef = useRef(null);
  const headChevronRef = useRef(null);

  const { controls, onDragStart, onDragEnd, setSize, resnap, dragConstraints } = useCornerSnap({
    storageKey: 'callscreen.corner',
    width: 288,
    height: 110,
    nodeRef: cardRef,
  });

  const frozenPeer = useRef(peerUser);
  if (peerUser) frozenPeer.current = peerUser;
  const peer = frozenPeer.current;

  const show = callState === 'calling' || callState === 'connected';

  useEffect(() => {
    if (!show) return;
    voiceCallManager.attachRemoteAudio(remoteAudioRef.current);
    return () => voiceCallManager.detachRemoteAudio();
  }, [show]);

  useEffect(() => {
    if (show && callState === 'connected') loadDevices();
  }, [show, callState]);

  useEffect(() => {
    if (show && callState === 'calling') {
      callSounds.startCalling();
      return () => callSounds.stopCalling();
    }
  }, [show, callState]);

  useEffect(() => {
    if (show && callState === 'connected' && callStartedAt) {
      timerRef.current = setInterval(() => setElapsed(Date.now() - callStartedAt), 1000);
    } else {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => { clearInterval(timerRef.current); timerRef.current = null; };
  }, [show, callState, callStartedAt]);

  useEffect(() => {
    if (show && cardRef.current) {
      setSize(cardRef.current.offsetWidth, cardRef.current.offsetHeight);
    }
  }, [show, callState, setSize]);

  useEffect(() => {
    if (!show || !cardRef.current) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { offsetWidth, offsetHeight } = entry.target;
      if (offsetWidth > 0 && offsetHeight > 0) {
        setSize(offsetWidth, offsetHeight);
        resnap();
      }
    });
    observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [show, setSize, resnap]);

  const displayName = peer?.display_name || peer?.username || '?';

  const handleMute = () => {
    const nowMuted = voiceCallManager.toggleMute();
    setMuted(nowMuted);
    if (nowMuted) callSounds.muted();
    else callSounds.unmuted();
    if (peer) send({ type: 'call.state_update', payload: { target_id: peer.id, muted: nowMuted, deafened: isDeafened } });
  };

  const handleDeafen = () => {
    const next = !isDeafened;
    voiceCallManager.setDeafened(next);
    setDeafened(next);
    if (next) {
      setMuted(true);
      callSounds.deafened();
      if (peer) send({ type: 'call.state_update', payload: { target_id: peer.id, muted: true, deafened: true } });
    } else {
      callSounds.undeafened();
      if (peer) send({ type: 'call.state_update', payload: { target_id: peer.id, muted: isMuted, deafened: false } });
    }
  };

  const handleHangup = () => {
    callSounds.stopCalling();
    callSounds.leave();
    if (peer) send({ type: 'call.hangup', payload: { target_id: peer.id } });
    voiceCallManager.cleanup();
    resetCall();
  };

  const openAudio = () => {
    setInputOpen(false);
    setOutputOpen(false);
    openSettings?.({ tab: 'audio' });
  };

  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div
          key="callscreen-wrapper"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 pointer-events-none z-[9000]"
        >
          <motion.div
            ref={cardRef}
            className="liquid-glass fixed top-0 left-0 w-[288px] rounded-2xl p-[14px_14px_12px] flex flex-col gap-2.75 overflow-visible select-none cursor-grab active:cursor-grabbing touch-none titlebar-no-drag font-sans pointer-events-auto"
            drag
            dragMomentum={false}
            dragElastic={0}
            dragConstraints={dragConstraints}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            animate={controls}
            whileDrag={{ scale: 1.02 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          >
            <audio ref={remoteAudioRef} autoPlay style={{ display: 'none' }} />

            <div className="flex items-center gap-2.75">
              <div className="flex items-center gap-2 shrink-0">
                <CallAvatar
                  user={peer}
                  speaking={callState === 'connected' && isPeerSpeaking}
                  muted={callState === 'connected' && isPeerMuted}
                  deafened={callState === 'connected' && isPeerDeafened}
                  ringing={callState === 'calling'}
                />
                {callState === 'connected' && (
                  <CallAvatar
                    user={me}
                    speaking={isSpeaking}
                    muted={isMuted}
                    deafened={isDeafened}
                  />
                )}
              </div>

              <div className="flex-1 min-w-0 flex flex-col gap-0.5 pointer-events-none">
                <span className="text-[13.5px] font-semibold text-ink whitespace-nowrap overflow-hidden text-ellipsis leading-tight">{displayName}</span>
                {callState === 'calling' && (
                  <span className="text-[11.5px] text-ink-dim">{t('voice.calling')}<Dots /></span>
                )}
                {callState === 'connected' && reconnecting && (
                  <span className="text-[11.5px] text-orange-500 font-semibold animate-pulse">{t('voice.reconnecting')}<Dots /></span>
                )}
                {callState === 'connected' && !reconnecting && mediaState === 'connecting' && (
                  <span className="text-[11.5px] text-yellow-400 font-semibold animate-pulse">{t('voice.connecting')}<Dots /></span>
                )}
                {callState === 'connected' && !reconnecting && mediaState === 'failed' && (
                  <span className="text-[11.5px] text-red-400 font-semibold" title={t('voice.failedTitle')}>{t('voice.failed')}</span>
                )}
                {callState === 'connected' && !reconnecting && (mediaState === 'connected' || mediaState === 'idle') && (
                  <span className="text-[11.5px] text-green-400 font-semibold tabular-nums">{formatDuration(elapsed)}</span>
                )}
              </div>
              {callState === 'connected' && <PingIndicator mode="call" />}
            </div>

            <div className="flex gap-1.5 items-stretch">
              {callState === 'connected' && (
                <>
                  {}
                  <div className={`flex items-stretch flex-1 rounded-lg overflow-hidden transition-colors duration-140 ${isMuted ? 'bg-red-500/18 hover:bg-red-500/25' : isSpeaking ? 'bg-green-500/16' : 'bg-white/7 hover:bg-white/11'}`}>
                    <motion.button
                      className={`flex-1 h-8.5 relative flex items-center justify-center border-none bg-transparent cursor-pointer p-0 transition-colors duration-140 ${isMuted ? 'text-red-400 hover:text-red-300' : isSpeaking ? 'text-green-400 hover:text-green-300' : 'text-ink-mid hover:text-ink'}`}
                      onClick={handleMute}
                      onPointerDown={(e) => e.stopPropagation()}
                      aria-label={isMuted ? t('voice.micOn') : t('voice.micOff')}
                      whileTap={{ scale: 0.9 }}
                    >
                      {isMuted ? <MicOffIcon /> : <MicIcon />}
                      {isSpeaking && !isMuted && <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-green-500 shadow-[0_0_5px_rgba(34,197,94,0.8)] animate-[pulse_1s_infinite]" />}
                    </motion.button>
                    <button
                      ref={micChevronRef}
                      className="w-5.5 h-8.5 shrink-0 border-none bg-transparent text-ink-dim cursor-pointer flex items-center justify-center border-l border-white/6 transition-colors duration-140 p-0 hover:bg-white/6 hover:text-ink"
                      onClick={(e) => { e.stopPropagation(); setOutputOpen(false); setInputOpen((v) => !v); }}
                      onPointerDown={(e) => e.stopPropagation()}
                      aria-label={t('voice.inputDevice')}
                    >
                      <ChevronDown open={inputOpen} />
                    </button>
                  </div>

                  {}
                  <div className={`flex items-stretch flex-1 rounded-lg overflow-hidden transition-colors duration-140 ${isDeafened ? 'bg-red-500/18 hover:bg-red-500/25' : 'bg-white/7 hover:bg-white/11'}`}>
                    <motion.button
                      className={`flex-1 h-8.5 relative flex items-center justify-center border-none bg-transparent cursor-pointer p-0 transition-colors duration-140 ${isDeafened ? 'text-red-400 hover:text-red-300' : 'text-ink-mid hover:text-ink'}`}
                      onClick={handleDeafen}
                      onPointerDown={(e) => e.stopPropagation()}
                      aria-label={isDeafened ? t('voice.undeafen') : t('voice.deafen')}
                      whileTap={{ scale: 0.9 }}
                    >
                      {isDeafened ? <HeadphoneOffIcon /> : <HeadphoneIcon />}
                    </motion.button>
                    <button
                      ref={headChevronRef}
                      className="w-5.5 h-8.5 shrink-0 border-none bg-transparent text-ink-dim cursor-pointer flex items-center justify-center border-l border-white/6 transition-colors duration-140 p-0 hover:bg-white/6 hover:text-ink"
                      onClick={(e) => { e.stopPropagation(); setInputOpen(false); setOutputOpen((v) => !v); }}
                      onPointerDown={(e) => e.stopPropagation()}
                      aria-label={t('voice.outputDevice')}
                    >
                      <ChevronDown open={outputOpen} />
                    </button>
                  </div>
                </>
              )}

              <motion.button
                className="w-9.5 h-8.5 rounded-lg bg-red-600/80 text-white shrink-0 flex items-center justify-center cursor-pointer transition-colors duration-150 hover:bg-red-500"
                onClick={handleHangup}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={callState === 'connected' ? t('voice.hangup') : t('voice.cancel')}
                whileTap={{ scale: 0.9 }}
              >
                <PhoneOffIcon />
              </motion.button>
            </div>
          </motion.div>

          <InputDeviceMenu
            anchorRef={micChevronRef}
            open={inputOpen}
            onClose={() => setInputOpen(false)}
            openAudioSettings={openAudio}
          />
          <OutputDeviceMenu
            anchorRef={headChevronRef}
            open={outputOpen}
            onClose={() => setOutputOpen(false)}
            openAudioSettings={openAudio}
          />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

function Dots() {
  const [count, setCount] = useState(1);
  useEffect(() => {
    const t = setInterval(() => setCount((c) => (c % 3) + 1), 500);
    return () => clearInterval(t);
  }, []);
  return <span style={{ letterSpacing: 1 }}>{'.'.repeat(count)}</span>;
}

function MicIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/>
      <path d="M19 10v2a7 7 0 01-14 0v-2"/>
      <line x1="12" y1="19" x2="12" y2="23"/>
      <line x1="8" y1="23" x2="16" y2="23"/>
    </svg>
  );
}

function MicOffIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="1" y1="1" x2="23" y2="23"/>
      <path d="M9 9v3a3 3 0 005.12 2.12M15 9.34V4a3 3 0 00-5.94-.6"/>
      <path d="M17 16.95A7 7 0 015 12v-2m14 0v2a7 7 0 01-.11 1.23"/>
      <line x1="12" y1="19" x2="12" y2="23"/>
      <line x1="8" y1="23" x2="16" y2="23"/>
    </svg>
  );
}

function HeadphoneIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 18v-6a9 9 0 0118 0v6"/>
      <path d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z"/>
    </svg>
  );
}

function HeadphoneOffIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 18v-6a9 9 0 0114-7.45"/>
      <path d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3z"/>
      <path d="M3 16v3a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

function PhoneOffIcon() {
  return (
    <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.68 13.31a16 16 0 003.41 2.6l1.27-1.27a2 2 0 012.11-.45 12 12 0 003 .75 2 2 0 011.53 1.94v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.42 19.42 0 01-3.33-2.67m-2.67-3.34a19.79 19.79 0 01-3.07-8.63A2 2 0 014.11 2h3a2 2 0 011.94 1.53 12 12 0 00.75 3 2 2 0 01-.45 2.11L8.09 9.91"/>
      <line x1="23" y1="1" x2="1" y2="23"/>
    </svg>
  );
}

function PeerMutedIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="10" height="10">
      <line x1="1" y1="1" x2="23" y2="23"/>
      <path d="M9 9v3a3 3 0 005.12 2.12M15 9.34V4a3 3 0 00-5.94-.6"/>
      <path d="M17 16.95A7 7 0 015 12v-2m14 0v2a7 7 0 01-.11 1.23"/>
      <line x1="12" y1="19" x2="12" y2="23"/>
      <line x1="8" y1="23" x2="16" y2="23"/>
    </svg>
  );
}

function PeerDeafenedIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="10" height="10">
      <path d="M3 18v-6a9 9 0 0114-7.45"/>
      <path d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3z"/>
      <path d="M3 16v3a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

function ChevronDown({ open }) {
  return (
    <motion.svg
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"
      strokeLinecap="round" strokeLinejoin="round" width="10" height="10"
      animate={{ rotate: open ? 180 : 0 }}
      transition={{ duration: 0.18 }}
    >
      <polyline points="6 9 12 15 18 9"/>
    </motion.svg>
  );
}
