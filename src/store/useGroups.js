import { create } from 'zustand';
import * as groupsApi from '../lib/api/groups';
import { useUI } from './useUI';
import { useVoiceRoom } from './useVoiceRoom';

function endVoiceRoomFor(groupId) {
  try {
    const vr = useVoiceRoom.getState();
    if (vr.activeGroupId === groupId) vr.leaveRoom();
  } catch {}
}

export const useGroups = create((set, get) => ({
  groups: [],                
  groupDetails: {},          
  loading: false,

  loadGroups: async () => {
    set({ loading: true });
    try {
      const rows = await groupsApi.listGroups();
      const list = Array.isArray(rows) ? rows : [];

      set((s) => {
        const byId = new Map(list.map((g) => [g.id, g]));
        for (const local of s.groups) {
          if (!byId.has(local.id)) byId.set(local.id, local);
        }
        return { groups: Array.from(byId.values()) };
      });
    } finally {
      set({ loading: false });
    }
  },

  loadGroupDetail: async (groupId) => {
    if (!groupId) return null;
    try {
      const full = await groupsApi.getGroup(groupId);
      set((s) => ({ groupDetails: { ...s.groupDetails, [groupId]: full } }));
      return full;
    } catch { return null; }
  },

  createGroup: async ({ name, memberIds }) => {
    const created = await groupsApi.createGroup(name, memberIds);
    set((s) => ({
      groups: [{ ...created, member_count: created.members?.length || 1, member_preview: created.members?.slice(0, 6) || [], unread: 0, last_message: null }, ...s.groups.filter((g) => g.id !== created.id)],
      groupDetails: { ...s.groupDetails, [created.id]: created },
    }));
    return created;
  },

  patchGroup: async (groupId, patch) => {
    await groupsApi.patchGroup(groupId, patch);
    set((s) => ({
      groups: s.groups.map((g) => g.id === groupId ? { ...g, ...patch } : g),
      groupDetails: s.groupDetails[groupId]
        ? { ...s.groupDetails, [groupId]: { ...s.groupDetails[groupId], ...patch } }
        : s.groupDetails,
    }));
  },

  deleteGroup: async (groupId) => {
    await groupsApi.deleteGroup(groupId);
    
    endVoiceRoomFor(groupId);
    
    set((s) => ({
      groups: s.groups.filter((g) => g.id !== groupId),
      groupDetails: Object.fromEntries(Object.entries(s.groupDetails).filter(([k]) => k !== groupId)),
    }));
  },

  addMembers: async (groupId, userIds) => {
    const res = await groupsApi.addMembers(groupId, userIds);
    await get().loadGroupDetail(groupId);
    return res;
  },

  removeMember: async (groupId, userId) => {
    await groupsApi.removeMember(groupId, userId);
    await get().loadGroupDetail(groupId);
  },

  transferOwnership: async (groupId, newOwnerId) => {
    await groupsApi.transferOwnership(groupId, newOwnerId);
    await get().loadGroupDetail(groupId);
  },

  onGroupCreated: (payload) => {
    if (!payload?.id) return;
    set((s) => {
      if (s.groups.some((g) => g.id === payload.id)) return {};
      return {
        groups: [{
          ...payload,
          member_count: payload.members?.length || 1,
          member_preview: payload.members?.slice(0, 6) || [],
          unread: 0,
          last_message: null,
        }, ...s.groups],
        groupDetails: { ...s.groupDetails, [payload.id]: payload },
      };
    });
  },

  onGroupUpdated: (payload) => {
    if (!payload?.id) return;
    set((s) => ({
      groups: s.groups.map((g) => g.id === payload.id ? { ...g, ...payload } : g),
      groupDetails: s.groupDetails[payload.id]
        ? { ...s.groupDetails, [payload.id]: { ...s.groupDetails[payload.id], ...payload } }
        : s.groupDetails,
    }));
  },

  onGroupDeleted: (payload) => {
    if (!payload?.group_id) return;
    
    endVoiceRoomFor(payload.group_id);
    set((s) => ({
      groups: s.groups.filter((g) => g.id !== payload.group_id),
      groupDetails: Object.fromEntries(Object.entries(s.groupDetails).filter(([k]) => k !== payload.group_id)),
    }));
    
    try { useUI.getState().closeGroupPane?.(payload.group_id); } catch {}
  },

  onMemberAdded: (payload) => {
    
    if (!payload?.group_id) return;
    get().loadGroupDetail(payload.group_id);
  },

  onMemberRemoved: (payload) => {
    
    if (!payload?.group_id) return;
    get().loadGroupDetail(payload.group_id);
  },

  onInvited: (payload) => {

    if (!payload?.group_id) return;
    get().loadGroups();
    try {
      useUI.getState().addToast?.({
        type: 'info',
        message: `'${payload.group_name || 'Yeni grup'}' grubuna eklendiniz.`,
      });
    } catch {}
  },

  onOwnerTransferred: (payload) => {
    if (!payload?.group_id) return;
    get().loadGroupDetail(payload.group_id);
    set((s) => ({
      groups: s.groups.map((g) => g.id === payload.group_id ? { ...g, owner_id: payload.new_owner_id } : g),
    }));
  },
}));
