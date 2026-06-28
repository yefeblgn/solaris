

import { send } from '../ws/socket';
import { useAudioSettings } from '../../store/useAudioSettings';
import { useVoiceRoom } from '../../store/useVoiceRoom';
import { getIceConfig } from '../api/call';

const STUN_FALLBACK = { iceServers: [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
] };

const SPEAKING_THRESHOLD = 8;
const SPEAKING_TICK_MS = 100;

let _iceConfig = null;

async function _fetchIceConfig() {
  if (_iceConfig) return _iceConfig;
  try {
    const servers = await getIceConfig();
    _iceConfig = { iceServers: servers };
  } catch {
    _iceConfig = STUN_FALLBACK;
  }
  return _iceConfig;
}

let _roomId = null;
let _selfId = null;
let _localStream = null;

let _localStreamPromise = null;
const _pcs = new Map();          
const _iceQueues = new Map();     
const _audioEls = new Map();      
const _analysers = new Map();     
let _localAnalyser = null;
let _localAnalyserData = null;
let _localAnalyserSource = null;
let _audioCtx = null;
let _speakingTimer = null;
let _audioHostEl = null;          
let _lastLocalSpeaking = false;

const _pendingSignals = [];       
const _PENDING_CAP = 128;
const _reconnecting = new Set();  
const _reconnectTimers = new Map(); 

function _getAudioCtx() {
  if (!_audioCtx || _audioCtx.state === 'closed') {
    _audioCtx = new AudioContext();
  }
  if (_audioCtx.state === 'suspended') _audioCtx.resume().catch(() => {});
  return _audioCtx;
}

function _playWithGestureRetry(el) {
  const p = el.play();
  if (p && typeof p.catch === 'function') {
    p.catch(() => {
      const retry = () => {
        el.play().catch(() => {});
        window.removeEventListener('pointerdown', retry);
        window.removeEventListener('keydown', retry);
      };
      window.addEventListener('pointerdown', retry, { once: true });
      window.addEventListener('keydown', retry, { once: true });
    });
  }
}

function _ensureAudioHost() {
  if (_audioHostEl && document.body.contains(_audioHostEl)) return _audioHostEl;
  _audioHostEl = document.createElement('div');
  _audioHostEl.id = 'voiceroom-audio-host';
  _audioHostEl.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:0;height:0;';
  document.body.appendChild(_audioHostEl);
  return _audioHostEl;
}

function _attachLocalAnalyser(stream) {
  try {
    const ctx = _getAudioCtx();
    if (_localAnalyserSource) try { _localAnalyserSource.disconnect(); } catch {}
    _localAnalyserSource = ctx.createMediaStreamSource(stream);
    _localAnalyser = ctx.createAnalyser();
    _localAnalyser.fftSize = 256;
    _localAnalyserData = new Uint8Array(_localAnalyser.frequencyBinCount);
    _localAnalyserSource.connect(_localAnalyser);
  } catch (err) { console.warn('[VoiceRoom] local analyser fail', err); }
}

function _attachRemoteAnalyser(userId, stream) {
  try {
    const ctx = _getAudioCtx();
    const existing = _analysers.get(userId);
    if (existing) { try { existing.source.disconnect(); } catch {} }
    const source = ctx.createMediaStreamSource(stream);
    const node = ctx.createAnalyser();
    node.fftSize = 256;
    const data = new Uint8Array(node.frequencyBinCount);
    source.connect(node);
    _analysers.set(userId, { node, data, source });
  } catch (err) { console.warn('[VoiceRoom] remote analyser fail', err); }
}

function _startSpeakingDetection() {
  if (_speakingTimer) return;
  _speakingTimer = setInterval(() => {
    
    let localSpeaking = false;
    if (_localAnalyser && _localAnalyserData) {
      _localAnalyser.getByteFrequencyData(_localAnalyserData);
      const avg = _localAnalyserData.reduce((a, b) => a + b, 0) / _localAnalyserData.length;
      localSpeaking = avg > SPEAKING_THRESHOLD;
    }
    if (localSpeaking !== _lastLocalSpeaking) {
      _lastLocalSpeaking = localSpeaking;
      useVoiceRoom.getState().setLocalSpeaking(localSpeaking);
      if (_roomId) send({ type: 'voice.room.speaking', payload: { room_id: _roomId, speaking: localSpeaking } });
    }

    for (const [uid, { node, data }] of _analysers.entries()) {
      node.getByteFrequencyData(data);
      const avg = data.reduce((a, b) => a + b, 0) / data.length;
      const speaking = avg > SPEAKING_THRESHOLD;
      useVoiceRoom.getState().setMemberSpeakingLocal(uid, speaking);
    }
  }, SPEAKING_TICK_MS);
}

async function _getStream(deviceId) {
  const s = useAudioSettings.getState();
  return navigator.mediaDevices.getUserMedia({
    audio: {
      noiseSuppression: s.noiseSuppression,
      echoCancellation: s.echoCancellation,
      autoGainControl:  s.autoGainControl,
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    },
  });
}

async function _ensureLocalStream() {
  if (_localStream) return _localStream;
  if (!_localStreamPromise) {
    const s = useAudioSettings.getState();
    _localStreamPromise = _getStream(s.selectedInputId || undefined)
      .then((stream) => {
        _localStream = stream;
        _attachLocalAnalyser(stream);
        _startSpeakingDetection();
        return stream;
      })
      .catch((err) => {
        _localStreamPromise = null; 
        throw err;
      });
  }
  return _localStreamPromise;
}

function _ensureLocalTracks(pc) {
  if (!pc || !_localStream) return;
  const hasAudioSender = pc.getSenders().some((s) => s.track && s.track.kind === 'audio');
  if (hasAudioSender) return;
  for (const track of _localStream.getAudioTracks()) {
    pc.addTrack(track, _localStream);
  }
}

async function _createPCFor(peerId) {
  if (_pcs.has(peerId)) return _pcs.get(peerId);

  await _ensureLocalStream();
  const iceConfig = await _fetchIceConfig();
  const pc = new RTCPeerConnection(iceConfig);
  _pcs.set(peerId, pc);

  _ensureLocalTracks(pc);

  pc.onicecandidate = ({ candidate }) => {
    if (candidate && _roomId) {
      send({
        type: 'voice.room.ice',
        payload: {
          room_id: _roomId,
          target_id: peerId,
          candidate: candidate.toJSON(),
        },
      });
    }
  };

  pc.ontrack = (e) => {
    const stream = e.streams[0] || new MediaStream([e.track]);
    let el = _audioEls.get(peerId);
    if (!el) {
      el = document.createElement('audio');
      el.autoplay = true;
      _ensureAudioHost().appendChild(el);
      _audioEls.set(peerId, el);
    }
    if (el.srcObject !== stream) el.srcObject = stream;

    const s = useAudioSettings.getState();
    if (s.selectedOutputId && el.setSinkId) {
      el.setSinkId(s.selectedOutputId).catch(() => {});
    }
    el.volume = Math.max(0, Math.min(1, (s.outputVolume ?? 100) / 100));

    if (useVoiceRoom.getState().isDeafened) {
      try { el.pause(); } catch {}
    } else {
      _playWithGestureRetry(el);
    }

    _attachRemoteAnalyser(peerId, stream);
  };

  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    if (st === 'connected' && _reconnecting.has(peerId)) {
      _reconnecting.delete(peerId);
      const t = _reconnectTimers.get(peerId);
      if (t) { clearTimeout(t); _reconnectTimers.delete(peerId); }
    } else if (st === 'failed' || st === 'disconnected') {
      _attemptReconnectPeer(peerId).catch(() => {});
    } else if (st === 'closed') {
      _tearDownPeer(peerId);
    }
  };

  return pc;
}

function _tearDownPeer(peerId) {
  const t = _reconnectTimers.get(peerId);
  if (t) { clearTimeout(t); _reconnectTimers.delete(peerId); }
  _reconnecting.delete(peerId);
  const pc = _pcs.get(peerId);
  if (pc) { try { pc.close(); } catch {} _pcs.delete(peerId); }
  _iceQueues.delete(peerId);
  const el = _audioEls.get(peerId);
  if (el) {
    try { el.pause(); } catch {}
    try { el.srcObject = null; } catch {}
    try { el.remove(); } catch {}
    _audioEls.delete(peerId);
  }
  const an = _analysers.get(peerId);
  if (an) { try { an.source.disconnect(); } catch {} _analysers.delete(peerId); }
}

async function _attemptReconnectPeer(peerId) {
  if (_reconnecting.has(peerId) || !_pcs.has(peerId) || !_roomId) return;
  _reconnecting.add(peerId);
  const pc = _pcs.get(peerId);

  try { pc.restartIce?.(); } catch {}

  if (_selfId && String(_selfId) < String(peerId)) {
    try {
      const offer = await pc.createOffer({ iceRestart: true, offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      send({ type: 'voice.room.offer', payload: { room_id: _roomId, target_id: peerId, sdp: pc.localDescription } });
    } catch (err) {
      console.warn('[VoiceRoom] reconnect offer fail', err);
    }
  }

  const timer = setTimeout(() => {
    _reconnectTimers.delete(peerId);
    _reconnecting.delete(peerId);
    const current = _pcs.get(peerId);
    if (!current || current.connectionState !== 'connected') {
      _tearDownPeer(peerId);
    }
  }, 8000);
  _reconnectTimers.set(peerId, timer);
}

async function _processIceQueue(peerId, pc) {
  const queue = _iceQueues.get(peerId);
  if (!queue) return;
  _iceQueues.delete(peerId);
  for (const cand of queue) {
    try {
      await pc.addIceCandidate(new RTCIceCandidate(cand));
    } catch (e) {
      console.warn(`[VoiceRoom] Failed to add queued ICE candidate for ${peerId}`, e);
    }
  }
}

function _bufferSignal(kind, payload) {
  if (_pendingSignals.length >= _PENDING_CAP) _pendingSignals.shift();
  _pendingSignals.push({ kind, payload });
}

async function _drainPendingSignals() {
  if (_pendingSignals.length === 0) return;
  const items = _pendingSignals.splice(0, _pendingSignals.length);
  for (const { kind, payload } of items) {
    
    if (payload.room_id && _roomId && payload.room_id !== _roomId) continue;
    try {
      if (kind === 'offer') await voiceRoomManager.handleOffer(payload);
      else if (kind === 'answer') await voiceRoomManager.handleAnswer(payload);
    } catch (err) {
      console.warn('[VoiceRoom] drain signal fail', err);
    }
  }
}

export const voiceRoomManager = {
  get isActive() { return _roomId !== null; },
  get roomId() { return _roomId; },

  async start({ roomId, selfId, otherMemberIds }) {
    if (_roomId === roomId) return;  
    if (_roomId) this.stop();        

    _roomId = roomId;
    _selfId = selfId;

    await _ensureLocalStream();

    await _drainPendingSignals();

    for (const peerId of otherMemberIds) {
      if (peerId === selfId) continue;
      
      const existing = _pcs.get(peerId);
      if (existing && existing.remoteDescription && existing.remoteDescription.type) continue;
      const pc = await _createPCFor(peerId);
      _ensureLocalTracks(pc);
      if (String(selfId) < String(peerId)) {
        try {
          const offer = await pc.createOffer({ offerToReceiveAudio: true });
          await pc.setLocalDescription(offer);
          send({
            type: 'voice.room.offer',
            payload: { room_id: roomId, target_id: peerId, sdp: pc.localDescription },
          });
        } catch (err) {
          console.warn('[VoiceRoom] offer create fail', err);
        }
      }
      
    }
  },

  async handleNewPeer(peerId) {
    if (!_roomId || peerId === _selfId) return;
    const pc = await _createPCFor(peerId);
    _ensureLocalTracks(pc);
    if (String(_selfId) < String(peerId)) {
      try {
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
        send({
          type: 'voice.room.offer',
          payload: { room_id: _roomId, target_id: peerId, sdp: pc.localDescription },
        });
      } catch (err) {
        console.warn('[VoiceRoom] handleNewPeer offer fail', err);
      }
    }
  },

  async handleOffer({ from_user_id, sdp, room_id }) {
    
    if (!_roomId) { _bufferSignal('offer', { from_user_id, sdp, room_id }); return; }
    if (room_id && room_id !== _roomId) return; 
    const pc = await _createPCFor(from_user_id);

    _ensureLocalTracks(pc);
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      send({
        type: 'voice.room.answer',
        payload: { room_id: _roomId, target_id: from_user_id, sdp: pc.localDescription },
      });
      await _processIceQueue(from_user_id, pc);
    } catch (err) {
      console.warn('[VoiceRoom] handleOffer fail', err);
    }
  },

  async handleAnswer({ from_user_id, sdp, room_id }) {
    if (!_roomId) { _bufferSignal('answer', { from_user_id, sdp, room_id }); return; }
    if (room_id && room_id !== _roomId) return;
    const pc = _pcs.get(from_user_id);
    if (!pc) return;
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      await _processIceQueue(from_user_id, pc);
    }
    catch (err) { console.warn('[VoiceRoom] handleAnswer fail', err); }
  },

  async handleIce({ from_user_id, candidate }) {
    if (!from_user_id || !candidate) return;
    const pc = _pcs.get(from_user_id);

    if (pc && pc.remoteDescription && pc.remoteDescription.type) {
      try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); }
      catch {}
    } else {
      if (!_iceQueues.has(from_user_id)) {
        _iceQueues.set(from_user_id, []);
      }
      _iceQueues.get(from_user_id).push(candidate);
    }
  },

  removePeer(peerId) { _tearDownPeer(peerId); },

  toggleMute() {
    if (!_localStream) return false;
    const track = _localStream.getAudioTracks()[0];
    if (!track) return false;
    track.enabled = !track.enabled;
    return !track.enabled;  
  },

  setMuted(muted) {
    if (!_localStream) return !!muted;
    const track = _localStream.getAudioTracks()[0];
    if (!track) return !!muted;
    track.enabled = !muted;
    return !!muted;
  },

  setDeafened(deafened) {
    for (const el of _audioEls.values()) {
      if (deafened) { try { el.pause(); } catch {} }
      else _playWithGestureRetry(el);
    }
    if (deafened && _localStream) {
      const track = _localStream.getAudioTracks()[0];
      if (track) track.enabled = false;
    }
    return !!deafened;
  },

  async switchInputDevice(deviceId) {
    if (!_roomId || !_localStream) return;
    try {
      const newStream = await _getStream(deviceId || undefined);
      const newTrack = newStream.getAudioTracks()[0];
      if (!newTrack) { newStream.getTracks().forEach((t) => t.stop()); return; }

      for (const pc of _pcs.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
        if (sender) await sender.replaceTrack(newTrack);
      }

      _localStream.getTracks().forEach((t) => t.stop());
      _localStream = newStream;
      _localStreamPromise = Promise.resolve(newStream);
      _attachLocalAnalyser(_localStream);
    } catch (err) { console.warn('[VoiceRoom] switchInputDevice fail', err); }
  },

  setOutputDevice(deviceId) {
    for (const el of _audioEls.values()) {
      if (el.setSinkId) el.setSinkId(deviceId || '').catch(() => {});
    }
  },

  setOutputVolume(v) {
    for (const el of _audioEls.values()) {
      el.volume = Math.max(0, Math.min(1, v / 100));
    }
  },

  get isReconnecting() { return _reconnecting.size > 0; },

  stop() {
    for (const t of _reconnectTimers.values()) clearTimeout(t);
    _reconnectTimers.clear();
    _reconnecting.clear();
    if (_speakingTimer) { clearInterval(_speakingTimer); _speakingTimer = null; }
    for (const peerId of Array.from(_pcs.keys())) _tearDownPeer(peerId);
    _iceQueues.clear();
    _pendingSignals.length = 0;
    if (_localAnalyserSource) { try { _localAnalyserSource.disconnect(); } catch {} _localAnalyserSource = null; }
    _localAnalyser = null;
    _localAnalyserData = null;
    if (_localStream) {
      _localStream.getTracks().forEach((t) => t.stop());
      _localStream = null;
    }
    _localStreamPromise = null;
    if (_audioCtx) {
      try { _audioCtx.close(); } catch {}
      _audioCtx = null;
    }
    if (_audioHostEl) {
      try { _audioHostEl.remove(); } catch {}
      _audioHostEl = null;
    }
    _roomId = null;
    _selfId = null;
    _lastLocalSpeaking = false;
  },

  getInputLevel() {
    if (!_localAnalyser || !_localAnalyserData) return 0;
    _localAnalyser.getByteFrequencyData(_localAnalyserData);
    const avg = _localAnalyserData.reduce((a, b) => a + b, 0) / _localAnalyserData.length;
    return Math.min(1, avg / 90);
  },

  async getStats() {
    if (!_roomId || _pcs.size === 0) return null;
    let totalRtt = 0, rttCount = 0, totalReceived = 0, totalLost = 0;
    let anyRelay = false, anyDirect = false;
    for (const [, pc] of _pcs) {
      try {
        const report = await pc.getStats();
        report.forEach((r) => {
          if (r.type === 'candidate-pair' && (r.nominated || r.state === 'succeeded')) {
            if (r.currentRoundTripTime != null) { totalRtt += Math.round(r.currentRoundTripTime * 1000); rttCount++; }
            if (r.localCandidateId) {
              const local = report.get(r.localCandidateId);
              if (local) { if (local.candidateType === 'relay') anyRelay = true; else anyDirect = true; }
            }
          }
          if (r.type === 'inbound-rtp' && r.kind === 'audio') {
            totalReceived += (r.packetsReceived || 0);
            totalLost += (r.packetsLost || 0);
          }
        });
      } catch {}
    }
    const total = totalReceived + totalLost;
    return {
      ping: rttCount > 0 ? Math.round(totalRtt / rttCount) : null,
      packetLoss: total > 0 ? parseFloat(((totalLost / total) * 100).toFixed(1)) : 0,
      connectionType: anyRelay ? 'relay' : (anyDirect ? 'direct' : 'unknown'),
      status: _reconnecting.size > 0 ? 'reconnecting' : 'connected',
    };
  },
};
