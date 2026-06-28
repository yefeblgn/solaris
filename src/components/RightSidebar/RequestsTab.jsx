import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import * as friendsApi from '../../lib/api/friends';
import { usePresence } from '../../store/usePresence';
import Avatar from '../common/Avatar';
import { useT } from '../../i18n';

function SectionTitle({ children }) {
  return (
    <div className="px-2 pb-1 pt-3 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
      {children}
    </div>
  );
}

function RequestRow({ req, type, onAction }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const user = type === 'incoming' ? req.sender : req.receiver;

  const handle = async (fn) => {
    setBusy(true);
    try { await fn(); } catch {} finally { setBusy(false); }
  };

  const iconBtn =
    'flex h-6 w-6 items-center justify-center rounded-md text-[11px] transition-colors disabled:opacity-40';

  return (
    <motion.div
      className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-hover"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
    >
      <Avatar src={user?.avatar_url} username={user?.username} alt={user?.username} size={28} className="rounded-lg" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[12px] font-semibold text-ink">{user?.display_name || user?.username || '?'}</span>
        <span className="text-[10.5px] text-ink-dim">{type === 'incoming' ? t('friends.sentRequest') : t('friends.waiting')}</span>
      </div>
      <div className="flex items-center gap-1">
        {type === 'incoming' ? (
          <>
            <button
              className={`${iconBtn} bg-frost font-bold text-canvas hover:opacity-90`}
              disabled={busy}
              aria-label={t('friends.accept')}
              onClick={() => handle(async () => {
                await friendsApi.acceptFriendRequest(req.id);
                onAction(req.id);
              })}
            >✓</button>
            <button
              className={`${iconBtn} border border-stroke text-ink-dim hover:border-stroke-strong hover:text-ink`}
              disabled={busy}
              aria-label={t('friends.decline')}
              onClick={() => handle(async () => {
                await friendsApi.declineFriendRequest(req.id);
                onAction(req.id);
              })}
            >✕</button>
          </>
        ) : (
          <button
            className={`${iconBtn} border border-stroke text-ink-dim hover:border-stroke-strong hover:text-danger`}
            disabled={busy}
            aria-label={t('friends.cancel')}
            onClick={() => handle(async () => {
              await friendsApi.declineFriendRequest(req.id);
              onAction(req.id);
            })}
          >✕</button>
        )}
      </div>
    </motion.div>
  );
}

export default function RequestsTab() {
  const t = useT();
  const { incomingRequests, outgoingRequests, loadRequests, loadFriends } = usePresence();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    loadRequests().finally(() => setLoading(false));
  }, []);

  const removeReq = () => {
    loadRequests();
    loadFriends();
  };

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-stroke-strong border-t-ink" />
      </div>
    );
  }

  if (incomingRequests.length === 0 && outgoingRequests.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2.5 px-3 py-10 text-center text-ink-dim">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-ink-faint">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
          <circle cx="9" cy="7" r="4"/>
          <line x1="19" y1="8" x2="19" y2="14"/>
          <line x1="22" y1="11" x2="16" y2="11"/>
        </svg>
        <span className="text-[12px]">{t('friends.noPending')}</span>
      </div>
    );
  }

  return (
    <div className="pb-2">
      {incomingRequests.length > 0 && (
        <div>
          <SectionTitle>{t('friends.incoming')} — {incomingRequests.length}</SectionTitle>
          {incomingRequests.map(req => (
            <RequestRow key={req.id} req={req} type="incoming" onAction={removeReq} />
          ))}
        </div>
      )}
      {outgoingRequests.length > 0 && (
        <div>
          <SectionTitle>{t('friends.outgoing')} — {outgoingRequests.length}</SectionTitle>
          {outgoingRequests.map(req => (
            <RequestRow key={req.id} req={req} type="outgoing" onAction={removeReq} />
          ))}
        </div>
      )}
    </div>
  );
}
