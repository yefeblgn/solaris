

const _cache = {};

function _get(name, loop = false) {
  if (!_cache[name]) {
    const a = new Audio(`./sounds/${name}.mp3`);
    a.loop = loop;
    a.onerror = () => console.warn(`[callSounds] Failed to load: sounds/${name}.mp3`);
    _cache[name] = a;
  }
  return _cache[name];
}

function _oneShot(name) {
  const a = new Audio(`./sounds/${name}.mp3`);
  a.onerror = () => console.warn(`[callSounds] Failed to load: sounds/${name}.mp3`);
  a.play().catch((e) => console.warn(`[callSounds] play() blocked for ${name}:`, e));
}

export const callSounds = {
  startCalling() {
    const a = _get('calling', true);
    a.currentTime = 0;
    a.play().catch((e) => console.warn('[callSounds] calling play() blocked:', e));
  },
  stopCalling() {
    const a = _get('calling', true);
    a.pause();
    a.currentTime = 0;
  },

  startRingtone() {
    const a = _get('ringtone', true);
    a.currentTime = 0;
    a.play().catch((e) => console.warn('[callSounds] ringtone play() blocked:', e));
  },
  stopRingtone() {
    const a = _get('ringtone', true);
    a.pause();
    a.currentTime = 0;
  },

  join:       () => _oneShot('voice_join'),
  leave:      () => _oneShot('voice_leave'),
  muted:      () => _oneShot('voice_mute'),
  unmuted:    () => _oneShot('voice_unmute'),
  deafened:   () => _oneShot('voice_deafen'),
  undeafened: () => _oneShot('voice_undeafen'),
};
