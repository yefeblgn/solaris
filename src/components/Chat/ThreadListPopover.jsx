import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useChat } from '../../store/useChat';
import { useUI } from '../../store/useUI';
import Avatar from '../common/Avatar';
import dayjs from 'dayjs';
import { useT } from '../../i18n';

export default function ThreadListPopover({ open, onClose, anchorBottom = false }) {
  const t = useT();
  const { threads, loadThreads, markAllRead } = useChat();
  const { openChatPane } = useUI();
  const [marking, setMarking] = useState(false);

  const handleOpen = (thread) => {
    const peerId = thread.peer?.id;
    if (peerId) openChatPane(peerId);
    onClose();
  };

  const handleMarkAll = async () => {
    if (marking) return;
    setMarking(true);
    try { await markAllRead(); } catch {}
    setMarking(false);
  };

  const totalUnread = threads.reduce((n, th) => n + (th.unread_count || 0), 0);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={`liquid-glass !absolute rounded-xl overflow-hidden z-[300] ${
            anchorBottom ? 'bottom-[calc(100%+6px)] right-0 left-0 w-auto' : 'bottom-[calc(100%+8px)] right-0 w-[200px]'
          }`}
          style={{ position: 'absolute' }}
          initial={{ opacity: 0, y: anchorBottom ? 10 : -10, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: anchorBottom ? 8 : -8, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        >
          <div className="flex items-center gap-2 px-3.5 py-3 pb-2">
            <span className="text-[13px] font-bold text-ink/90 flex-1">{t('chat.messages')}</span>
            {totalUnread > 0 && (
              <span className="bg-danger text-ink text-[10px] font-bold px-1.5 py-0.5 rounded-full">{totalUnread}</span>
            )}
            {totalUnread > 0 && (
              <button
                className="w-6 h-6 rounded-md bg-transparent border-none text-ink-dim cursor-pointer flex items-center justify-center transition-colors ml-auto shrink-0 hover:bg-hover hover:text-ink"
                onClick={handleMarkAll}
                disabled={marking}
                aria-label={t('chat.markAllRead')}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 12l5 5L17 7"/>
                  <path d="M9 12l5 5 7-10"/>
                </svg>
              </button>
            )}
          </div>
          <div className="max-h-[280px] overflow-y-auto">
            {threads.length === 0 && (
              <div className="p-5 px-3.5 text-[12px] text-ink-dim text-center">{t('chat.noThreads')}</div>
            )}
            {threads.map((thread) => {
              const peer = thread.peer || {};
              const name = peer.display_name || peer.username || t('chat.userFallback');
              const lastMsg = thread.last_message?.body || '';
              const at = thread.last_message?.created_at;
              return (
                <button key={thread.id} className="flex items-center gap-2.5 p-2 px-2 mx-1.5 mb-0.5 rounded-lg border-none bg-transparent cursor-pointer w-[calc(100%-12px)] text-left transition-colors text-ink hover:bg-hover" onClick={() => handleOpen(thread)}>
                  <Avatar src={peer.avatar_url || peer.avatar} username={peer.username} alt={name} size={32} />
                  <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                    <span className="text-[13px] font-medium text-ink/90 truncate">{name}</span>
                    {lastMsg && (
                      <span className="text-[11px] text-ink-dim truncate">{lastMsg.slice(0, 40)}</span>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {at && <span className="text-[10px] text-ink-dim/80">{dayjs(at).format('HH:mm')}</span>}
                    {thread.unread_count > 0 && (
                      <span className="bg-frost text-canvas font-bold text-[10px] min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">{thread.unread_count}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
