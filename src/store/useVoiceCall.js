import { create } from 'zustand';

export const useVoiceCall = create((set) => ({
  callState: 'idle',   
  peerUser: null,      
  pendingOffer: null,  
  isMuted: false,
  isDeafened: false,
  callStartedAt: null, 

  handleIncomingCall: ({ from_user, offer }) =>
    set({ callState: 'incoming', peerUser: from_user, pendingOffer: offer }),

  handleCallAnswered: () =>
    set({ callState: 'connected', callStartedAt: Date.now(), pendingOffer: null }),

  handleCallRejected: () =>
    set({ callState: 'idle', peerUser: null, pendingOffer: null }),

  handleCallEnded: () =>
    set({ callState: 'idle', peerUser: null, isMuted: false, isDeafened: false, callStartedAt: null, pendingOffer: null, isPeerMuted: false, isPeerDeafened: false, mediaState: 'idle' }),

  reconnecting: false,

  mediaState: 'idle',
  setMediaState: (v) => set({ mediaState: v }),

  isSpeaking:     false,
  isPeerSpeaking: false,

  isPeerMuted:    false,
  isPeerDeafened: false,

  setMuted:          (v) => set({ isMuted: v }),
  setDeafened:       (v) => set({ isDeafened: v }),
  setPeerUser:       (u) => set({ peerUser: u }),
  setSpeaking:       (local, peer) => set({ isSpeaking: local, isPeerSpeaking: peer }),
  setPeerState:      (muted, deafened) => set({ isPeerMuted: muted, isPeerDeafened: deafened }),
  setReconnecting:   (v) => set({ reconnecting: v }),

  resetCall: () => set({
    callState: 'idle',
    peerUser: null,
    pendingOffer: null,
    isMuted: false,
    isDeafened: false,
    callStartedAt: null,
    isSpeaking: false,
    isPeerSpeaking: false,
    isPeerMuted: false,
    isPeerDeafened: false,
    reconnecting: false,
    mediaState: 'idle',
  }),
}));
