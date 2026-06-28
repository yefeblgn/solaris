import { create } from 'zustand';
import * as voiceApi from '../lib/api/voiceRooms';
import { voiceRoomManager } from '../lib/webrtc/voiceRoomManager';
import { useAuth } from './useAuth';
import { send } from '../lib/ws/socket';

export const useVoiceRoom = create((set, get) => ({
  activeRoomId: null,
  activeGroupId: null,
  members: [],              
  isMuted: false,
  isDeafened: false,
  isLocalSpeaking: false,
  joining: false,
  error: null,

  joinRoom: async (groupId) => {
    if (get().joining) return null;
    if (get().activeGroupId === groupId) return get().activeRoomId;
    set({ joining: true, error: null });
    try {
      const { room_id, members } = await voiceApi.joinRoom(groupId);
      const me = useAuth.getState().user;
      const selfId = me?.id;
      const others = (members || [])
        .filter((m) => m.user_id !== selfId)
        .map((m) => m.user_id);
      
      set({
        activeRoomId: room_id,
        activeGroupId: groupId,
        members: (members || []).map((m) => ({ ...m, isSpeaking: false })),
        isMuted: false,
        isDeafened: false,
        isLocalSpeaking: false,
      });
      await voiceRoomManager.start({
        roomId: room_id,
        selfId,
        otherMemberIds: others,
      });
      return room_id;
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.response?.data?.detail?.code;
      set({ error: typeof detail === 'string' ? detail : 'join_failed' });
      throw err;
    } finally {
      set({ joining: false });
    }
  },

  leaveRoom: async () => {
    const { activeGroupId } = get();
    if (!activeGroupId) return;
    try { await voiceApi.leaveRoom(activeGroupId); } catch {}
    voiceRoomManager.stop();
    set({
      activeRoomId: null,
      activeGroupId: null,
      members: [],
      isMuted: false,
      isDeafened: false,
      isLocalSpeaking: false,
    });
  },

  toggleMute: () => {
    const nowMuted = voiceRoomManager.toggleMute();
    set({ isMuted: nowMuted });
    const { activeRoomId, isDeafened } = get();
    if (activeRoomId) send({ type: 'voice.room.state_update', payload: { room_id: activeRoomId, muted: nowMuted, deafened: isDeafened } });
    return nowMuted;
  },

  setMuted: (muted) => {
    voiceRoomManager.setMuted(muted);
    set({ isMuted: !!muted });
    const { activeRoomId, isDeafened } = get();
    if (activeRoomId) send({ type: 'voice.room.state_update', payload: { room_id: activeRoomId, muted: !!muted, deafened: isDeafened } });
  },

  toggleDeafen: () => {
    const next = !get().isDeafened;
    voiceRoomManager.setDeafened(next);
    set({ isDeafened: next });
    if (next) set({ isMuted: true });
    const { activeRoomId, isMuted } = get();
    if (activeRoomId) send({ type: 'voice.room.state_update', payload: { room_id: activeRoomId, muted: next ? true : isMuted, deafened: next } });
    return next;
  },

  setLocalSpeaking: (speaking) => {
    if (get().isLocalSpeaking === speaking) return;
    set({ isLocalSpeaking: speaking });
  },

  setMemberSpeakingLocal: (userId, speaking) => {
    
    set((s) => ({
      members: s.members.map((m) =>
        m.user_id === userId ? { ...m, isSpeaking: speaking } : m
      ),
    }));
  },

  onMemberJoined: (payload) => {
    
    if (!payload?.room_id) return;
    const { activeRoomId } = get();
    if (activeRoomId === payload.room_id && payload.member) {
      
      const me = useAuth.getState().user;
      if (payload.member.user_id && payload.member.user_id !== me?.id) {
        voiceRoomManager.handleNewPeer(payload.member.user_id).catch(() => {});
      }
    }
    
    if (activeRoomId === payload.room_id) {
      set({
        members: (payload.members || []).map((m) => ({ ...m, isSpeaking: false })),
      });
    }
  },

  onMemberLeft: (payload) => {
    if (!payload?.room_id) return;
    const { activeRoomId } = get();
    if (activeRoomId !== payload.room_id) return;
    voiceRoomManager.removePeer(payload.user_id);
    const remaining = get().members.filter((m) => m.user_id !== payload.user_id);
    set({ members: remaining });
    if (remaining.length <= 1) {
      get().leaveRoom().catch(() => {});
    }
  },

  onRoomClosed: (payload) => {
    if (!payload?.room_id) return;
    if (get().activeRoomId === payload.room_id) {
      voiceRoomManager.stop();
      set({
        activeRoomId: null,
        activeGroupId: null,
        members: [],
        isMuted: false,
        isDeafened: false,
        isLocalSpeaking: false,
      });
    }
  },

  onOffer: (payload) => {
    if (!payload?.from_user_id || !payload?.sdp) return;
    voiceRoomManager.handleOffer(payload).catch(() => {});
  },

  onAnswer: (payload) => {
    if (!payload?.from_user_id || !payload?.sdp) return;
    voiceRoomManager.handleAnswer(payload).catch(() => {});
  },

  onIce: (payload) => {
    if (!payload?.from_user_id) return;
    voiceRoomManager.handleIce(payload).catch(() => {});
  },

  onSpeaking: (payload) => {
    if (!payload?.user_id) return;
    set((s) => ({
      members: s.members.map((m) =>
        m.user_id === payload.user_id ? { ...m, isSpeaking: !!payload.speaking } : m
      ),
    }));
  },

  onStateUpdate: (payload) => {
    if (!payload?.user_id) return;
    set((s) => ({
      members: s.members.map((m) =>
        m.user_id === payload.user_id
          ? { ...m, isMuted: !!payload.muted, isDeafened: !!payload.deafened }
          : m
      ),
    }));
  },
}));
