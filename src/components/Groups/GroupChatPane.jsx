import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Virtuoso } from 'react-virtuoso';
import Avatar from '../common/Avatar';
import { useAuth } from '../../store/useAuth';
import { useGroups } from '../../store/useGroups';
import { useGroupChat } from '../../store/useGroupChat';
import { useUI } from '../../store/useUI';
import { useVoiceRoom } from '../../store/useVoiceRoom';
import { send } from '../../lib/ws/socket';
import GroupSettingsModal from './GroupSettingsModal';
import { useT, getLanguage } from '../../i18n';
import ServerInviteCard from '../Chat/ServerInviteCard';

function Composer({ groupId, onSend }) {
  const t = useT();
  const [text, setText] = useState('');

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || !groupId) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <div className="flex items-end gap-1.5 p-2 shrink-0">
      <textarea
        className="flex-1 bg-white/6 rounded-2xl p-1.5 px-3 text-[13px] text-ink resize-none outline-none font-sans min-h-[32px] max-h-[80px] overflow-y-auto transition-colors focus:bg-white/9 placeholder:text-ink-faint"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (groupId) send({ type: 'group.typing', payload: { group_id: groupId } });
        }}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
        placeholder={t('groups.composerPlaceholder')}
        rows={1}
      />
      <button className="w-8 h-8 rounded-full bg-frost text-canvas flex items-center justify-center shrink-0 border-none cursor-pointer transition-all duration-150 hover:scale-105 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed disabled:scale-100 disabled:bg-frost-soft disabled:text-ink" onClick={submit} disabled={!text.trim()}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
        </svg>
      </button>
    </div>
  );
}

function fmtTime(iso) {
  if (!iso) return '';
  try { return new Date(iso).toLocaleTimeString(getLanguage(), { hour: '2-digit', minute: '2-digit' }); }
  catch { return ''; }
}

function Bubble({ msg, isOwn, sender, onAvatarClick }) {
  const [tip, setTip] = useState(false);
  const isInvite = msg.body?.startsWith('[SOLARIS_INVITE]');

  return (
    <div className={`flex p-0.5 px-2.5 items-end gap-1.5 ${isOwn ? 'justify-end' : 'justify-start'}`}>
      {!isOwn && (
        <div
          className="relative shrink-0 cursor-pointer self-end mb-0.5 group"
          onMouseEnter={() => setTip(true)}
          onMouseLeave={() => setTip(false)}
          onClick={() => sender?.id && onAvatarClick?.(sender.id)}
        >
          {sender ? (
            <Avatar src={sender.avatar_url} username={sender.username} size={26} className="block rounded-lg opacity-85 transition-opacity duration-120 group-hover:opacity-100" />
          ) : (
            <div className="w-6.5 h-6.5 rounded-lg bg-white/5" />
          )}
          {tip && sender && (
            <div className="absolute bottom-[calc(100%+5px)] left-1/2 -translate-x-1/2 whitespace-nowrap bg-overlay border border-stroke rounded-lg px-2.5 py-1 text-[11.5px] font-semibold text-ink pointer-events-none z-50 shadow-2xl">
              {sender.display_name || sender.username}
              <div className="absolute top-full left-1/2 -translate-x-1/2 border-[4px] border-transparent border-t-overlay" />
            </div>
          )}
        </div>
      )}
      <div className={`flex flex-col max-w-[80%] ${isOwn ? 'items-end' : 'items-start'}`}>
        {isInvite ? (
          <ServerInviteCard body={msg.body} />
        ) : (
          <span className={`p-1.5 px-3 text-[13px] leading-relaxed break-words rounded-2xl ${
            isOwn ? 'bg-frost text-canvas font-medium rounded-br-md' : 'bg-white/7 text-ink rounded-bl-md'
          }`}>{msg.body}</span>
        )}
        {msg.created_at && (
          <span className="mt-0.5 px-1 text-[9.5px] text-ink-faint tabular-nums select-none">{fmtTime(msg.created_at)}</span>
        )}
      </div>
    </div>
  );
}

export default function GroupChatPane({ groupId, embedded = false }) {
  const t = useT();
  const me = useAuth((s) => s.user);
  const group = useGroups((s) => s.groups.find((g) => g.id === groupId) || s.groupDetails[groupId] || null);
  const detail = useGroups((s) => s.groupDetails[groupId] || null);
  const loadDetail = useGroups((s) => s.loadGroupDetail);
  const messages = useGroupChat((s) => s.messagesByGroup[groupId] || null);
  const loadMessages = useGroupChat((s) => s.loadMessages);
  const sendMessage = useGroupChat((s) => s.sendMessage);
  const markRead = useGroupChat((s) => s.markRead);
  const typingSet = useGroupChat((s) => s.typingByGroup[groupId] || null);
  const closePane = useUI((s) => s.closeGroupPane);
  const minimizePane = useUI((s) => s.minimizeGroupPane);
  const unminimizePane = useUI((s) => s.unminimizeGroupPane);
  const minimized = useUI((s) => embedded ? false : s.minimizedGroupPanes.has(groupId));
  const openProfile = useUI((s) => s.showProfile);

  const joinRoom = useVoiceRoom((s) => s.joinRoom);
  const activeVoiceGroupId = useVoiceRoom((s) => s.activeGroupId);
  const isInThisRoom = activeVoiceGroupId === groupId;

  const [settingsOpen, setSettingsOpen] = useState(false);
  const virtuosoRef = useRef(null);

  useEffect(() => {
    if (!detail) loadDetail(groupId);
    if (!messages) loadMessages(groupId, true);
    markRead(groupId);
  }, [groupId]);

  useEffect(() => {
    if (messages?.length) {
      requestAnimationFrame(() => {
        virtuosoRef.current?.scrollToIndex({ index: messages.length - 1, behavior: 'auto' });
      });
    }
  }, [messages?.length]);

  const senderMap = {};
  for (const m of (detail?.members || [])) senderMap[m.id] = m;
  for (const m of (group?.member_preview || [])) if (!senderMap[m.id]) senderMap[m.id] = m;

  const typingUsers = typingSet
    ? [...typingSet].map((uid) => senderMap[uid] || { id: uid })
    : [];

  const handleJoinVoice = async () => {
    try { await joinRoom(groupId); }
    catch {  }
  };

  const groupName = group?.name || t('groups.groupFallback');
  const memberCount = detail?.members?.length || group?.member_count || 0;

  const headerContent = embedded ? (
    <div className="flex items-center gap-2 p-2 px-2.5 flex-shrink-0">
      <div className="w-6.5 h-6.5 rounded-md bg-gradient-to-br from-ink-mid to-ink-dim text-canvas flex items-center justify-center text-[11px] font-bold shrink-0 border border-white/5">
        <span>{groupName.charAt(0).toUpperCase()}</span>
      </div>
      <span className="text-[13px] font-semibold text-ink flex-1 truncate">{groupName}</span>
    </div>
  ) : (
    <div
      className={`flex items-center gap-2 p-2 px-2.5 flex-shrink-0 ${minimized ? 'cursor-pointer' : ''}`}
      onClick={minimized ? () => unminimizePane(groupId) : undefined}
    >
      <div className="w-6.5 h-6.5 rounded-md bg-gradient-to-br from-ink-mid to-ink-dim text-canvas flex items-center justify-center text-[11px] font-bold shrink-0 border border-white/5">
        <span>{groupName.charAt(0).toUpperCase()}</span>
      </div>
      <div className="flex-1 flex flex-col gap-0.5 min-w-0 overflow-hidden">
        <span className="text-[13px] font-semibold text-ink truncate">{groupName}</span>
        {!minimized && memberCount > 0 && (
          <span className="text-[10px] text-ink-faint whitespace-nowrap overflow-hidden text-ellipsis leading-none">{t('groups.memberCount', { n: memberCount })}</span>
        )}
      </div>
      <div className="flex gap-1 shrink-0 ml-auto">
        {!minimized && (
          <button
            className={`w-4.5 h-4.5 rounded flex items-center justify-center bg-transparent border-none text-ink-dim cursor-pointer transition-colors hover:bg-hover hover:text-ink ${
              isInThisRoom ? 'text-online bg-online/15 hover:bg-online/25 hover:text-online' : ''
            }`}
            onClick={(e) => { e.stopPropagation(); handleJoinVoice(); }}
            disabled={isInThisRoom}
            aria-label={isInThisRoom ? t('groups.inVoice') : t('groups.startVoice')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="12" height="12">
              <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/>
              <path d="M19 10v2a7 7 0 01-14 0v-2"/>
              <line x1="12" y1="19" x2="12" y2="23"/>
              <line x1="8" y1="23" x2="16" y2="23"/>
            </svg>
          </button>
        )}
        {!minimized && (
          <button
            className="w-4.5 h-4.5 rounded flex items-center justify-center bg-transparent border-none text-ink-dim cursor-pointer transition-colors hover:bg-hover hover:text-ink"
            onClick={(e) => { e.stopPropagation(); setSettingsOpen(true); }}
            aria-label={t('groups.groupSettings')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 005 15a1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 005 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"/>
            </svg>
          </button>
        )}
        <button className="w-4.5 h-4.5 rounded flex items-center justify-center bg-transparent border-none text-ink-dim cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={(e) => { e.stopPropagation(); minimizePane(groupId); }} aria-label={t('common.minimize')}>
          <svg width="8" height="2" viewBox="0 0 10 2"><rect width="10" height="2" fill="currentColor"/></svg>
        </button>
        <button className="w-4.5 h-4.5 rounded flex items-center justify-center bg-transparent border-none text-ink-dim cursor-pointer transition-colors hover:bg-danger/20 hover:text-danger" onClick={(e) => { e.stopPropagation(); closePane(groupId); }} aria-label={t('common.close')}>
          <svg width="9" height="9" viewBox="0 0 10 10">
            <path d="M1 1l8 8M9 1l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        </button>
      </div>
    </div>
  );

  const messagesBlock = (
    <div className="flex-1 h-[280px] overflow-hidden py-1.5">
      {(!messages || messages.length === 0) ? (
        <div className="flex items-center justify-center h-full text-[12px] text-ink-faint text-center px-4">{t('chat.noMessages')}</div>
      ) : (
        <Virtuoso
          ref={virtuosoRef}
          data={messages}
          followOutput="auto"
          initialTopMostItemIndex={messages.length - 1}
          itemContent={(_, msg) => {
            const isOwn = msg.sender_id === me?.id;
            const sender = isOwn ? null : senderMap[msg.sender_id];
            return <Bubble key={msg.id} msg={msg} isOwn={isOwn} sender={sender} onAvatarClick={openProfile} />;
          }}
          style={{ height: '100%' }}
        />
      )}
    </div>
  );

  const typingIndicator = typingUsers.length > 0 ? (
    <div className="flex items-center gap-1.25 px-2.5 py-0.5 h-5.5 shrink-0">
      {typingUsers[0]?.username ? (
        <Avatar
          src={typingUsers[0].avatar_url}
          username={typingUsers[0].username}
          size={14}
          className="rounded-full shrink-0"
        />
      ) : null}
      <span className="text-[11px] text-ink-dim whitespace-nowrap overflow-hidden text-ellipsis flex-1 min-w-0">
        {typingUsers.length === 1
          ? t('groups.someoneTyping', { name: typingUsers[0]?.display_name || typingUsers[0]?.username || t('groups.someone') })
          : t('groups.multiTyping', { name: typingUsers[0]?.display_name || typingUsers[0]?.username || t('groups.someone'), n: typingUsers.length - 1 })}
      </span>
      <span className="flex gap-0.5 items-center px-1 shrink-0">
        <span className="w-1 h-1 bg-ink-dim rounded-full animate-bounce" />
        <span className="w-1 h-1 bg-ink-dim rounded-full animate-bounce [animation-delay:0.2s]" />
        <span className="w-1 h-1 bg-ink-dim rounded-full animate-bounce [animation-delay:0.4s]" />
      </span>
    </div>
  ) : <div className="h-5.5 shrink-0" />;

  if (embedded) {
    return (
      <div className="w-full h-full border-none rounded-none shadow-none overflow-hidden flex flex-col">
        {headerContent}
        <div className="flex flex-col overflow-hidden flex-1 min-h-0">
          {messagesBlock}
          {typingIndicator}
          <Composer groupId={groupId} onSend={(body) => sendMessage(groupId, body)} />
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className="liquid-glass w-[300px] rounded-t-xl border-b-0 overflow-hidden flex flex-col self-end pointer-events-auto"
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 350, damping: 30 }}
    >
      {headerContent}

      <AnimatePresence initial={false}>
        {!minimized && (
          <motion.div
            className="flex flex-col overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 360, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
          >
            {messagesBlock}
            {typingIndicator}
            <Composer groupId={groupId} onSend={(body) => sendMessage(groupId, body)} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {settingsOpen && (
          <GroupSettingsModal groupId={groupId} onClose={() => setSettingsOpen(false)} />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
