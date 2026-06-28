

let audioCtx = null;

function ensureAudioCtx() {
  if (audioCtx) return audioCtx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  } catch {
    audioCtx = null;
  }
  return audioCtx;
}

function playChime(kind = 'message') {
  const ctx = ensureAudioCtx();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});

  const profiles = {
    message:           { f1: 880,  f2: 1175, gain: 0.10, dur: 0.18 }, 
    'friend.request':  { f1: 660,  f2: 990,  gain: 0.12, dur: 0.22 }, 
    'friend.accepted': { f1: 784,  f2: 1318, gain: 0.13, dur: 0.26 }, 
    'friend.online':   { f1: 523,  f2: 784,  gain: 0.08, dur: 0.16 }, 
  };
  const p = profiles[kind] || profiles.message;

  const now = ctx.currentTime;
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();

  osc1.type = 'sine';
  osc2.type = 'sine';
  osc1.frequency.setValueAtTime(p.f1, now);
  osc2.frequency.setValueAtTime(p.f2, now + p.dur * 0.55);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(p.gain, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);

  osc1.connect(gain);
  osc2.connect(gain);
  gain.connect(ctx.destination);

  osc1.start(now);
  osc2.start(now + p.dur * 0.55);
  osc1.stop(now + p.dur);
  osc2.stop(now + p.dur);
}

async function getSetting(key, fallback) {
  try {
    const s = await window.electronAPI?.store?.get?.('settings');
    if (s && Object.prototype.hasOwnProperty.call(s, key)) return s[key];
    return fallback;
  } catch {
    return fallback;
  }
}

function showNative({ title, body, kind = 'message', peerId } = {}) {
  try {
    window.electronAPI?.notify?.show?.({ title, body, kind, peerId });
  } catch {  }
}

const _pendingNotifs = new Set();

if (typeof window !== 'undefined') {
  window.addEventListener('focus', () => _pendingNotifs.clear(), { passive: true });
}

export async function notify(kind, { title, body, key } = {}) {
  
  const settingsKey = ({
    message:           'notifMessage',
    'friend.request':  'notifFriendReq',
    'friend.accepted': 'notifFriendReq',
  })[kind] || null;
  const enabled = settingsKey ? await getSetting(settingsKey, true) : true;
  if (!enabled) return;

  try { playChime(kind); } catch {  }

  if (title && body) {
    if (kind === 'message' && key !== undefined) {
      if (!_pendingNotifs.has(key)) {
        _pendingNotifs.add(key);
        showNative({ title, body, kind, peerId: key });
      }
      
    } else {
      showNative({ title, body, kind });
    }
  }
}

if (typeof window !== 'undefined') {
  const resume = () => {
    try { ensureAudioCtx()?.resume?.(); } catch {}
    window.removeEventListener('pointerdown', resume);
    window.removeEventListener('keydown',     resume);
  };
  window.addEventListener('pointerdown', resume, { once: true });
  window.addEventListener('keydown',     resume, { once: true });
}
