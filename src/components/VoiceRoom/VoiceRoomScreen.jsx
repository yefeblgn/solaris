import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Avatar from '../common/Avatar';
import { useVoiceRoom } from '../../store/useVoiceRoom';
import { useGroups } from '../../store/useGroups';
import { useAudioSettings } from '../../store/useAudioSettings';
import { useAuth } from '../../store/useAuth';
import { useUI } from '../../store/useUI';
import { voiceRoomManager } from '../../lib/webrtc/voiceRoomManager';
import { callSounds } from '../../lib/audio/callSounds';
import { useCornerSnap } from '../../lib/useCornerSnap';
import { InputDeviceMenu, OutputDeviceMenu } from '../VoiceCall/DeviceMenu';
import PingIndicator from '../VoiceCall/PingIndicator';
import { useT } from '../../i18n';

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
function ChevronDown({ open }) {
  return (
    <motion.svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"
      strokeLinecap="round" strokeLinejoin="round" width="10" height="10"
      animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.18 }}>
      <polyline points="6 9 12 15 18 9"/>
    </motion.svg>
  );
}

function Tile({ member, isMe, localMuted, localDeafened }) {
  const showDeafened = isMe ? localDeafened : member.isDeafened;
  const showMuted   = isMe ? localMuted   : member.isMuted;
  return (
    <motion.div
      layout
      className={`flex flex-col items-center gap-1.5 p-[10px_6px_8px] rounded-xl transition-colors duration-180 ${member.isSpeaking ? 'bg-green-500/8' : 'bg-white/4'}`}
      initial={{ opacity: 0, scale: 0.55, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.55, y: -10 }}
      transition={{ type: 'spring', stiffness: 460, damping: 30 }}
    >
      <div className="relative">
        <Avatar src={member.avatar_url} username={member.username} size={42} />
        <AnimatePresence>
          {member.isSpeaking && !showMuted && !showDeafened && (
            <motion.div
              className="absolute inset-[-3px] rounded-2xl border-2 border-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)] pointer-events-none"
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.88 }}
              transition={{ duration: 0.18 }}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {(showDeafened || showMuted) && (
            <motion.div
              className="absolute bottom-[-3px] right-[-3px] w-4.5 h-4.5 rounded-full bg-red-500/95 border-2 border-overlay text-white flex items-center justify-center pointer-events-none"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ type: 'spring', stiffness: 600, damping: 22 }}
            >
              {showDeafened ? <TileHeadphoneOffIcon /> : <TileMicOffIcon />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <span className="text-[11px] font-medium text-ink-mid whitespace-nowrap overflow-hidden text-ellipsis max-w-full">
        {member.display_name || member.username || '?'}
        {isMe && <span className="inline-block ml-1 text-[8.5px] font-bold tracking-wider text-silver bg-white/10 px-1.25 py-0.25 rounded uppercase">sen</span>}
      </span>
    </motion.div>
  );
}

function TileMicOffIcon() {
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

function TileHeadphoneOffIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="10" height="10">
      <path d="M3 18v-6a9 9 0 0114-7.45"/>
      <path d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3z"/>
      <path d="M3 16v3a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

const GRID_COLS = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-2',
  4: 'grid-cols-2',
  5: 'grid-cols-3',
  6: 'grid-cols-3',
  7: 'grid-cols-4',
  8: 'grid-cols-4',
};

export default function VoiceRoomScreen() {
  const t = useT();
  const activeRoomId = useVoiceRoom((s) => s.activeRoomId);
  const activeGroupId = useVoiceRoom((s) => s.activeGroupId);
  const members = useVoiceRoom((s) => s.members);
  const isMuted = useVoiceRoom((s) => s.isMuted);
  const isDeafened = useVoiceRoom((s) => s.isDeafened);
  const toggleMute = useVoiceRoom((s) => s.toggleMute);
  const toggleDeafen = useVoiceRoom((s) => s.toggleDeafen);
  const setMuted = useVoiceRoom((s) => s.setMuted);
  const leaveRoom = useVoiceRoom((s) => s.leaveRoom);
  const isLocalSpeaking = useVoiceRoom((s) => s.isLocalSpeaking);
  const me = useAuth((s) => s.user);
  const group = useGroups((s) => s.groups.find((g) => g.id === activeGroupId));
  const loadDevices = useAudioSettings((s) => s.loadDevices);
  const openSettings = useUI((s) => s.openSettings);

  const cardRef = useRef(null);
  const micChevronRef = useRef(null);
  const headChevronRef = useRef(null);
  const { controls, onDragStart, onDragEnd, setSize, resnap, dragConstraints } = useCornerSnap({
    storageKey: 'voiceroom.corner',
    width: 320,
    height: 220,
    defaultCorner: 'bl',
    nodeRef: cardRef,
  });

  const show = !!activeRoomId;

  useEffect(() => {
    if (show) loadDevices();
  }, [show]);

  useEffect(() => {
    if (!show || !cardRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { offsetWidth, offsetHeight } = entry.target;
        if (offsetWidth > 0 && offsetHeight > 0) {
          setSize(offsetWidth, offsetHeight);
          resnap();
        }
      }
    });
    observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [show, setSize, resnap]);

  const visibleMembers = (() => {
    if (!me) return members;
    const hasMe = members.some((m) => m.user_id === me.id);
    if (hasMe) {
      return members.map((m) =>
        m.user_id === me.id ? { ...m, isSpeaking: isLocalSpeaking } : m
      );
    }
    return [
      { user_id: me.id, username: me.username, display_name: me.display_name, avatar_url: me.avatar_url, isSpeaking: isLocalSpeaking },
      ...members,
    ];
  })();

  const handleMute = () => {
    const next = toggleMute();
    if (next) callSounds.muted(); else callSounds.unmuted();
  };
  const handleDeafen = () => {
    const next = toggleDeafen();
    if (next) { setMuted(true); callSounds.deafened(); }
    else callSounds.undeafened();
  };
  const handleLeave = () => {
    callSounds.leave?.();
    leaveRoom();
  };

  const [inputOpen, setInputOpen] = useState(false);
  const [outputOpen, setOutputOpen] = useState(false);

  const openAudio = () => {
    setInputOpen(false);
    setOutputOpen(false);
    openSettings?.({ tab: 'audio' });
  };

  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div
          key="voiceroom-wrapper"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 pointer-events-none z-[9000]"
        >
          <motion.div
            ref={cardRef}
            className="liquid-glass fixed top-0 left-0 w-[320px] rounded-2xl p-3.5 flex flex-col gap-3 select-none cursor-grab active:cursor-grabbing touch-none titlebar-no-drag font-sans pointer-events-auto"
            drag
            dragConstraints={dragConstraints}
            dragMomentum={false}
            dragElastic={0}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            animate={controls}
            whileDrag={{ scale: 1.02 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-bold text-ink whitespace-nowrap overflow-hidden text-ellipsis">{group?.name || t('voice.voiceChat')}</span>
              <span className="text-[11px] text-ink-dim">{t('voice.peopleCount', { n: visibleMembers.length })}</span>
              <PingIndicator mode="room" />
            </div>

            <motion.div layout className={`grid gap-2 ${GRID_COLS[Math.min(visibleMembers.length, 8)] || 'grid-cols-2'}`}>
              <AnimatePresence mode="popLayout">
                {visibleMembers.map((m) => (
                  <Tile
                    key={m.user_id}
                    member={m}
                    isMe={me?.id === m.user_id}
                    localMuted={isMuted}
                    localDeafened={isDeafened}
                  />
                ))}
              </AnimatePresence>
            </motion.div>

            <div className="flex gap-1.5 items-stretch">
              <div className={`flex items-stretch flex-1 rounded-lg overflow-hidden transition-colors duration-140 ${isMuted ? 'bg-red-500/18 hover:bg-red-500/25' : isLocalSpeaking ? 'bg-green-500/16' : 'bg-white/7 hover:bg-white/11'}`}>
                <motion.button
                  className={`flex-1 h-8.5 relative flex items-center justify-center border-none bg-transparent cursor-pointer p-0 transition-colors duration-140 ${isMuted ? 'text-red-400 hover:text-red-300' : isLocalSpeaking ? 'text-green-400 hover:text-green-300' : 'text-ink-mid hover:text-ink'}`}
                  onClick={handleMute}
                  onPointerDown={(e) => e.stopPropagation()}
                  aria-label={isMuted ? t('voice.micOn') : t('voice.micOff')}
                  whileTap={{ scale: 0.9 }}
                >
                  {isMuted ? <MicOffIcon /> : <MicIcon />}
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

              <motion.button
                className="w-9.5 h-8.5 rounded-lg bg-red-600/80 text-white shrink-0 flex items-center justify-center cursor-pointer transition-colors duration-150 hover:bg-red-500"
                onClick={handleLeave}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={t('voice.leaveVoice')}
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
