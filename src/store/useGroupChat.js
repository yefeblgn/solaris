import { create } from 'zustand';
import * as groupsApi from '../lib/api/groups';
import { useAuth } from './useAuth';
import { useUI } from './useUI';
import { useGroups } from './useGroups';

const PAGE = 50;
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

const EMPTY = Object.freeze([]);

export const useGroupChat = create((set, get) => ({
  messagesByGroup: {},
  cursorByGroup: {},
  typingByGroup: {},   

  getMessages: (groupId) => groupId ? (get().messagesByGroup[groupId] || EMPTY) : EMPTY,

  loadMessages: async (groupId, reset = false) => {
    if (!groupId) return [];
    const cursor = reset ? null : (get().cursorByGroup[groupId] || null);
    let result;
    try {
      result = await groupsApi.listMessages(groupId, { before: cursor, limit: PAGE });
    } catch (err) {
      console.warn('[GroupChat] loadMessages failed:', err);
      return [];
    }
    const msgs = Array.isArray(result) ? result : (result?.items || []);
    const nextCursor = (msgs.length >= PAGE && msgs[0]?.id) ? msgs[0].id : null;

    set((s) => {
      const existing = s.messagesByGroup[groupId] || [];
      const combined = dedupeAndSort([...msgs, ...existing]);
      return {
        messagesByGroup: { ...s.messagesByGroup, [groupId]: combined },
        cursorByGroup: { ...s.cursorByGroup, [groupId]: nextCursor },
      };
    });
    return msgs;
  },

  sendMessage: async (groupId, body) => {
    const msg = await groupsApi.sendMessage(groupId, body);
    if (!msg || !msg.id) return msg;
    set((s) => {
      const existing = s.messagesByGroup[groupId] || [];
      if (existing.some((m) => m.id === msg.id)) return {};
      return {
        messagesByGroup: {
          ...s.messagesByGroup,
          [groupId]: dedupeAndSort([...existing, msg]),
        },
      };
    });
    return msg;
  },

  markRead: async (groupId) => {
    if (!groupId) return;
    try { await groupsApi.markRead(groupId); } catch {}
    
    useGroups.setState((s) => ({
      groups: s.groups.map((g) => g.id === groupId ? { ...g, unread: 0 } : g),
    }));
  },

  onGroupMessage: (payload) => {
    if (!payload?.group_id || !payload?.id) return;
    const groupId = payload.group_id;
    const myId = useAuth.getState().user?.id;
    const isSelf = !!myId && payload.sender_id === myId;

    set((s) => {
      const existing = s.messagesByGroup[groupId] || [];
      if (existing.some((m) => m.id === payload.id)) return {};
      return {
        messagesByGroup: {
          ...s.messagesByGroup,
          [groupId]: dedupeAndSort([...existing, payload]),
        },
      };
    });

    useGroups.setState((s) => {
      const idx = s.groups.findIndex((g) => g.id === groupId);
      if (idx === -1) {
        
        setTimeout(() => useGroups.getState().loadGroups(), 0);
        return {};
      }
      const ui = useUI.getState();
      const paneVisible = ui.openGroupPaneIds?.includes?.(groupId) && !ui.minimizedGroupPanes?.has?.(groupId);
      const prev = s.groups[idx];
      const nextUnread = isSelf || paneVisible
        ? 0
        : (prev.unread || 0) + 1;
      const next = {
        ...prev,
        last_message: {
          id: payload.id,
          body: payload.body,
          sender_id: payload.sender_id,
          created_at: payload.created_at,
        },
        unread: nextUnread,
      };
      return {
        groups: [next, ...s.groups.slice(0, idx), ...s.groups.slice(idx + 1)],
      };
    });
  },

  onGroupTyping: (payload) => {
    if (!payload?.group_id || !payload?.user_id) return;
    const myId = useAuth.getState().user?.id;
    if (myId && payload.user_id === myId) return;
    const groupId = payload.group_id;
    set((s) => {
      const cur = new Set(s.typingByGroup[groupId] || []);
      cur.add(payload.user_id);
      return { typingByGroup: { ...s.typingByGroup, [groupId]: cur } };
    });
    setTimeout(() => {
      set((s) => {
        const cur = new Set(s.typingByGroup[groupId] || []);
        cur.delete(payload.user_id);
        return { typingByGroup: { ...s.typingByGroup, [groupId]: cur } };
      });
    }, 3000);
  },
}));
