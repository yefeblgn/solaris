import { create } from 'zustand';
import * as chatApi from '../lib/api/chat';
import { useAuth } from './useAuth';
import { useUI } from './useUI';
import { usePresence } from './usePresence';
import { notify } from '../lib/notifications';

const MESSAGES_PAGE_SIZE = 50;

const ulidCmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function dedupeAndSort(list) {
  const seen = new Set();
  const out = [];
  for (const m of list) {
    if (!m || !m.id || seen.has(m.id)) continue;
    seen.add(m.id);
    out.push(m);
  }
  out.sort((a, b) => ulidCmp(a.id, b.id));
  return out;
}

function normaliseThread(t) {
  if (!t) return null;
  return {
    id: t.thread_id || t.id,
    thread_id: t.thread_id || t.id,
    peer: t.peer || null,
    last_message: t.last_message || null,
    unread_count: t.unread ?? t.unread_count ?? 0,
    participant_a: t.participant_a,
    participant_b: t.participant_b,
  };
}

function hasLivePeer(t) {
  const p = t?.peer;
  if (!p || !p.id) return false;
  if (p.deleted || p.is_deleted) return false;
  return Boolean(p.username || p.display_name);
}

function sortThreads(threads) {
  return [...threads].sort((a, b) => {
    const ka = a.last_message?.id || '';
    const kb = b.last_message?.id || '';
    if (ka === kb) return 0;
    if (!ka) return 1;
    if (!kb) return -1;
    return ka < kb ? 1 : -1;
  });
}

const EMPTY_LIST = Object.freeze([]);

export const useChat = create((set, get) => ({
  threads: [],
  messagesByThread: {},
  cursorByThread: {},
  loadingThreads: false,
  typingByThread: {},

  getMessagesForThread: (threadId) => {
    if (!threadId) return EMPTY_LIST;
    return get().messagesByThread[threadId] || EMPTY_LIST;
  },

  findThreadByPeer: (peerId) => {
    if (!peerId) return null;
    return get().threads.find((t) => t.peer?.id === peerId) || null;
  },

  loadThreads: async () => {
    set({ loadingThreads: true });
    try {
      const raw = await chatApi.listThreads();
      const threads = (Array.isArray(raw) ? raw : [])
        .map(normaliseThread)
        .filter(Boolean)
        .filter(hasLivePeer);

      set((s) => {
        const byId = new Map(threads.map((t) => [t.id, t]));
        for (const local of s.threads) {
          if (!byId.has(local.id) && hasLivePeer(local)) byId.set(local.id, local);
        }
        return { threads: sortThreads(Array.from(byId.values())) };
      });
    } catch {
      
    } finally {
      set({ loadingThreads: false });
    }
  },

  loadMessages: async (threadId, reset = false) => {
    if (!threadId) return [];
    const cursor = reset ? null : (get().cursorByThread[threadId] || null);
    let result;
    try {
      result = await chatApi.listMessages(threadId, { before: cursor, limit: MESSAGES_PAGE_SIZE });
    } catch (err) {
      console.warn('[Chat] loadMessages failed:', err);
      return [];
    }

    const msgs = Array.isArray(result) ? result : (result?.items || []);
    const explicitCursor = !Array.isArray(result) ? (result?.next_cursor || null) : null;

    const derivedCursor = msgs.length >= MESSAGES_PAGE_SIZE && msgs[0]?.id ? msgs[0].id : null;
    const nextCursor = explicitCursor || derivedCursor;

    set((s) => {
      const existing = s.messagesByThread[threadId] || [];
      const combined = dedupeAndSort([...msgs, ...existing]);
      return {
        messagesByThread: { ...s.messagesByThread, [threadId]: combined },
        cursorByThread: { ...s.cursorByThread, [threadId]: nextCursor },
      };
    });
    return msgs;
  },

  sendMessage: async (peerId, body) => {
    const msg = await chatApi.sendMessage(peerId, body);
    if (!msg || !msg.id) return msg;
    const threadId = msg.thread_id;
    if (!threadId) return msg;
    set((s) => {
      const existing = s.messagesByThread[threadId] || [];
      if (existing.some((m) => m.id === msg.id)) return {};
      return {
        messagesByThread: {
          ...s.messagesByThread,
          [threadId]: dedupeAndSort([...existing, msg]),
        },
      };
    });
    return msg;
  },

  markRead: async (threadId, messageId) => {
    if (!threadId || !messageId) return;
    try {
      await chatApi.markRead(threadId, messageId);
    } catch {
      
    }
    set((s) => ({
      threads: s.threads.map((t) =>
        t.id === threadId ? { ...t, unread_count: 0 } : t
      ),
    }));
  },

  markAllRead: async () => {
    const { threads } = get();
    const toMark = threads.filter((t) => t.unread_count > 0 && t.last_message?.id);
    await Promise.all(
      toMark.map((t) => chatApi.markRead(t.id, t.last_message.id).catch(() => {}))
    );
    set((s) => ({
      threads: s.threads.map((t) => ({ ...t, unread_count: 0 })),
    }));
  },

  onChatMessage: (payload) => {
    if (!payload?.thread_id || !payload?.id) return;
    const myId = useAuth.getState().user?.id;
    const isSelf = !!myId && payload.sender_id === myId;
    const threadId = payload.thread_id;
    let isNewThread = false;

    set((s) => {
      const existing = s.messagesByThread[threadId] || [];
      const already = existing.some((m) => m.id === payload.id);
      const nextMsgs = already
        ? existing
        : dedupeAndSort([...existing, payload]);

      const peerId = isSelf ? null : payload.sender_id;

      const ui = useUI.getState();
      const paneVisible =
        peerId && ui.openPaneIds.includes(peerId) && !ui.minimizedPanes.has(peerId);

      let threads = s.threads;
      const idx = threads.findIndex((t) => t.id === threadId);

      if (idx === -1) {
        isNewThread = true;
        if (!isSelf) {

          const peer = payload.peer || {
            id: peerId,
            username: payload.from_username,
            display_name: payload.from_display_name,
            avatar_url: payload.from_avatar_url,
          };
          const row = {
            id: threadId,
            thread_id: threadId,
            peer,
            last_message: {
              id: payload.id,
              body: payload.body,
              sender_id: payload.sender_id,
              created_at: payload.created_at,
            },
            unread_count: paneVisible || already ? 0 : 1,
          };
          threads = [row, ...threads];
        }

      } else {
        const prev = threads[idx];
        const wasDuplicate = already;
        const nextUnread =
          isSelf || paneVisible
            ? 0
            : wasDuplicate
              ? (prev.unread_count || 0)
              : (prev.unread_count || 0) + 1;
        const next = {
          ...prev,
          last_message: {
            id: payload.id,
            body: payload.body,
            sender_id: payload.sender_id,
            created_at: payload.created_at,
          },
          unread_count: nextUnread,
        };

        threads = [next, ...threads.slice(0, idx), ...threads.slice(idx + 1)];
      }

      return {
        messagesByThread: { ...s.messagesByThread, [threadId]: nextMsgs },
        threads,
      };
    });

    if (!isSelf) {
      const ui = useUI.getState();
      const peerId = payload.sender_id;
      const paneVisible =
        ui.openPaneIds.includes(peerId) && !ui.minimizedPanes.has(peerId);

      const thread = get().threads.find((t) => t.id === threadId);
      const peerName =
        thread?.peer?.display_name ||
        thread?.peer?.username ||
        payload.from_display_name ||
        payload.from_username ||
        'Yeni mesaj';
      const preview = (payload.body || '').slice(0, 120);

      const presStore = usePresence.getState();
      const explicitState = presStore.myPresenceState;
      const isDnd = explicitState !== null && explicitState !== undefined
        ? explicitState === 'dnd'
        : presStore.presenceByUser[myId]?.state === 'dnd';
      if (!isDnd) {
        
        notify('message', { title: peerName, body: preview, key: peerId });

        if (!paneVisible) {
          useUI.getState().addToast({
            type: 'chat.message',
            payload: { ...payload, peerName, preview },
          });
        }
      }
    }

    if (isNewThread) {
      get().loadThreads().catch(() => {});
    }
  },

  onTyping: (payload) => {
    if (!payload?.thread_id || !payload?.user_id) return;
    const myId = useAuth.getState().user?.id;
    if (myId && payload.user_id === myId) return; 
    set((s) => {
      const cur = new Set(s.typingByThread[payload.thread_id] || []);
      cur.add(payload.user_id);
      return {
        typingByThread: { ...s.typingByThread, [payload.thread_id]: cur },
      };
    });
    setTimeout(() => {
      set((s) => {
        const cur = new Set(s.typingByThread[payload.thread_id] || []);
        cur.delete(payload.user_id);
        return {
          typingByThread: { ...s.typingByThread, [payload.thread_id]: cur },
        };
      });
    }, 3000);
  },

  onRead: (payload) => {
    if (!payload?.thread_id) return;
    set((s) => ({
      threads: s.threads.map((t) =>
        t.id === payload.thread_id ? { ...t, unread_count: 0 } : t
      ),
    }));
  },

  totalUnread: () => {
    let n = 0;
    for (const t of get().threads) n += t.unread_count || 0;
    return n;
  },
}));
