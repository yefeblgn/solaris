import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useT, t as i18nT } from '../i18n';

const CODE_TO_MC = (() => {
  const m = {};
  for (let i = 0; i < 26; i++) {
    const c = String.fromCharCode(65 + i);
    m[`Key${c}`] = `key.keyboard.${c.toLowerCase()}`;
  }
  for (let i = 0; i <= 9; i++) m[`Digit${i}`] = `key.keyboard.${i}`;
  for (let i = 1; i <= 12; i++) m[`F${i}`] = `key.keyboard.f${i}`;
  for (let i = 0; i <= 9; i++) m[`Numpad${i}`] = `key.keyboard.keypad.${i}`;
  return Object.assign(m, {
    Space: 'key.keyboard.space', Enter: 'key.keyboard.enter',
    Tab: 'key.keyboard.tab', Backspace: 'key.keyboard.backspace',
    Delete: 'key.keyboard.delete', ArrowUp: 'key.keyboard.up',
    ArrowDown: 'key.keyboard.down', ArrowLeft: 'key.keyboard.left',
    ArrowRight: 'key.keyboard.right', PageUp: 'key.keyboard.page.up',
    PageDown: 'key.keyboard.page.down', End: 'key.keyboard.end',
    Home: 'key.keyboard.home', Insert: 'key.keyboard.insert',
    Pause: 'key.keyboard.pause', CapsLock: 'key.keyboard.caps.lock',
    ShiftLeft: 'key.keyboard.left.shift', ShiftRight: 'key.keyboard.right.shift',
    ControlLeft: 'key.keyboard.left.control', ControlRight: 'key.keyboard.right.control',
    AltLeft: 'key.keyboard.left.alt', AltRight: 'key.keyboard.right.alt',
    Semicolon: 'key.keyboard.semicolon', Quote: 'key.keyboard.apostrophe',
    Backquote: 'key.keyboard.grave.accent', Comma: 'key.keyboard.comma',
    Period: 'key.keyboard.period', Backslash: 'key.keyboard.backslash',
    Minus: 'key.keyboard.minus', Equal: 'key.keyboard.equal',
    Slash: 'key.keyboard.slash', BracketLeft: 'key.keyboard.left.bracket',
    BracketRight: 'key.keyboard.right.bracket',
    NumpadAdd: 'key.keyboard.keypad.add', NumpadEnter: 'key.keyboard.keypad.enter',
    NumpadDecimal: 'key.keyboard.keypad.decimal', NumpadSubtract: 'key.keyboard.keypad.subtract',
    NumpadMultiply: 'key.keyboard.keypad.multiply', NumpadDivide: 'key.keyboard.keypad.divide',
  });
})();

const SECTIONS = [
  { id: 'video',     labelKey: 'gamesettings.sections.video',    icon: 'tv' },
  { id: 'graphics',  labelKey: 'gamesettings.sections.graphics', icon: 'eye' },
  { id: 'controls',  labelKey: 'gamesettings.sections.controls', icon: 'kbd' },
  { id: 'sound',     labelKey: 'gamesettings.sections.sound',    icon: 'wave' },
  { id: 'access',    labelKey: 'gamesettings.sections.access',   icon: 'a11y' },
  { id: 'chat',      labelKey: 'gamesettings.sections.chat',     icon: 'chat' },
];

function Icon({ name, size = 16 }) {
  const stroke = { strokeWidth: 2, fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (name) {
    case 'tv': return <svg width={size} height={size} viewBox="0 0 24 24" {...stroke}><rect x="2" y="4" width="20" height="14" rx="2"/><line x1="8" y1="22" x2="16" y2="22"/><line x1="12" y1="18" x2="12" y2="22"/></svg>;
    case 'eye': return <svg width={size} height={size} viewBox="0 0 24 24" {...stroke}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>;
    case 'kbd': return <svg width={size} height={size} viewBox="0 0 24 24" {...stroke}><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M10 14h4"/></svg>;
    case 'wave': return <svg width={size} height={size} viewBox="0 0 24 24" {...stroke}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>;
    case 'a11y': return <svg width={size} height={size} viewBox="0 0 24 24" {...stroke}><circle cx="12" cy="5" r="2"/><path d="M5 9h14M9 9l-2 12M15 9l2 12M12 15v6"/></svg>;
    case 'chat': return <svg width={size} height={size} viewBox="0 0 24 24" {...stroke}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>;
    default: return null;
  }
}

const GUI_SCALE_OPTS = [
  { value: 0, labelKey: 'gamesettings.guiScale.auto' },
  { value: 1, labelKey: 'gamesettings.guiScale.small' },
  { value: 2, labelKey: 'gamesettings.guiScale.normal' },
  { value: 3, labelKey: 'gamesettings.guiScale.large' },
  { value: 4, labelKey: 'gamesettings.guiScale.xlarge' },
];

const GRAPHICS_OPTS = [
  { value: 0, labelKey: 'gamesettings.graphicsMode.fast' },
  { value: 1, labelKey: 'gamesettings.graphicsMode.fancy' },
  { value: 2, labelKey: 'gamesettings.graphicsMode.fabulous' },
];

const PARTICLES_OPTS = [
  { value: 0, labelKey: 'gamesettings.particles.all' },
  { value: 1, labelKey: 'gamesettings.particles.decreased' },
  { value: 2, labelKey: 'gamesettings.particles.minimal' },
];

const NARRATOR_OPTS = [
  { value: 0, labelKey: 'gamesettings.narratorOpt.off' },
  { value: 1, labelKey: 'gamesettings.narratorOpt.all' },
  { value: 2, labelKey: 'gamesettings.narratorOpt.chat' },
  { value: 3, labelKey: 'gamesettings.narratorOpt.system' },
];

const ATTACK_INDICATOR_OPTS = [
  { value: 0, labelKey: 'gamesettings.attackIndicatorOpt.off' },
  { value: 1, labelKey: 'gamesettings.attackIndicatorOpt.crosshair' },
  { value: 2, labelKey: 'gamesettings.attackIndicatorOpt.hotbar' },
];

const CHAT_VISIBILITY_OPTS = [
  { value: 0, labelKey: 'gamesettings.chatVisibilityOpt.all' },
  { value: 1, labelKey: 'gamesettings.chatVisibilityOpt.commandsOnly' },
  { value: 2, labelKey: 'gamesettings.chatVisibilityOpt.hidden' },
];

const MAINHAND_OPTS = [
  { value: 'left', labelKey: 'gamesettings.mainHandOpt.left' },
  { value: 'right', labelKey: 'gamesettings.mainHandOpt.right' },
];

function Slider({ label, value, min, max, step, onChange, suffix = '', display }) {
  const v = value ?? min;
  return (
    <div className="flex flex-col gap-2 p-3 px-3.5 bg-canvas/30 border border-stroke rounded-lg mb-1.5">
      <div className="flex items-center justify-between text-[12.5px] font-semibold text-ink">
        <span>{label}</span>
        <span className="text-[11.5px] font-bold text-ink-mid px-2 py-0.5 bg-frost-soft/50 rounded-md tabular-nums">{display ? display(v) : `${v}${suffix}`}</span>
      </div>
      <input
        type="range"
        className="w-full h-1 bg-white/10 rounded-full appearance-none outline-none cursor-pointer [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:bg-ink [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-canvas [&::-webkit-slider-thumb]:shadow-[0_0_0_3px_rgba(255,255,255,0.15)] [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:active:cursor-grabbing [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:active:scale-115"
        min={min} max={max} step={step}
        value={v}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
}

function Toggle({ label, value, onChange, hint }) {
  return (
    <div className="flex flex-row items-center justify-between gap-3 p-3 px-3.5 bg-canvas/30 border border-stroke rounded-lg mb-1.5">
      <div className="flex flex-col gap-0.5 text-[12.5px] font-semibold">
        <span>{label}</span>
        {hint && <span className="text-[11px] font-normal text-ink-dim">{hint}</span>}
      </div>
      <button
        className={`relative w-9.5 h-5.5 rounded-full border border-stroke bg-white/5 cursor-pointer transition-colors duration-150 p-0 shrink-0 ${value ? 'bg-ink border-stroke-strong' : ''}`}
        onClick={() => onChange(!value)}
        type="button"
      >
        <span className={`absolute top-1/2 -translate-y-1/2 left-[2px] w-4 h-4 rounded-full bg-ink-mid transition-all duration-200 shadow-[0_1px_4px_rgba(0,0,0,0.4)] ${value ? 'left-[calc(100%-18px)] bg-canvas' : ''}`}/>
      </button>
    </div>
  );
}

function Select({ label, value, options, onChange }) {
  const t = useT();
  return (
    <div className="flex flex-row items-center justify-between gap-3 p-3 px-3.5 bg-canvas/30 border border-stroke rounded-lg mb-1.5">
      <span className="text-[12.5px] font-semibold text-ink flex-1">{label}</span>
      <select className="py-1.5 px-3 pr-8 bg-elevated border border-stroke rounded-lg text-[12.5px] text-ink outline-none appearance-none cursor-pointer min-w-[140px] bg-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22rgba(250,250,250,0.5)%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%3E%3C%2Fpolyline%3E%3C%2Fsvg%3E')] bg-no-repeat bg-[right_10px_center] bg-[length:12px] focus:border-stroke-focus" value={value} onChange={(e) => {
        const v = e.target.value;
        onChange(isNaN(v) || v === '' ? v : (typeof options[0]?.value === 'number' ? Number(v) : v));
      }}>
        {options.map((o) => <option key={String(o.value)} value={o.value} className="bg-elevated text-ink">{o.labelKey ? t(o.labelKey) : o.label}</option>)}
      </select>
    </div>
  );
}

const KEY_FRIENDLY = {
  'key.keyboard.space': 'SPACE',
  'key.keyboard.left.shift': 'L SHIFT',
  'key.keyboard.right.shift': 'R SHIFT',
  'key.keyboard.left.control': 'L CTRL',
  'key.keyboard.right.control': 'R CTRL',
  'key.keyboard.left.alt': 'L ALT',
  'key.keyboard.right.alt': 'R ALT',
  'key.keyboard.tab': 'TAB',
  'key.keyboard.escape': 'ESC',
  'key.keyboard.enter': 'ENTER',
  'key.keyboard.backspace': 'BKSP',
  'key.keyboard.delete': 'DEL',
  'key.keyboard.slash': '/',
  'key.keyboard.grave.accent': '`',
  'key.keyboard.right.bracket': ']',
  'key.keyboard.left.bracket': '[',
  'key.keyboard.up': '↑',
  'key.keyboard.down': '↓',
  'key.keyboard.left': '←',
  'key.keyboard.right': '→',
  'key.keyboard.page.up': 'PG UP',
  'key.keyboard.page.down': 'PG DN',
  'key.keyboard.end': 'END',
  'key.keyboard.pause': 'PAUSE',
  'key.keyboard.keypad.add': 'NUM +',
  'key.keyboard.keypad.enter': 'NUM ⏎',
  'key.mouse.left': 'L CLICK',
  'key.mouse.right': 'R CLICK',
  'key.mouse.middle': 'M CLICK',
  'key.mouse.4': 'M4',
  'key.mouse.5': 'M5',
};

function friendlyKey(raw) {
  if (!raw || raw === 'key.keyboard.unknown') return i18nT('gamesettings.noKey');
  if (KEY_FRIENDLY[raw]) return KEY_FRIENDLY[raw];
  if (raw.startsWith('key.keyboard.f') && raw.length <= 16) return raw.replace('key.keyboard.', '').toUpperCase();
  if (raw.startsWith('key.keyboard.keypad.')) return 'NUM ' + raw.split('.').pop().toUpperCase();
  if (raw.startsWith('key.keyboard.')) return raw.replace('key.keyboard.', '').toUpperCase();
  if (raw.startsWith('key.mouse.')) return 'M ' + raw.split('.').pop();
  return raw;
}

const VANILLA_KEYS = [
  ['key_key.attack', 'gamesettings.keys.attack'],
  ['key_key.use', 'gamesettings.keys.use'],
  ['key_key.forward', 'gamesettings.keys.forward'],
  ['key_key.left', 'gamesettings.keys.left'],
  ['key_key.back', 'gamesettings.keys.back'],
  ['key_key.right', 'gamesettings.keys.right'],
  ['key_key.jump', 'gamesettings.keys.jump'],
  ['key_key.sneak', 'gamesettings.keys.sneak'],
  ['key_key.sprint', 'gamesettings.keys.sprint'],
  ['key_key.drop', 'gamesettings.keys.drop'],
  ['key_key.inventory', 'gamesettings.keys.inventory'],
  ['key_key.chat', 'gamesettings.keys.chat'],
  ['key_key.playerlist', 'gamesettings.keys.playerlist'],
  ['key_key.pickItem', 'gamesettings.keys.pickItem'],
  ['key_key.command', 'gamesettings.keys.command'],
  ['key_key.socialInteractions', 'gamesettings.keys.social'],
  ['key_key.screenshot', 'gamesettings.keys.screenshot'],
  ['key_key.togglePerspective', 'gamesettings.keys.perspective'],
  ['key_key.smoothCamera', 'gamesettings.keys.smoothCamera'],
  ['key_key.fullscreen', 'gamesettings.keys.fullscreen'],
  ['key_key.swapOffhand', 'gamesettings.keys.swapOffhand'],
  ['key_key.advancements', 'gamesettings.keys.advancements'],
  ['key_key.saveToolbarActivator', 'gamesettings.keys.saveToolbar'],
  ['key_key.loadToolbarActivator', 'gamesettings.keys.loadToolbar'],
];

export default function GameSettingsPanel({ onClose, embedded = false }) {
  const t = useT();
  const [section, setSection] = useState('video');
  const [data, setData] = useState(null);
  const [exists, setExists] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedToast, setSavedToast] = useState(false);
  const [capturingKey, setCapturingKey] = useState(null);

  useEffect(() => {
    if (!capturingKey) return;
    const handler = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') { setCapturingKey(null); return; }
      const mcKey = CODE_TO_MC[e.code];
      if (mcKey !== undefined) {
        set(capturingKey, mcKey);
        setCapturingKey(null);
      }
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [capturingKey]);

  const load = useCallback(async () => {
    try {
      const res = await window.electronAPI.gameOptions.read();
      setExists(!!res?.exists);
      setData(res?.options || {});
    } catch (err) { setError(err.message); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const set = (key, value) => {
    setData((d) => ({ ...d, [key]: value }));
    setDirty(true);
  };

  const save = async () => {
    if (!dirty || !data) return;
    setSaving(true);
    setError('');
    try {
      const res = await window.electronAPI.gameOptions.write(data);
      if (res?.success) {
        setDirty(false);
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 1800);
      } else {
        setError(res?.error || t('gamesettings.saveFailed'));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const filteredKeybinds = useMemo(() => {
    if (!data) return [];
    const customKeyEntries = Object.entries(data).filter(([k]) => k.startsWith('key_') && !VANILLA_KEYS.some(([vk]) => vk === k));
    return { vanilla: VANILLA_KEYS, custom: customKeyEntries };
  }, [data]);

  if (!data) {
    return (
      <div className="flex-1 flex items-center justify-center text-ink-dim text-[13px]">
        <span>{t('gamesettings.loading')}</span>
      </div>
    );
  }

  if (!exists) {
    return (
      <div className={`flex-1 flex flex-col min-h-0 text-ink overflow-hidden font-sans ${embedded ? 'bg-transparent rounded-none' : 'bg-canvas border border-stroke rounded-2xl shadow-2xl'}`}>
        <div className={`flex items-center gap-3.5 px-[22px] py-3.5 border-b border-stroke flex-shrink-0 ${embedded ? 'px-1 py-2.5 pb-3' : ''}`}>
          {!embedded && (
            <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 border border-stroke rounded-lg text-ink-mid text-[12px] font-semibold cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={onClose}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M19 12H5M12 19l-7-7 7-7"/>
              </svg>
              {t('gamesettings.close')}
            </button>
          )}
          <h2 className={`font-bold tracking-wide flex-1 ${embedded ? 'text-[14px] text-ink-mid uppercase tracking-[0.02em]' : 'text-[17px] font-extrabold'}`}>{t('gamesettings.title')}</h2>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center gap-2.5 text-center p-10 text-ink-dim">
          <Icon name="tv" size={28}/>
          <h3 className="text-[16px] font-bold text-ink">{t('gamesettings.noOptionsTitle')}</h3>
          <p className="text-[12.5px] max-w-[400px] leading-relaxed">{t('gamesettings.noOptionsDesc')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex-1 flex flex-col min-h-0 text-ink overflow-hidden font-sans ${embedded ? 'bg-transparent rounded-none' : 'bg-canvas border border-stroke rounded-2xl shadow-2xl'}`}>
      <div className={`flex items-center gap-3.5 px-[22px] py-3.5 border-b border-stroke flex-shrink-0 ${embedded ? 'px-1 py-2.5 pb-3' : ''}`}>
        {!embedded && (
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 border border-stroke rounded-lg text-ink-mid text-[12px] font-semibold cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M19 12H5M12 19l-7-7 7-7"/>
            </svg>
            {t('gamesettings.close')}
          </button>
        )}
        <h2 className={`font-bold tracking-wide flex-1 ${embedded ? 'text-[14px] text-ink-mid uppercase tracking-[0.02em]' : 'text-[17px] font-extrabold'}`}>{t('gamesettings.title')}</h2>
        <div className="flex items-center gap-2.5">
          <AnimatePresence>
            {savedToast && (
              <motion.span className="text-[11.5px] text-online font-bold px-2.5 py-1 rounded-full bg-online/12 border border-online/30"
                initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {t('gamesettings.saved')}
              </motion.span>
            )}
          </AnimatePresence>
          <button className={`px-4 py-2 rounded-lg text-[12px] font-bold cursor-pointer transition-all uppercase tracking-wider ${dirty ? 'bg-frost hover:bg-white text-canvas shadow-[0_4px_14px_rgba(255,255,255,0.15)] active:translate-y-px' : 'bg-hover border border-stroke text-ink-dim cursor-not-allowed opacity-55'}`} onClick={save} disabled={!dirty || saving}>
            {saving ? t('gamesettings.saving') : (dirty ? t('gamesettings.saveChanges') : t('gamesettings.savedBtn'))}
          </button>
        </div>
      </div>

      {error && <div className="mx-[22px] mt-3 p-[10px_14px] bg-danger/10 border border-danger/30 rounded-lg text-red-300 text-[12.5px]">{error}</div>}

      <div className="flex flex-1 min-h-0">
        <aside className="w-[180px] shrink-0 p-4 px-2.5 flex flex-col gap-0.5 border-r border-stroke overflow-y-auto">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              className={`flex items-center gap-2 px-3 py-2 bg-transparent border-none rounded-lg text-[12.5px] font-semibold text-ink-dim cursor-pointer transition-colors text-left font-sans hover:bg-hover hover:text-ink ${section === s.id ? 'bg-frost-soft text-ink font-bold border border-stroke-strong shadow-sm' : ''}`}
              onClick={() => setSection(s.id)}
            >
              <Icon name={s.icon} size={15}/>
              <span>{t(s.labelKey)}</span>
            </button>
          ))}
        </aside>

        <div className="flex-1 overflow-y-auto p-4 px-[22px] pb-6 min-h-0">
          {section === 'video' && (
            <div className="flex flex-col gap-1 max-w-[720px]">
              <Slider label={t('gamesettings.video.maxFps')} value={data.maxFps ?? 120} min={10} max={260} step={10}
                onChange={(v) => set('maxFps', v)} display={(v) => v >= 260 ? t('gamesettings.video.unlimited') : `${v}`}/>
              <Slider label={t('gamesettings.video.renderDist')} value={data.renderDistance ?? 12} min={2} max={32} step={1}
                onChange={(v) => set('renderDistance', v)} suffix={t('gamesettings.video.chunkSuffix')}/>
              <Slider label={t('gamesettings.video.simDist')} value={data.simulationDistance ?? 12} min={5} max={32} step={1}
                onChange={(v) => set('simulationDistance', v)} suffix={t('gamesettings.video.chunkSuffix')}/>
              <Slider label={t('gamesettings.video.fov')} value={data.fov ?? 0} min={-1} max={1} step={0.05}
                onChange={(v) => set('fov', Number(v.toFixed(2)))}
                display={(v) => `${Math.round(70 + (v + 1) * 55)}°`}/>
              <Toggle label={t('gamesettings.video.vsync')} value={!!data.enableVsync} onChange={(v) => set('enableVsync', v)}/>
              <Toggle label={t('gamesettings.video.fullscreen')} value={!!data.fullscreen} onChange={(v) => set('fullscreen', v)}/>
              <Slider label={t('gamesettings.video.brightness')} value={data.gamma ?? 0.5} min={0} max={1} step={0.05}
                onChange={(v) => set('gamma', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.video.guiScale')} value={data.guiScale ?? 2} min={0} max={4} step={1}
                onChange={(v) => set('guiScale', v)} display={(v) => { const o = GUI_SCALE_OPTS.find((o) => o.value === v); return o ? t(o.labelKey) : v; }}/>
              <Slider label={t('gamesettings.video.mipmap')} value={data.mipmapLevels ?? 4} min={0} max={4} step={1}
                onChange={(v) => set('mipmapLevels', v)}/>
              <Slider label={t('gamesettings.video.biomeBlend')} value={data.biomeBlendRadius ?? 2} min={0} max={7} step={1}
                onChange={(v) => set('biomeBlendRadius', v)}/>
            </div>
          )}

          {section === 'graphics' && (
            <div className="flex flex-col gap-1 max-w-[720px]">
              <Select label={t('gamesettings.graphics.mode')} value={data.graphicsMode ?? 1} options={GRAPHICS_OPTS} onChange={(v) => set('graphicsMode', v)}/>
              <Select label={t('gamesettings.graphics.particles')} value={data.particles ?? 0} options={PARTICLES_OPTS} onChange={(v) => set('particles', v)}/>
              <Toggle label={t('gamesettings.graphics.clouds')} value={data.renderClouds === '"true"' || data.renderClouds === true || data.renderClouds === 'true'}
                onChange={(v) => set('renderClouds', v ? '"true"' : '"false"')}/>
              <Toggle label={t('gamesettings.graphics.ao')} value={!!data.ao} onChange={(v) => set('ao', v)}/>
              <Toggle label={t('gamesettings.graphics.entityShadows')} value={!!data.entityShadows} onChange={(v) => set('entityShadows', v)}/>
              <Slider label={t('gamesettings.graphics.entityDist')} value={data.entityDistanceScaling ?? 1} min={0.5} max={5} step={0.25}
                onChange={(v) => set('entityDistanceScaling', Number(v.toFixed(2)))} suffix="×"/>
              <Slider label={t('gamesettings.graphics.glintSpeed')} value={data.glintSpeed ?? 0.5} min={0} max={1} step={0.05}
                onChange={(v) => set('glintSpeed', Number(v.toFixed(2)))}/>
              <Slider label={t('gamesettings.graphics.glintStrength')} value={data.glintStrength ?? 0.75} min={0} max={1} step={0.05}
                onChange={(v) => set('glintStrength', Number(v.toFixed(2)))}/>
              <Toggle label={t('gamesettings.graphics.darkness')} value={!!data.darkMojangStudiosBackground} onChange={(v) => set('darkMojangStudiosBackground', v)}/>
              <Slider label={t('gamesettings.graphics.darknessScale')} value={data.darknessEffectScale ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('darknessEffectScale', Number(v.toFixed(2)))}/>
              <Slider label={t('gamesettings.graphics.menuBlur')} value={data.menuBackgroundBlurriness ?? 5} min={0} max={10} step={1}
                onChange={(v) => set('menuBackgroundBlurriness', v)}/>
              <Toggle label={t('gamesettings.graphics.highContrast')} value={!!data.highContrast} onChange={(v) => set('highContrast', v)}/>
            </div>
          )}

          {section === 'controls' && (
            <div className="flex flex-col gap-1 max-w-[720px]">
              <Slider label={t('gamesettings.controls.mouseSens')} value={data.mouseSensitivity ?? 0.5} min={0} max={1} step={0.01}
                onChange={(v) => set('mouseSensitivity', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 200)}%`}/>
              <Slider label={t('gamesettings.controls.wheelSens')} value={data.mouseWheelSensitivity ?? 1} min={0.1} max={10} step={0.1}
                onChange={(v) => set('mouseWheelSensitivity', Number(v.toFixed(1)))}/>
              <Toggle label={t('gamesettings.controls.invertY')} value={!!data.invertYMouse} onChange={(v) => set('invertYMouse', v)}/>
              <Toggle label={t('gamesettings.controls.rawInput')} value={!!data.rawMouseInput} onChange={(v) => set('rawMouseInput', v)}/>
              <Toggle label={t('gamesettings.controls.autoJump')} value={!!data.autoJump} onChange={(v) => set('autoJump', v)}/>
              <Toggle label={t('gamesettings.controls.toggleCrouch')} value={!!data.toggleCrouch} onChange={(v) => set('toggleCrouch', v)}/>
              <Toggle label={t('gamesettings.controls.toggleSprint')} value={!!data.toggleSprint} onChange={(v) => set('toggleSprint', v)}/>
              <Toggle label={t('gamesettings.controls.bobbing')} value={!!data.bobView} onChange={(v) => set('bobView', v)}/>
              <Select label={t('gamesettings.controls.attackIndicator')} value={data.attackIndicator ?? 1} options={ATTACK_INDICATOR_OPTS} onChange={(v) => set('attackIndicator', v)}/>
              <Select label={t('gamesettings.controls.mainHand')} value={typeof data.mainHand === 'string' ? data.mainHand.replace(/^"|"$/g, '') : 'right'} options={MAINHAND_OPTS} onChange={(v) => set('mainHand', v)}/>

              <div className="mt-4 pt-4 border-t border-stroke">
                <h3 className="text-[12px] font-extrabold tracking-wider uppercase text-ink-mid mb-2.5">{t('gamesettings.controls.vanillaKeys')}</h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-1.5">
                  {filteredKeybinds.vanilla.map(([k, labelKey]) => (
                    <div
                      key={k}
                      className={`group flex items-center justify-between p-2 px-3 bg-canvas/30 border border-stroke rounded-lg text-[12px] transition-colors cursor-pointer hover:bg-hover hover:border-stroke-strong ${capturingKey === k ? 'bg-frost-soft/10 border-stroke-focus' : ''}`}
                      onClick={() => setCapturingKey(capturingKey === k ? null : k)}
                      aria-label={capturingKey === k ? t('gamesettings.controls.captureCancel') : t('gamesettings.controls.captureClick')}
                    >
                      <span className="text-ink-mid">{t(labelKey)}</span>
                      <div className="flex items-center gap-1">
                        {capturingKey === k ? (
                          <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 bg-frost-soft/30 border border-stroke-focus text-ink animate-pulse">{t('gamesettings.controls.pressKey')}</span>
                        ) : (
                          <>
                            <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 bg-frost-soft border border-stroke-strong rounded-md text-ink tracking-wide">{friendlyKey(data[k])}</span>
                            <button
                              className="bg-transparent border-none cursor-pointer text-ink-dim hover:text-danger text-[14px] leading-none px-1.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                              onClick={(e) => { e.stopPropagation(); set(k, 'key.keyboard.unknown'); }}
                              aria-label={t('gamesettings.controls.removeKey')}
                            >×</button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'sound' && (
            <div className="flex flex-col gap-1 max-w-[720px]">
              <Slider label={t('gamesettings.sound.master')} value={data.soundCategory_master ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('soundCategory_master', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.sound.music')} value={data.soundCategory_music ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('soundCategory_music', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.sound.record')} value={data.soundCategory_record ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('soundCategory_record', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.sound.weather')} value={data.soundCategory_weather ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('soundCategory_weather', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.sound.blocks')} value={data.soundCategory_block ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('soundCategory_block', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.sound.hostile')} value={data.soundCategory_hostile ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('soundCategory_hostile', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.sound.neutral')} value={data.soundCategory_neutral ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('soundCategory_neutral', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.sound.players')} value={data.soundCategory_player ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('soundCategory_player', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.sound.ambient')} value={data.soundCategory_ambient ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('soundCategory_ambient', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.sound.voice')} value={data.soundCategory_voice ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('soundCategory_voice', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Toggle label={t('gamesettings.sound.directional')} value={!!data.directionalAudio} onChange={(v) => set('directionalAudio', v)}/>
            </div>
          )}

          {section === 'access' && (
            <div className="flex flex-col gap-1 max-w-[720px]">
              <Select label={t('gamesettings.access.narrator')} value={data.narrator ?? 0} options={NARRATOR_OPTS} onChange={(v) => set('narrator', v)}/>
              <Toggle label={t('gamesettings.access.narratorHotkey')} value={!!data.narratorHotkey} onChange={(v) => set('narratorHotkey', v)}/>
              <Toggle label={t('gamesettings.access.subtitles')} value={!!data.showSubtitles} onChange={(v) => set('showSubtitles', v)}/>
              <Toggle label={t('gamesettings.access.autoSuggestions')} value={!!data.autoSuggestions} onChange={(v) => set('autoSuggestions', v)}/>
              <Slider label={t('gamesettings.access.damageTilt')} value={data.damageTiltStrength ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('damageTiltStrength', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.access.screenEffect')} value={data.screenEffectScale ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('screenEffectScale', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.access.fovEffect')} value={data.fovEffectScale ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('fovEffectScale', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Toggle label={t('gamesettings.access.hideLightning')} value={!!data.hideLightningFlashes} onChange={(v) => set('hideLightningFlashes', v)}/>
              <Toggle label={t('gamesettings.access.hideSplash')} value={!!data.hideSplashTexts} onChange={(v) => set('hideSplashTexts', v)}/>
              <Toggle label={t('gamesettings.access.skipOnboard')} value={!!data.onboardAccessibility} onChange={(v) => set('onboardAccessibility', v)}/>
              <Toggle label={t('gamesettings.access.forceUnicode')} value={!!data.forceUnicodeFont} onChange={(v) => set('forceUnicodeFont', v)}/>
            </div>
          )}

          {section === 'chat' && (
            <div className="flex flex-col gap-1 max-w-[720px]">
              <Select label={t('gamesettings.chat.visibility')} value={data.chatVisibility ?? 0} options={CHAT_VISIBILITY_OPTS} onChange={(v) => set('chatVisibility', v)}/>
              <Slider label={t('gamesettings.chat.opacity')} value={data.chatOpacity ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('chatOpacity', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.chat.textBgOpacity')} value={data.textBackgroundOpacity ?? 0.5} min={0} max={1} step={0.05}
                onChange={(v) => set('textBackgroundOpacity', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.chat.heightFocused')} value={data.chatHeightFocused ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('chatHeightFocused', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.chat.heightUnfocused')} value={data.chatHeightUnfocused ?? 0.4375} min={0} max={1} step={0.05}
                onChange={(v) => set('chatHeightUnfocused', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.chat.width')} value={data.chatWidth ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('chatWidth', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.chat.scale')} value={data.chatScale ?? 1} min={0} max={1} step={0.05}
                onChange={(v) => set('chatScale', Number(v.toFixed(2)))} display={(v) => `${Math.round(v * 100)}%`}/>
              <Slider label={t('gamesettings.chat.lineSpacing')} value={data.chatLineSpacing ?? 0} min={0} max={1} step={0.05}
                onChange={(v) => set('chatLineSpacing', Number(v.toFixed(2)))}/>
              <Slider label={t('gamesettings.chat.delay')} value={data.chatDelay ?? 0} min={0} max={6} step={0.25}
                onChange={(v) => set('chatDelay', Number(v.toFixed(2)))} suffix={t('gamesettings.chat.secSuffix')}/>
              <Toggle label={t('gamesettings.chat.colors')} value={!!data.chatColors} onChange={(v) => set('chatColors', v)}/>
              <Toggle label={t('gamesettings.chat.links')} value={!!data.chatLinks} onChange={(v) => set('chatLinks', v)}/>
              <Toggle label={t('gamesettings.chat.linksPrompt')} value={!!data.chatLinksPrompt} onChange={(v) => set('chatLinksPrompt', v)}/>
              <Toggle label={t('gamesettings.chat.bgChatOnly')} value={!!data.backgroundForChatOnly} onChange={(v) => set('backgroundForChatOnly', v)}/>
              <Toggle label={t('gamesettings.chat.hideServer')} value={!!data.hideServerAddress} onChange={(v) => set('hideServerAddress', v)}/>
              <Toggle label={t('gamesettings.chat.secureOnly')} value={!!data.onlyShowSecureChat} onChange={(v) => set('onlyShowSecureChat', v)}/>
              <Slider label={t('gamesettings.chat.notifTime')} value={data.notificationDisplayTime ?? 1} min={0.25} max={5} step={0.25}
                onChange={(v) => set('notificationDisplayTime', Number(v.toFixed(2)))} suffix="×"/>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
