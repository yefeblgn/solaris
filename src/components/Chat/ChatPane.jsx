import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Virtuoso } from 'react-virtuoso';
import Avatar from '../common/Avatar';
import { useAuth } from '../../store/useAuth';
import { useChat } from '../../store/useChat';
import { useUI } from '../../store/useUI';
import * as usersApi from '../../lib/api/users';
import { send } from '../../lib/ws/socket';
import { useT, getLanguage } from '../../i18n';
import ServerInviteCard from './ServerInviteCard';

function ChatComposer({ threadId, peerId, onSend }) {
  const t = useT();
  const [text, setText] = useState('');
  const inputRef = useRef(null);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || !peerId) return;
    onSend(peerId, trimmed);
    setText('');
  };

  const handleChange = (e) => {
    setText(e.target.value);
    if (threadId) {
      send({ type: 'chat.typing', payload: { thread_id: threadId } });
    }
  };

  return (
    <div className="flex items-end gap-1.5 p-2 shrink-0">
      <textarea
        ref={inputRef}
        className="flex-1 bg-white/6 rounded-2xl p-1.5 px-3 text-[13px] text-ink resize-none outline-none font-sans min-h-[32px] max-h-[80px] overflow-y-auto transition-colors focus:bg-white/9 placeholder:text-ink-faint"
        value={text}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={t('chat.placeholder')}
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

function MessageBubble({ msg, isOwn }) {
  const isInvite = msg.body?.startsWith('[SOLARIS_INVITE]');

  return (
    <div className={`flex flex-col p-0.5 px-2.5 ${isOwn ? 'items-end' : 'items-start'}`}>
      {isInvite ? (
        <ServerInviteCard body={msg.body} />
      ) : (
        <span className={`max-w-[80%] p-1.5 px-3 text-[13px] leading-relaxed break-words rounded-2xl ${
          isOwn ? 'bg-frost text-canvas font-medium rounded-br-md' : 'bg-white/7 text-ink rounded-bl-md'
        }`}>{msg.body}</span>
      )}
      {msg.created_at && (
        <span className="mt-0.5 px-1 text-[9.5px] text-ink-faint tabular-nums select-none">{fmtTime(msg.created_at)}</span>
      )}
    </div>
  );
}

export default function ChatPane({ peerId, embedded = false }) {
  const t = useT();
  const me = useAuth((s) => s.user);

  const threadId = useChat((s) => {
    const th = s.threads.find((x) => x.peer?.id === peerId);
    return th ? (th.id || th.thread_id) : null;
  });
  const messages = useChat((s) => {
    const th = s.threads.find((x) => x.peer?.id === peerId);
    if (!th) return null;
    const tid = th.id || th.thread_id;
    return tid ? (s.messagesByThread[tid] || null) : null;
  });
  const typingSet = useChat((s) => {
    const th = s.threads.find((x) => x.peer?.id === peerId);
    if (!th) return null;
    const tid = th.id || th.thread_id;
    return tid ? s.typingByThread[tid] : null;
  });

  const loadMessages = useChat((s) => s.loadMessages);
  const sendMessage  = useChat((s) => s.sendMessage);
  const markRead     = useChat((s) => s.markRead);
  const loadThreads  = useChat((s) => s.loadThreads);

  const minimizeChatPane   = useUI((s) => s.minimizeChatPane);
  const unminimizeChatPane = useUI((s) => s.unminimizeChatPane);
  const closeChatPane      = useUI((s) => s.closeChatPane);
  const minimized = useUI((s) => (embedded ? false : s.minimizedPanes.has(peerId)));

  const [peer, setPeer] = useState(null);
  const virtuosoRef = useRef(null);
  const atBottomRef = useRef(true);
  const prevMsgCountRef = useRef(0);
  const lastLoadedThreadRef = useRef(null);
  const lastMarkedRef = useRef(null);

  const typing = useMemo(() => {
    if (!typingSet) return [];
    return Array.from(typingSet).filter((uid) => uid !== me?.id);
  }, [typingSet, me?.id]);

  const safeMessages = messages || [];

  useEffect(() => {
    usersApi.getUser(peerId).then(setPeer).catch(() => {});
  }, [peerId]);

  useEffect(() => {
    if (!threadId || minimized) return;
    if (lastLoadedThreadRef.current === threadId) return;
    lastLoadedThreadRef.current = threadId;
    loadMessages(threadId, true).then(() => {
      setTimeout(() => virtuosoRef.current?.scrollToIndex({ index: 'LAST', behavior: 'auto' }), 100);
    });
  }, [threadId, minimized, loadMessages]);

  useEffect(() => {
    if (minimized) {
      prevMsgCountRef.current = safeMessages.length;
      return;
    }
    if (safeMessages.length > prevMsgCountRef.current) {
      prevMsgCountRef.current = safeMessages.length;
      setTimeout(() => virtuosoRef.current?.scrollToIndex({ index: 'LAST', behavior: 'smooth' }), 30);
    }
  }, [safeMessages.length, minimized]);

  useEffect(() => {
    lastMarkedRef.current = null;
  }, [threadId]);

  useEffect(() => {
    if (!threadId || minimized) return;
    const last = safeMessages[safeMessages.length - 1];
    if (!last || !last.id) return;
    if (last.sender_id === me?.id) return;
    if (lastMarkedRef.current === last.id) return;
    lastMarkedRef.current = last.id;
    markRead(threadId, last.id).catch(() => {});
  }, [threadId, minimized, safeMessages.length, markRead, me?.id]);

  const handleSend = useCallback(async (_id, body) => {
    try {
      await sendMessage(peerId, body);
      if (!threadId) {
        await loadThreads();
      }
    } catch (err) {
      console.error('[Chat] send failed:', err);
    }
  }, [sendMessage, peerId, threadId, loadThreads]);

  const displayName = peer?.display_name || peer?.username || '...';

  const headerContent = embedded ? (
    <div className="flex items-center gap-2 p-2 px-2.5 flex-shrink-0">
      <Avatar src={peer?.avatar_url || peer?.avatar} username={peer?.username} alt={displayName} size={22} />
      <span className="text-[13px] font-semibold text-ink flex-1 truncate">{displayName}</span>
    </div>
  ) : (
    <div
      className={`flex items-center gap-2 p-2 px-2.5 flex-shrink-0 ${minimized ? 'cursor-pointer' : ''}`}
      onClick={minimized ? () => unminimizeChatPane(peerId) : undefined}
    >
      <Avatar src={peer?.avatar_url || peer?.avatar} username={peer?.username} alt={displayName} size={22} />
      <span className="text-[13px] font-semibold text-ink flex-1 truncate">{displayName}</span>
      <div className="flex gap-1 shrink-0 ml-auto">
        <button className="w-4.5 h-4.5 rounded flex items-center justify-center bg-transparent border-none text-ink-dim cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={(e) => { e.stopPropagation(); minimizeChatPane(peerId); }} aria-label={t('common.minimize')}>
          <svg width="8" height="2" viewBox="0 0 10 2"><rect width="10" height="2" fill="currentColor"/></svg>
        </button>
        <button className="w-4.5 h-4.5 rounded flex items-center justify-center bg-transparent border-none text-ink-dim cursor-pointer transition-colors hover:bg-danger/20 hover:text-danger" onClick={(e) => { e.stopPropagation(); closeChatPane(peerId); }} aria-label={t('common.close')}>
          <svg width="9" height="9" viewBox="0 0 10 10">
            <path d="M1 1l8 8M9 1l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        </button>
      </div>
    </div>
  );

  const messagesBlock = (
    <div className="flex-1 h-[280px] overflow-hidden py-1.5">
      {safeMessages.length === 0 ? (
        <div className="flex items-center justify-center h-full text-[12px] text-ink-faint text-center px-4">{t('chat.noMessages')}</div>
      ) : (
        <Virtuoso
          ref={virtuosoRef}
          data={safeMessages}
          followOutput={(isAtBottom) => {
            atBottomRef.current = isAtBottom;
            return isAtBottom ? 'smooth' : false;
          }}
          atBottomStateChange={(isAtBottom) => { atBottomRef.current = isAtBottom; }}
          itemContent={(_, msg) => (
            <MessageBubble key={msg.id} msg={msg} isOwn={msg.sender_id === me?.id} />
          )}
          style={{ height: '100%' }}
        />
      )}
    </div>
  );

  const bodyContent = (
    <div className={`flex flex-col overflow-hidden ${embedded ? 'flex-1 min-h-0' : ''}`}>
      {messagesBlock}
      {typing.length > 0 && (
        <div className="p-1 px-3 text-[11px] text-ink-dim flex items-center gap-1.5 h-5.5">
          <span className="flex gap-0.5 items-center">
            <span className="w-1.25 h-1.25 bg-ink-dim rounded-full animate-bounce" />
            <span className="w-1.25 h-1.25 bg-ink-dim rounded-full animate-bounce [animation-delay:0.2s]" />
            <span className="w-1.25 h-1.25 bg-ink-dim rounded-full animate-bounce [animation-delay:0.4s]" />
          </span>
          {t('chat.typing')}
        </div>
      )}
      <ChatComposer threadId={threadId} peerId={peerId} onSend={handleSend} />
    </div>
  );

  if (embedded) {
    return (
      <div className="w-full h-full border-none rounded-none shadow-none overflow-hidden flex flex-col">
        {headerContent}
        {bodyContent}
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
            {typing.length > 0 && (
              <div className="p-1 px-3 text-[11px] text-ink-dim flex items-center gap-1.5 h-5.5">
                <span className="flex gap-0.5 items-center">
                  <span className="w-1.25 h-1.25 bg-ink-dim rounded-full animate-bounce" />
                  <span className="w-1.25 h-1.25 bg-ink-dim rounded-full animate-bounce [animation-delay:0.2s]" />
                  <span className="w-1.25 h-1.25 bg-ink-dim rounded-full animate-bounce [animation-delay:0.4s]" />
                </span>
                {t('chat.typing')}
              </div>
            )}
            <ChatComposer threadId={threadId} peerId={peerId} onSend={handleSend} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
