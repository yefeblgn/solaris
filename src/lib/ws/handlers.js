

import { on } from './socket';
import { usePresence } from '../../store/usePresence';
import { useChat } from '../../store/useChat';
import { useGroups } from '../../store/useGroups';
import { useGroupChat } from '../../store/useGroupChat';
import { useVoiceRoom } from '../../store/useVoiceRoom';
import { useUI } from '../../store/useUI';
import { useAuth } from '../../store/useAuth';
import { notify } from '../notifications';
import { useVoiceCall } from '../../store/useVoiceCall';
import { voiceCallManager } from '../webrtc/voiceCallManager';
import { callSounds } from '../audio/callSounds';
import { useWallet } from '../../store/useWallet';

export function registerHandlers({ getUserId, onSelfUpdated } = {}) {

  const inLauncherCall = () => useVoiceCall.getState().callState !== 'idle';

  const isSelfDnd = () => {
    const presStore = usePresence.getState();

    const explicit = presStore.myPresenceState;
    if (explicit !== null && explicit !== undefined) return explicit === 'dnd';
    const myId = typeof getUserId === 'function' ? getUserId() : null;
    if (!myId) return false;
    return presStore.presenceByUser[myId]?.state === 'dnd';
  };

  const offs = [

    on('presence.snapshot', (p) => {
      if (!p?.presences) return;
      usePresence.getState().applyPresenceSnapshot(p.presences, p.total_online);
    }),

    on('presence.update', (p) => {
      if (!p) return;
      usePresence.getState().onPresenceUpdate(p);
    }),

    on('user.updated', (p) => {
      if (!p) return;
      usePresence.getState().onUserUpdated(p);
      if (typeof getUserId === 'function' && p.user_id && p.user_id === getUserId()) {
        onSelfUpdated?.();
      }
    }),

    on('chat.message', (p) => {
      if (!p) return;
      useChat.getState().onChatMessage(p);
    }),

    on('chat.typing', (p) => {
      if (!p) return;
      useChat.getState().onTyping(p);
    }),

    on('chat.read', (p) => {
      if (!p) return;
      useChat.getState().onRead(p);
    }),

    on('friend.request', (p) => {
      const who = p?.from_username || 'Birisi';
      const pres = usePresence.getState();
      if (!isSelfDnd()) {
        useUI.getState().addToast({ type: 'friend.request', payload: p || {} });
        notify('friend.request', {
          title: 'Yeni arkadaşlık isteği',
          body: `${who} sana arkadaşlık isteği gönderdi`,
        });
      }
      pres.loadRequests().catch(() => {});
      pres.loadFriends().catch(() => {});
    }),

    on('friend.accepted', (p) => {
      const who = p?.by_username || 'Bir kullanıcı';
      const pres = usePresence.getState();
      if (!isSelfDnd()) {
        useUI.getState().addToast({ type: 'friend.accepted', payload: p || {} });
        notify('friend.accepted', {
          title: 'Arkadaşlık kabul edildi',
          body: `${who} arkadaşlık isteğini kabul etti`,
        });
      }
      pres.loadFriends().catch(() => {});
      pres.loadRequests().catch(() => {});
    }),

    on('friend.request_canceled', () => {
      const pres = usePresence.getState();
      pres.loadRequests().catch(() => {});
      pres.loadFriends().catch(() => {});
    }),

    on('friend.removed', (p) => {
      useUI.getState().addToast({ type: 'friend.removed', payload: p || {} });
      const pres = usePresence.getState();
      pres.loadFriends().catch(() => {});
      pres.loadRequests().catch(() => {});
    }),

    on('ws.open', () => {
      const pres = usePresence.getState();
      pres.loadFriends().catch(() => {});
      pres.loadRequests().catch(() => {});
      pres.loadLauncherUsers({ reset: true }).catch(() => {});
      useChat.getState().loadThreads().catch(() => {});
      useWallet.getState().loadBalance().catch(() => {});
      import('../../store/useSolarisSettings')
        .then(({ useSolarisSettings }) => {
          useSolarisSettings.getState().syncBetaAccess().catch(() => {});
        })
        .catch(() => {});
    }),

    on('call.incoming', (p) => {
      if (!p) return;
      if (useUI.getState().gameRunning) {
        console.log('[ws] ignoring incoming call on launcher because game is running');
        return;
      }
      useVoiceCall.getState().handleIncomingCall(p);
    }),

    on('call.answered', async (p) => {
      if (!p || !inLauncherCall()) return;  
      try { await voiceCallManager.handleAnswer(p.answer); } catch {}
      callSounds.stopCalling();
      callSounds.join();
      useVoiceCall.getState().handleCallAnswered();
    }),

    on('call.ice_candidate', async (p) => {
      if (!p?.candidate || !inLauncherCall()) return;
      try { await voiceCallManager.addIceCandidate(p.candidate); } catch {}
    }),

    on('call.rejected', () => {
      if (!inLauncherCall()) return;
      callSounds.stopCalling();
      voiceCallManager.cleanup();
      useVoiceCall.getState().handleCallRejected();
    }),

    on('call.ended', () => {
      if (!inLauncherCall()) return;
      callSounds.stopCalling();
      callSounds.stopRingtone();
      callSounds.leave();
      voiceCallManager.cleanup();
      useVoiceCall.getState().handleCallEnded();
    }),

    on('call.peer_state', (p) => {
      if (!p || !inLauncherCall()) return;
      useVoiceCall.getState().setPeerState(!!p.muted, !!p.deafened);
    }),

    on('call.busy', () => {
      if (!inLauncherCall()) return;
      callSounds.stopCalling();
      voiceCallManager.cleanup();
      useVoiceCall.getState().resetCall();
      useUI.getState().addToast({ type: 'info', message: 'Kullanıcı şu an başka bir görüşmede.' });
    }),

    on('call.unavailable', () => {
      if (!inLauncherCall()) return;
      callSounds.stopCalling();
      voiceCallManager.cleanup();
      useVoiceCall.getState().resetCall();
      useUI.getState().addToast({ type: 'info', message: 'Kullanıcı şu an çevrimiçi değil.' });
    }),

    on('call.reoffer', async (p) => {
      if (!p?.sdp || !voiceCallManager.isActive || !inLauncherCall()) return;
      try { await voiceCallManager.handleReconnectOffer(p.sdp); } catch {}
    }),
    on('call.reoffer_answer', async (p) => {
      if (!p?.sdp || !inLauncherCall()) return;
      try { await voiceCallManager.handleReofferAnswer(p.sdp); } catch {}
    }),

    on('auth.banned', (payload) => {
      try { voiceCallManager.cleanup?.(); } catch {}
      try { callSounds.stopCalling?.(); callSounds.stopRingtone?.(); } catch {}
      useVoiceCall.getState().resetCall?.();
      
      const current = useAuth.getState().user;
      if (current) {
        useAuth.getState().setUser({
          ...current,
          is_banned: true,
          ban_reason: payload?.reason || null,
          ban_expires_at: payload?.expires_at || null,
          ban_is_permanent: payload?.is_permanent ?? true,
        });
      }
      useUI.getState().addToast({
        type: 'error',
        message: 'Hesabınız yasaklandı.',
      });
    }),

    on('auth.unbanned', () => {
      useUI.getState().addToast({
        type: 'info',
        message: 'Yasak kaldırıldı. Tüm özellikler tekrar kullanılabilir.',
      });
      useAuth.getState().refreshMe?.();
    }),

    on('group.created',           (p) => useGroups.getState().onGroupCreated(p)),
    on('group.updated',           (p) => useGroups.getState().onGroupUpdated(p)),
    on('group.deleted',           (p) => useGroups.getState().onGroupDeleted(p)),
    on('group.member.added',      (p) => useGroups.getState().onMemberAdded(p)),
    on('group.member.removed',    (p) => useGroups.getState().onMemberRemoved(p)),
    on('group.invited',           (p) => useGroups.getState().onInvited(p)),
    on('group.owner.transferred', (p) => useGroups.getState().onOwnerTransferred(p)),
    on('group.message', (p) => {
      if (!p) return;
      useGroupChat.getState().onGroupMessage(p);
      const myId = typeof getUserId === 'function' ? getUserId() : null;
      if (!myId || p.sender_id === myId || isSelfDnd()) return;
      const groups = useGroups.getState().groups;
      const group = groups.find((g) => g.id === p.group_id);
      const groupName = group?.name || 'Grup';
      const senderName = p.sender?.display_name || p.sender?.username || 'Biri';
      notify('message', {
        title: groupName,
        body: `${senderName}: ${(p.body || '').slice(0, 100)}`,
        key: `group:${p.group_id}`,
      });
    }),
    on('group.typing',            (p) => useGroupChat.getState().onGroupTyping(p)),

    on('voice.room.member_joined', (p) => useVoiceRoom.getState().onMemberJoined(p)),
    on('voice.room.member_left',   (p) => useVoiceRoom.getState().onMemberLeft(p)),
    on('voice.room.closed',        (p) => useVoiceRoom.getState().onRoomClosed(p)),
    on('voice.room.offer',         (p) => useVoiceRoom.getState().onOffer(p)),
    on('voice.room.answer',        (p) => useVoiceRoom.getState().onAnswer(p)),
    on('voice.room.ice',           (p) => useVoiceRoom.getState().onIce(p)),
    on('voice.room.speaking',      (p) => useVoiceRoom.getState().onSpeaking(p)),
    on('voice.room.state_update',  (p) => useVoiceRoom.getState().onStateUpdate(p)),

    on('wallet.updated', (p) => useWallet.getState().onWalletUpdated(p)),

    on('cosmetics.granted', (p) => {
      if (!p) return;
      const name = p.display_name || 'Yeni kozmetik';
      const msg = p.reason === 'discord_booster'
        ? `Discord Pelerinin hesabına tanımlandı: ${name}! Gardroptan takabilirsin.`
        : `${name} hesabına tanımlandı!`;
      useUI.getState().addToast({ type: 'success', message: msg });
    }),

    on('level.up', (p) => {
      if (!p) return;
      useUI.getState().addToast({
        type: 'success',
        message: `🎉 Seviye atladın! Yeni seviyen: ${p.level}. Görevler sekmesinden ödülünü al.`,
      });
    }),
    on('quest.completed', (p) => {
      if (!p) return;
      const reward = [p.lp_reward ? `${p.lp_reward} LP` : null,
                      p.suncoin_reward ? `${p.suncoin_reward} SC` : null]
        .filter(Boolean).join(' + ');
      useUI.getState().addToast({
        type: 'success',
        message: `✅ Görev tamamlandı: ${p.title}${reward ? ` (${reward})` : ''} — ödülünü almayı unutma!`,
      });
    }),
    on('spray.denied', (p) => {
      const reason = p?.reason === 'cooldown'
        ? `Sprey beklemede — ${p.retry_in ?? 45} sn sonra tekrar dene.`
        : 'Bu sprey için aktif kiran yok.';
      useUI.getState().addToast({ type: 'error', message: reason });
    }),
  ];

  return () => offs.forEach((fn) => { try { fn(); } catch {} });
}
