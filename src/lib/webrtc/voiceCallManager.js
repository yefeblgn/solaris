

import { send } from '../ws/socket';
import { useAudioSettings } from '../../store/useAudioSettings';
import { useVoiceCall } from '../../store/useVoiceCall';
import { getIceConfig } from '../api/call';
import { voiceRoomManager } from './voiceRoomManager';

const STUN_FALLBACK = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

let _cachedIceConfig = null;

let _isReconnecting = false;
let _reconnectTimer = null;

async function _fetchIceConfig() {
  if (_cachedIceConfig) return _cachedIceConfig;
  try {
    const servers = await getIceConfig();
    _cachedIceConfig = { iceServers: servers };
  } catch (err) {
    console.warn('[VoiceCall] ICE config fetch failed, falling back to STUN-only:', err?.message);
    _cachedIceConfig = STUN_FALLBACK;
  }
  return _cachedIceConfig;
}

const SPEAKING_THRESHOLD = 8; 

let pc = null;
let localStream = null;       
let remoteAudio = null;       
let remoteStream = null;      

let _audioCtx = null;
let _localAnalyser = null;    
let _remoteAnalyser = null;   
let _localSource = null;      
let _remoteSource = null;     
let _speakingTimer = null;
let _localAnalyserData = null;
let _remoteAnalyserData = null;

let _peerId = null;
const _iceBuf = [];           
let _remoteSet = false;

function _getAudioCtx() {
  if (!_audioCtx || _audioCtx.state === 'closed') {
    _audioCtx = new AudioContext();
  }
  if (_audioCtx.state === 'suspended') _audioCtx.resume().catch(() => {});
  return _audioCtx;
}

function _attachLocalAnalyser(stream) {
  try {
    const ctx = _getAudioCtx();
    if (_localSource) {
      try { _localSource.disconnect(); } catch {}
    }
    _localSource = ctx.createMediaStreamSource(stream);
    _localAnalyser = ctx.createAnalyser();
    _localAnalyser.fftSize = 256;
    _localAnalyserData = new Uint8Array(_localAnalyser.frequencyBinCount);
    _localSource.connect(_localAnalyser);
  } catch (err) {
    console.warn('[VoiceCall] local analyser setup failed:', err);
  }
}

function _attachRemoteAnalyser(stream) {
  try {
    const ctx = _getAudioCtx();
    if (_remoteSource) {
      try { _remoteSource.disconnect(); } catch {}
    }
    _remoteSource = ctx.createMediaStreamSource(stream);
    _remoteAnalyser = ctx.createAnalyser();
    _remoteAnalyser.fftSize = 256;
    _remoteAnalyserData = new Uint8Array(_remoteAnalyser.frequencyBinCount);
    _remoteSource.connect(_remoteAnalyser);
  } catch (err) {
    console.warn('[VoiceCall] remote analyser setup failed:', err);
  }
}

function _startSpeakingDetection() {
  if (_speakingTimer) return;
  _speakingTimer = setInterval(() => {
    let local = false, peer = false;
    if (_localAnalyser && _localAnalyserData) {
      _localAnalyser.getByteFrequencyData(_localAnalyserData);
      const avg = _localAnalyserData.reduce((a, b) => a + b, 0) / _localAnalyserData.length;
      local = avg > SPEAKING_THRESHOLD;
    }
    if (_remoteAnalyser && _remoteAnalyserData) {
      _remoteAnalyser.getByteFrequencyData(_remoteAnalyserData);
      const avg = _remoteAnalyserData.reduce((a, b) => a + b, 0) / _remoteAnalyserData.length;
      peer = avg > SPEAKING_THRESHOLD;
    }
    useVoiceCall.getState().setSpeaking(local, peer);
  }, 100);
}

async function _getStream(deviceId) {
  const s = useAudioSettings.getState();
  const constraints = {
    audio: {
      noiseSuppression: s.noiseSuppression,
      echoCancellation: s.echoCancellation,
      autoGainControl:  s.autoGainControl,
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    },
  };
  return navigator.mediaDevices.getUserMedia(constraints);
}

function _applyInputVolumeToSender(volumePct) {
  if (!pc) return;
  const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
  if (!sender || !sender.getParameters) return;
  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }

    void params;
    void volumePct;
  } catch {
    
  }
}

function _beginReconnect() {
  if (_isReconnecting || !pc) return;
  _isReconnecting = true;
  useVoiceCall.getState().setReconnecting(true);

  try { pc.restartIce?.(); } catch {}

  _reconnectTimer = setTimeout(() => {
    _reconnectTimer = null;
    if (!pc || pc.connectionState === 'connected') return;
    _isReconnecting = false;
    
    if (_peerId) send({ type: 'call.hangup', payload: { target_id: _peerId } });
    voiceCallManager.cleanup();
    useVoiceCall.getState().handleCallEnded();
  }, 7000);
}

async function _setupPC(peerId) {
  if (pc) {
    try { pc.close(); } catch {}

    _iceBuf.length = 0;
  }
  _remoteSet = false;
  _peerId = peerId;

  const s = useAudioSettings.getState();
  localStream = await _getStream(s.selectedInputId || undefined);

  _attachLocalAnalyser(localStream);
  _startSpeakingDetection();

  const iceConfig = await _fetchIceConfig();
  pc = new RTCPeerConnection(iceConfig);

  for (const track of localStream.getAudioTracks()) {

    track.enabled = true;
    pc.addTrack(track, localStream);
  }

  _applyInputVolumeToSender(useAudioSettings.getState().inputVolume);

  pc.onicecandidate = ({ candidate }) => {
    if (candidate) {
      send({ type: 'call.ice_candidate', payload: { target_id: peerId, candidate: candidate.toJSON() } });
    }
  };

  pc.ontrack = (e) => {
    remoteStream = e.streams[0] || new MediaStream([e.track]);
    _bindStreamToAudioEl();
    _attachRemoteAnalyser(remoteStream);
  };

  useVoiceCall.getState().setMediaState('connecting');

  pc.oniceconnectionstatechange = () => {
    if (!pc) return;
    console.info('[VoiceCall] ICE state:', pc.iceConnectionState);
  };

  pc.onconnectionstatechange = () => {
    if (!pc) return;
    const state = pc.connectionState;
    console.info('[VoiceCall] connection state:', state);
    if (state === 'connected') {
      useVoiceCall.getState().setMediaState('connected');
      if (_isReconnecting) {
        _isReconnecting = false;
        if (_reconnectTimer) { clearTimeout(_reconnectTimer); _reconnectTimer = null; }
        useVoiceCall.getState().setReconnecting(false);
      }
    } else if (state === 'failed' || state === 'disconnected') {
      useVoiceCall.getState().setMediaState('failed');
      _beginReconnect();
    } else if (state === 'closed') {
      voiceCallManager.cleanup();
    }
  };

  pc.onnegotiationneeded = async () => {
    if (!_isReconnecting || !pc || !_peerId) return;
    try {
      const offer = await pc.createOffer({ iceRestart: true, offerToReceiveAudio: true, offerToReceiveVideo: false });
      await pc.setLocalDescription(offer);
      send({ type: 'call.reoffer', payload: { target_id: _peerId, sdp: pc.localDescription } });
    } catch (err) {
      console.warn('[VoiceCall] reoffer create fail:', err?.message);
    }
  };
}

async function _drainIceBuf() {
  for (const c of _iceBuf) {
    try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch {}
  }
  _iceBuf.length = 0;
}

function _bindStreamToAudioEl() {
  if (!remoteAudio || !remoteStream) return;
  try {
    if (remoteAudio.srcObject !== remoteStream) {
      remoteAudio.srcObject = remoteStream;
    }
    
    const s = useAudioSettings.getState();
    if (s.selectedOutputId && remoteAudio.setSinkId) {
      remoteAudio.setSinkId(s.selectedOutputId).catch(() => {});
    }
    remoteAudio.volume = Math.max(0, Math.min(1, (s.outputVolume ?? 100) / 100));

    const playPromise = remoteAudio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err) => {
        console.warn('[VoiceCall] remote audio play() rejected, retrying on next gesture:', err?.name);
        const retry = () => {
          remoteAudio?.play().catch(() => {});
          window.removeEventListener('pointerdown', retry);
          window.removeEventListener('keydown', retry);
        };
        window.addEventListener('pointerdown', retry, { once: true });
        window.addEventListener('keydown', retry, { once: true });
      });
    }
  } catch (err) {
    console.warn('[VoiceCall] _bindStreamToAudioEl failed:', err);
  }
}

export const voiceCallManager = {
  get isActive() { return pc !== null; },

  attachRemoteAudio(el) {
    if (!el) return;
    remoteAudio = el;
    _bindStreamToAudioEl();
  },

  detachRemoteAudio() {
    if (remoteAudio) {
      try { remoteAudio.pause(); } catch {}
      try { remoteAudio.srcObject = null; } catch {}
    }
    remoteAudio = null;
  },

  async startCall(peerId) {
    await _setupPC(peerId);
    const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: false });
    await pc.setLocalDescription(offer);
    return pc.localDescription;
  },

  async acceptCall(offer, peerId) {
    await _setupPC(peerId);
    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    _remoteSet = true;
    await _drainIceBuf();
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    return pc.localDescription;
  },

  async handleAnswer(answer) {
    if (!pc) return;
    await pc.setRemoteDescription(new RTCSessionDescription(answer));
    _remoteSet = true;
    await _drainIceBuf();
  },

  async addIceCandidate(candidate) {

    if (!pc || !_remoteSet) {
      _iceBuf.push(candidate);
      return;
    }
    try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
  },

  toggleMute() {
    if (!localStream) return false;
    const track = localStream.getAudioTracks()[0];
    if (!track) return false;
    track.enabled = !track.enabled;
    return !track.enabled; 
  },

  setMuted(muted) {
    if (!localStream) return !!muted;
    const track = localStream.getAudioTracks()[0];
    if (!track) return !!muted;
    track.enabled = !muted;
    return !!muted;
  },

  setDeafened(deafened) {
    if (remoteAudio) {
      if (deafened) {
        try { remoteAudio.pause(); } catch {}
      } else {
        const p = remoteAudio.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    }
    if (deafened && localStream) {
      const track = localStream.getAudioTracks()[0];
      if (track) track.enabled = false;
    }
    return !!deafened;
  },

  async switchInputDevice(deviceId) {
    if (!pc) return;
    try {
      const newStream = await _getStream(deviceId || undefined);
      const newTrack = newStream.getAudioTracks()[0];
      if (!newTrack) {
        newStream.getTracks().forEach((t) => t.stop());
        return;
      }
      const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
      if (sender) await sender.replaceTrack(newTrack);

      if (localStream) localStream.getTracks().forEach((t) => t.stop());
      localStream = newStream;
      _attachLocalAnalyser(localStream);
    } catch (err) {
      console.error('[VoiceCall] switchInputDevice error', err);
    }
  },

  setInputVolume(v) {
    _applyInputVolumeToSender(v);
  },

  getInputLevel() {
    if (!_localAnalyser || !_localAnalyserData) return 0;
    _localAnalyser.getByteFrequencyData(_localAnalyserData);
    const avg = _localAnalyserData.reduce((a, b) => a + b, 0) / _localAnalyserData.length;
    return Math.min(1, avg / 90);
  },

  setOutputVolume(v) {
    if (remoteAudio) remoteAudio.volume = Math.max(0, Math.min(1, v / 100));
  },

  setOutputDevice(deviceId) {
    if (remoteAudio && remoteAudio.setSinkId) {
      remoteAudio.setSinkId(deviceId || '').catch(() => {});
    }
  },

  async handleReconnectOffer(sdp) {
    if (!pc) return;
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      _remoteSet = true;
      await _drainIceBuf();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (_peerId) send({ type: 'call.reoffer_answer', payload: { target_id: _peerId, sdp: pc.localDescription } });
    } catch (err) {
      console.warn('[VoiceCall] handleReconnectOffer fail:', err?.message);
    }
  },

  async handleReofferAnswer(sdp) {
    if (!pc) return;
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      _remoteSet = true;
      await _drainIceBuf();
    } catch (err) {
      console.warn('[VoiceCall] handleReofferAnswer fail:', err?.message);
    }
  },

  async getStats() {
    if (!pc) return null;
    try {
      const report = await pc.getStats();
      let rtt = null, type = 'unknown';
      let packetsReceived = 0, packetsLost = 0;
      report.forEach((r) => {
        if (r.type === 'candidate-pair' && (r.nominated || r.state === 'succeeded')) {
          if (r.currentRoundTripTime != null) rtt = Math.round(r.currentRoundTripTime * 1000);
          if (r.localCandidateId) {
            const local = report.get(r.localCandidateId);
            if (local) type = local.candidateType === 'relay' ? 'relay' : 'direct';
          }
        }
        if (r.type === 'inbound-rtp' && r.kind === 'audio') {
          packetsReceived += (r.packetsReceived || 0);
          packetsLost += (r.packetsLost || 0);
        }
      });
      const total = packetsReceived + packetsLost;
      return {
        ping: rtt,
        packetLoss: total > 0 ? parseFloat(((packetsLost / total) * 100).toFixed(1)) : 0,
        connectionType: type,
        status: pc.connectionState,
      };
    } catch { return null; }
  },

  cleanup() {
    if (_reconnectTimer) { clearTimeout(_reconnectTimer); _reconnectTimer = null; }
    _isReconnecting = false;
    if (_speakingTimer) { clearInterval(_speakingTimer); _speakingTimer = null; }
    useVoiceCall.getState().setSpeaking(false, false);
    useVoiceCall.getState().setMediaState('idle');

    if (_localSource)  { try { _localSource.disconnect(); }  catch {} _localSource = null; }
    if (_remoteSource) { try { _remoteSource.disconnect(); } catch {} _remoteSource = null; }
    _localAnalyser = null;
    _remoteAnalyser = null;
    _localAnalyserData = null;
    _remoteAnalyserData = null;

    if (localStream) {
      localStream.getTracks().forEach((t) => t.stop());
      localStream = null;
    }

    if (_audioCtx) {
      try { _audioCtx.close(); } catch {}
      _audioCtx = null;
    }

    if (remoteAudio) {
      try { remoteAudio.pause(); } catch {}
      try { remoteAudio.srcObject = null; } catch {}
    }
    remoteStream = null;

    if (pc) {
      try { pc.close(); } catch {}
      pc = null;
    }

    _peerId = null;
    _iceBuf.length = 0;
    _remoteSet = false;
    _cachedIceConfig = null;
  },
};

export function applyAudioSettingsLive({ inputVolume, outputVolume, selectedInputId, selectedOutputId } = {}) {
  if (inputVolume !== undefined) {
    voiceCallManager.setInputVolume(inputVolume);
  }
  if (outputVolume !== undefined) {
    voiceCallManager.setOutputVolume(outputVolume);
    voiceRoomManager.setOutputVolume(outputVolume);
  }
  if (selectedInputId !== undefined) {
    voiceCallManager.switchInputDevice(selectedInputId);
    voiceRoomManager.switchInputDevice(selectedInputId);
  }
  if (selectedOutputId !== undefined) {
    voiceCallManager.setOutputDevice(selectedOutputId);
    voiceRoomManager.setOutputDevice(selectedOutputId);
  }
}
