import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useServers } from '../../store/useServers';
import { useT } from '../../i18n';

const ENGINE_LIST = [
  { id: 'vanilla', label: 'Vanilla', subtitleKey: 'servers.wizard.engineSubtitle.vanilla', supported: true },
  { id: 'paper',   label: 'Paper',   subtitleKey: 'servers.wizard.engineSubtitle.paper', supported: true },
  { id: 'fabric',  label: 'Fabric',  subtitleKey: 'servers.wizard.engineSubtitle.fabric', supported: true },
  { id: 'quilt',   label: 'Quilt',   subtitleKey: 'servers.wizard.engineSubtitle.quilt', supported: true },
  { id: 'forge',   label: 'Forge',   subtitleKey: 'servers.wizard.engineSubtitle.forge', supported: false },
  { id: 'spigot',  label: 'Spigot',  subtitleKey: 'servers.wizard.engineSubtitle.spigot', supported: false },
  { id: 'bukkit',  label: 'Bukkit',  subtitleKey: 'servers.wizard.engineSubtitle.bukkit', supported: false },
];

const RAM_OPTIONS = [2, 3, 4, 6, 8, 10, 12, 16];

const VISIBILITY_OPTIONS = [
  { id: 'public',  icon: '🌍', labelKey: 'servers.wizard.vis.publicLabel',  descKey: 'servers.wizard.vis.publicDesc' },
  { id: 'friends', icon: '👥', labelKey: 'servers.wizard.vis.friendsLabel', descKey: 'servers.wizard.vis.friendsDesc' },
  { id: 'private', icon: '🔒', labelKey: 'servers.wizard.vis.privateLabel', descKey: 'servers.wizard.vis.privateDesc' },
];

function SwitchField({ id, checked, onChange, label, hint }) {
  return (
    <div className="flex items-center justify-between p-2.5 bg-white/3 border border-stroke rounded-lg">
      <label htmlFor={id} className="flex flex-col gap-0.5" style={{ cursor: 'pointer' }}>
        <span className="text-[13px] font-semibold text-ink">{label}</span>
        {hint && <span className="text-[11px] text-ink-dim">{hint}</span>}
      </label>
      <label className="relative inline-flex items-center w-[42px] h-6 flex-shrink-0 cursor-pointer">
        <input
          id={id}
          type="checkbox"
          className="hidden"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className={`absolute inset-0 rounded-full border transition-all duration-200 ${checked ? 'bg-frost-soft border-stroke-strong' : 'bg-white/10 border-stroke'}`}>
          <span className={`absolute left-0.5 top-0.5 w-4.5 h-4.5 rounded-full transition-all duration-200 ${checked ? 'translate-x-[18px] bg-ink' : 'bg-ink-dim'}`} />
        </span>
      </label>
    </div>
  );
}

function Step({ active, children }) {
  if (!active) return null;
  return (
    <motion.div
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -16 }}
      transition={{ duration: 0.18 }}
    >
      {children}
    </motion.div>
  );
}

export default function ServerWizard({ onClose, onCreated }) {
  const t = useT();
  const create = useServers((s) => s.create);
  const createProgress = useServers((s) => s.createProgress);

  const [step, setStep] = useState(0);
  const [engine, setEngine] = useState('paper');
  const [name, setName] = useState('');
  const [mcVersion, setMcVersion] = useState('1.21.1');
  const [ramGb, setRamGb] = useState(4);
  const [visibility, setVisibility] = useState('public');   
  const [password, setPassword] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(20);
  const [autoStart, setAutoStart] = useState(false);
  const [onlineMode, setOnlineMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  const selectedEngine = useMemo(
    () => ENGINE_LIST.find((e) => e.id === engine),
    [engine]
  );

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !submitting) onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, submitting]);

  const canNext = step === 0
    ? selectedEngine?.supported
    : step === 1
      ? name.trim().length >= 3 && name.trim().length <= 32
      : true;

  const handleCreate = async () => {
    if (submitting) return;
    setSubmitting(true);
    setErr('');
    try {
      const res = await create({
        name: name.trim(), engine, mcVersion,
        ramGb, visibility,
        publicFacing: visibility === 'public',
        password: visibility !== 'public' ? password : '',
        maxPlayers, autoStart, onlineMode,
      });
      if (res?.error) throw new Error(res.error);
      onCreated?.(res);
    } catch (e) {
      setErr(e?.message || t('servers.wizard.createFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const visOpt = VISIBILITY_OPTIONS.find(v => v.id === visibility);
  const visLabel = visOpt ? t(visOpt.labelKey) : visibility;

  return (
    <motion.div
      className="fixed inset-0 z-[400] bg-black/60 backdrop-blur-[6px] flex items-center justify-center p-8"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={() => !submitting && onClose?.()}
    >
      <motion.div
        className="w-[680px] max-w-[96vw] max-h-[86vh] bg-elevated border border-stroke-strong rounded-2xl flex flex-col overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.7)]"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.96, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 20 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
      >
        <div className="flex items-center justify-between px-5.5 py-5 pb-3.5 border-b border-stroke gap-4 bg-surface">
          <div>
            <span className="block text-[10.5px] font-extrabold uppercase tracking-widest text-silver mb-1">{t('servers.wizard.header')}</span>
            <h2 className="text-[17px] font-extrabold text-ink m-0">{t('servers.wizard.steps')[step]}</h2>
          </div>
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className={`w-2 h-2 rounded-full transition-all duration-200 ${step >= i ? 'bg-frost scale-110' : 'bg-white/10'}`} />
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5.5 bg-canvas">
          <AnimatePresence mode="wait">
            <Step key="engine" active={step === 0}>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-2.5">
                {ENGINE_LIST.map((e) => (
                  <button
                    key={e.id}
                    className={`flex flex-col items-start gap-1 p-3.5 bg-white/3 border rounded-xl text-ink-mid cursor-pointer transition-all text-left relative hover:border-stroke-strong hover:bg-white/5 disabled:opacity-55 disabled:cursor-not-allowed ${engine === e.id ? 'border-stroke-strong bg-frost-soft text-ink' : 'border-stroke'}`}
                    onClick={() => e.supported && setEngine(e.id)}
                    disabled={!e.supported}
                  >
                    <span className="text-[14px] font-bold text-ink">{e.label}</span>
                    <span className="text-[11.5px] text-ink-dim">{t(e.subtitleKey)}</span>
                    {!e.supported && <span className="absolute top-2 right-2 text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-idle/12 text-idle">{t('servers.wizard.soon')}</span>}
                  </button>
                ))}
              </div>
            </Step>

            <Step key="details" active={step === 1}>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5 col-span-2">
                  <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.wizard.serverName')}</span>
                  <input
                    className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus"
                    value={name}
                    placeholder={t('servers.wizard.namePlaceholder')}
                    maxLength={32}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <span className="text-[11px] text-ink-dim">{t('servers.wizard.nameHint')}</span>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.wizard.mcVersion')}</span>
                  <input
                    className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus"
                    value={mcVersion}
                    onChange={(e) => setMcVersion(e.target.value.trim())}
                    placeholder="1.21.1"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.wizard.ram', { ram: ramGb })}</span>
                  <select className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus" value={ramGb} onChange={(e) => setRamGb(parseInt(e.target.value, 10))}>
                    {RAM_OPTIONS.map((r) => <option key={r} value={r} className="bg-elevated text-ink">{t('servers.wizard.ramOption', { r })}</option>)}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.wizard.maxPlayers')}</span>
                  <input
                    className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus"
                    type="number"
                    min={1}
                    max={500}
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Math.max(1, Math.min(500, parseInt(e.target.value, 10) || 20)))}
                  />
                </label>

                <div className="flex flex-col gap-1.5 col-span-2">
                  <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.wizard.visibility')}</span>
                  <div className="flex gap-1.5 flex-wrap">
                    {VISIBILITY_OPTIONS.map(v => (
                      <button
                        key={v.id}
                        className={`flex-1 min-w-[120px] flex flex-col items-center justify-center gap-1 p-2.5 bg-white/3 border rounded-xl text-ink-mid cursor-pointer text-[12px] font-semibold transition-all text-center hover:bg-hover ${visibility === v.id ? 'border-stroke-strong bg-frost-soft text-ink' : 'border-stroke'}`}
                        onClick={() => setVisibility(v.id)}
                      >
                        <span className="text-[17px]">{v.icon}</span>
                        <span className="text-[12px] font-bold">{t(v.labelKey)}</span>
                        <span className="text-[10.5px] text-ink-dim font-normal">{t(v.descKey)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {visibility !== 'public' && (
                  <label className="flex flex-col gap-1.5 col-span-2">
                    <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.wizard.password')}</span>
                    <input
                      className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('servers.wizard.passwordPlaceholder')}
                      maxLength={64}
                    />
                    <span className="text-[11px] text-ink-dim">{t('servers.wizard.passwordHint')}</span>
                  </label>
                )}

                <div className="flex flex-col gap-1.5 col-span-2">
                  <SwitchField
                    id="wiz-autostart"
                    checked={autoStart}
                    onChange={setAutoStart}
                    label={t('servers.wizard.autoStart')}
                    hint={t('servers.wizard.autoStartHint')}
                  />
                </div>

                <div className="flex flex-col gap-1.5 col-span-2">
                  <SwitchField
                    id="wiz-onlinemode"
                    checked={onlineMode}
                    onChange={setOnlineMode}
                    label="Online Mode"
                    hint={t('servers.wizard.onlineModeHint')}
                  />
                </div>
              </div>
            </Step>

            <Step key="review" active={step === 2}>
              <div className="flex flex-col gap-2 bg-white/3 border border-stroke rounded-lg p-3.5">
                <div className="flex justify-between items-center text-[13px] text-ink-mid"><span>{t('servers.wizard.review.engine')}</span><strong className="text-ink font-bold">{selectedEngine?.label}</strong></div>
                <div className="flex justify-between items-center text-[13px] text-ink-mid"><span>{t('servers.wizard.review.version')}</span><strong className="text-ink font-bold">{mcVersion}</strong></div>
                <div className="flex justify-between items-center text-[13px] text-ink-mid"><span>{t('servers.wizard.review.name')}</span><strong className="text-ink font-bold">{name.trim() || '—'}</strong></div>
                <div className="flex justify-between items-center text-[13px] text-ink-mid"><span>{t('servers.wizard.review.ram')}</span><strong className="text-ink font-bold">{ramGb} GB</strong></div>
                <div className="flex justify-between items-center text-[13px] text-ink-mid"><span>{t('servers.wizard.review.maxPlayers')}</span><strong className="text-ink font-bold">{maxPlayers}</strong></div>
                <div className="flex justify-between items-center text-[13px] text-ink-mid"><span>{t('servers.wizard.review.visibility')}</span><strong className="text-ink font-bold">{visLabel}</strong></div>
                {visibility !== 'public' && password && (
                  <div className="flex justify-between items-center text-[13px] text-ink-mid"><span>{t('servers.wizard.review.password')}</span><strong className="text-ink font-bold">••••••</strong></div>
                )}
                <div className="flex justify-between items-center text-[13px] text-ink-mid"><span>{t('servers.wizard.review.onlineMode')}</span><strong className="text-ink font-bold">{onlineMode ? t('servers.wizard.on') : t('servers.wizard.off')}</strong></div>
                <div className="flex justify-between items-center text-[13px] text-ink-mid"><span>{t('servers.wizard.review.autoStart')}</span><strong className="text-ink font-bold">{autoStart ? t('servers.wizard.yes') : t('servers.wizard.no')}</strong></div>
              </div>

              {createProgress && (
                <div className="mt-3.5 flex flex-col gap-1.5">
                  <div className="text-[12px] text-ink-dim">{createProgress.message}</div>
                  <div className="h-1 rounded-full bg-white/5 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-silver via-ink to-white transition-all duration-300" style={{ width: `${Math.max(0, Math.min(100, createProgress.percent || 0))}%` }} />
                  </div>
                </div>
              )}

              {err && <div className="mt-3 p-2.5 bg-danger/10 border border-danger/30 rounded-lg text-danger text-[12.5px]">{err}</div>}

              <p className="mt-4.5 text-[11.5px] text-ink-dim">
                {t('servers.wizard.eulaPre')}
                <a
                  className="text-silver underline cursor-pointer hover:text-ink"
                  href="https://aka.ms/MinecraftEULA"
                  onClick={(e) => { e.preventDefault(); window.electronAPI?.shell?.openExternal?.('https://aka.ms/MinecraftEULA'); }}
                >Minecraft EULA</a>{t('servers.wizard.eulaPost')}
              </p>
            </Step>
          </AnimatePresence>
        </div>

        <div className="flex items-center gap-2 p-[14px_22px] border-t border-stroke flex-shrink-0 bg-surface">
          <button className="h-8.5 px-4 rounded-lg border border-stroke bg-transparent text-ink-mid text-[13px] font-semibold cursor-pointer transition-colors hover:bg-hover hover:text-ink disabled:opacity-50 disabled:cursor-not-allowed" onClick={onClose} disabled={submitting}>{t('servers.wizard.cancel')}</button>
          <div style={{ flex: 1 }} />
          {step > 0 && (
            <button className="h-8.5 px-4 rounded-lg border border-stroke-strong bg-white/3 text-ink text-[13px] font-semibold cursor-pointer transition-colors hover:bg-hover disabled:opacity-50 disabled:cursor-not-allowed" onClick={() => setStep(step - 1)} disabled={submitting}>{t('servers.wizard.back')}</button>
          )}
          {step < 2 && (
            <button className="h-8.5 px-4 rounded-lg border border-transparent bg-frost text-canvas text-[13px] font-bold cursor-pointer transition-colors hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed" onClick={() => canNext && setStep(step + 1)} disabled={!canNext}>
              {t('servers.wizard.next')}
            </button>
          )}
          {step === 2 && (
            <button className="h-8.5 px-4 rounded-lg border border-transparent bg-frost text-canvas text-[13px] font-bold cursor-pointer transition-colors hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed" onClick={handleCreate} disabled={submitting || !canNext}>
              {submitting ? t('servers.wizard.creating') : t('servers.wizard.createServer')}
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
