import { create } from 'zustand';

const STORE_KEY = 'audio.settings';

const DEFAULTS = {
  selectedInputId: '',    
  selectedOutputId: '',   
  inputVolume: 100,       
  outputVolume: 100,      
  noiseSuppression: true,
  echoCancellation: true,
  autoGainControl: false,
};

export const useAudioSettings = create((set, get) => ({
  ...DEFAULTS,
  inputDevices: [],   
  outputDevices: [],

  setSelectedInput:    (id) => set({ selectedInputId: id }),
  setSelectedOutput:   (id) => set({ selectedOutputId: id }),
  setInputVolume:      (v)  => set({ inputVolume: Number(v) }),
  setOutputVolume:     (v)  => set({ outputVolume: Number(v) }),
  setNoiseSuppression: (v)  => set({ noiseSuppression: v }),
  setEchoCancellation: (v)  => set({ echoCancellation: v }),
  setAutoGainControl:  (v)  => set({ autoGainControl: v }),

  loadDevices: async () => {
    try {
      
      const tmp = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
      tmp?.getTracks().forEach((t) => t.stop());
      const all = await navigator.mediaDevices.enumerateDevices();
      const fmt = (d, i, kind) => ({
        deviceId: d.deviceId,
        label: d.label || `${kind} ${i + 1}`,
      });
      set({
        inputDevices:  all.filter(d => d.kind === 'audioinput').map((d, i) => fmt(d, i, 'Mikrofon')),
        outputDevices: all.filter(d => d.kind === 'audiooutput').map((d, i) => fmt(d, i, 'Hoparlör')),
      });
    } catch {}
  },

  save: async () => {
    const s = get();
    await window.electronAPI?.store?.set(STORE_KEY, {
      selectedInputId:  s.selectedInputId,
      selectedOutputId: s.selectedOutputId,
      inputVolume:      s.inputVolume,
      outputVolume:     s.outputVolume,
      noiseSuppression: s.noiseSuppression,
      echoCancellation: s.echoCancellation,
      autoGainControl:  s.autoGainControl,
    });
  },

  hydrate: async () => {
    const stored = await window.electronAPI?.store?.get(STORE_KEY);
    if (stored) set({ ...DEFAULTS, ...stored });
  },
}));
