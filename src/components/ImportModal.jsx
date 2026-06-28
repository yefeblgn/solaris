import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useT } from '../i18n';

const ITEM_LABELS = {
  options:      { label: 'options.txt', descKey: 'settings.launcherImport.descOptions' },
  config:       { label: 'config/', descKey: 'settings.launcherImport.descConfig' },
  mods:         { label: 'mods/', descKey: 'settings.launcherImport.descMods' },
  resourcepacks:{ label: 'resourcepacks/', descKey: 'settings.launcherImport.descResourcepacks' },
  shaderpacks:  { label: 'shaderpacks/', descKey: 'settings.launcherImport.descShaderpacks' },
};

function Toggle({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`w-9 h-5 rounded-full relative transition-colors duration-200 cursor-pointer ${
        checked ? 'bg-ink border-stroke-strong' : 'bg-white/10 border border-stroke-strong'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <span className={`w-3 h-3 rounded-full absolute top-[3px] transition-all duration-200 ${
        checked ? 'bg-canvas left-[19px]' : 'bg-ink-mid left-[3px]'
      }`} />
    </button>
  );
}

export default function ImportModal({ onClose }) {
  const t = useT();
  const [launchers, setLaunchers] = useState([]);
  const [selected, setSelected] = useState(null);   
  const [items, setItems] = useState({});            
  const [status, setStatus] = useState('idle');      
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setStatus('detecting');
    window.electronAPI.launcherImport.detect()
      .then(data => { setLaunchers(data); setStatus('idle'); })
      .catch(e => { setError(e.message); setStatus('error'); });
  }, []);

  const selectLauncher = (l) => {
    setSelected(l.id);
    setResults(null);
    const defaults = {};
    for (const k of Object.keys(ITEM_LABELS)) {
      defaults[k] = !!l.available[k];
    }
    setItems(defaults);
  };

  const handleImport = async () => {
    if (!selected) return;
    setStatus('running');
    setResults(null);
    try {
      const res = await window.electronAPI.launcherImport.run(selected, items);
      setResults(res);
      setStatus('done');
    } catch (e) {
      setError(e.message);
      setStatus('error');
    }
  };

  const currentLauncher = launchers.find(l => l.id === selected);
  const anySelected = currentLauncher && Object.values(items).some(Boolean);

  return (
    <div className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-6" onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div
        className="pointer-events-auto w-[min(540px,94vw)] max-h-[85vh] bg-elevated border border-stroke-strong rounded-2xl flex flex-col overflow-hidden shadow-2xl p-6"
        initial={{ opacity: 0, scale: 0.94, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 20 }}
        transition={{ duration: 0.25, ease: [0.34, 1.1, 0.64, 1] }}
      >
        {}
        <div className="flex justify-between items-start mb-4 pb-3 border-b border-stroke flex-shrink-0">
          <div>
            <h2 className="text-[16px] font-bold text-ink">{t('settings.launcherImport.title')}</h2>
            <p className="text-[12px] text-ink-dim mt-0.5">{t('settings.launcherImport.subtitle')}</p>
          </div>
          <button className="text-[22px] leading-none bg-transparent border-none text-ink-dim hover:text-ink cursor-pointer" onClick={onClose}>×</button>
        </div>

        {status === 'detecting' && (
          <div className="flex flex-col items-center justify-center py-10 gap-3 text-ink-mid text-[13px]">
            <span className="w-6 h-6 border-2 border-current border-t-transparent rounded-full animate-spin text-ink-mid" />
            <span>{t('settings.launcherImport.detecting')}</span>
          </div>
        )}

        {(status === 'idle' || status === 'running' || status === 'done') && (
          <>
            {}
            <div className="grid grid-cols-2 gap-2 mb-4">
              {launchers.map(l => (
                <button
                  key={l.id}
                  className={`flex flex-col items-start gap-1 p-3 bg-canvas/30 border rounded-lg cursor-pointer transition-colors text-left hover:border-stroke-strong hover:bg-hover ${
                    selected === l.id ? 'border-stroke-focus bg-frost-soft/5' : 'border-stroke'
                  } ${!l.found ? 'opacity-40 cursor-not-allowed' : ''}`}
                  onClick={() => l.found && selectLauncher(l)}
                  disabled={!l.found}
                  aria-label={l.found ? l.dir : t('settings.launcherImport.notFoundShort')}
                >
                  <span className="text-[13px] font-semibold text-ink">{l.name}</span>
                  <span className={`text-[11px] font-medium ${l.found ? 'text-online' : 'text-ink-dim'}`}>
                    {l.found ? t('settings.launcherImport.found') : t('settings.launcherImport.notFound')}
                  </span>
                </button>
              ))}
            </div>

            {}
            {selected && currentLauncher && (
              <div className="flex flex-col gap-1 mb-4">
                <p className="text-[10px] font-bold tracking-[0.08em] uppercase text-ink-dim mb-1">{t('settings.launcherImport.itemsToImport')}</p>
                {Object.entries(ITEM_LABELS).map(([key, { label, descKey }]) => {
                  const available = !!currentLauncher.available[key];
                  return (
                    <div key={key} className={`flex items-center justify-between gap-3 p-3 bg-canvas/30 border border-stroke rounded-lg ${!available ? 'opacity-45' : ''}`}>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[13px] font-medium text-ink">{label}</span>
                        <span className="text-[11.5px] text-ink-dim">{available ? t(descKey) : t('settings.launcherImport.notInLauncher')}</span>
                      </div>
                      <Toggle
                        checked={items[key] && available}
                        onChange={v => setItems(p => ({ ...p, [key]: v }))}
                        disabled={!available || status === 'running'}
                      />
                    </div>
                  );
                })}

                {items.mods && (
                  <p className="text-[11px] text-danger/80 italic mt-1">
                    {t('settings.launcherImport.modsWarn')}
                  </p>
                )}
              </div>
            )}

            {}
            <AnimatePresence>
              {status === 'done' && results && (
                <motion.div
                  className="p-3 px-3.5 bg-canvas/40 border border-stroke rounded-lg mb-4 flex flex-col gap-1.5"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <p className="text-[12.5px] font-bold text-online mb-1">{t('settings.launcherImport.done')}</p>
                  {Object.entries(results).map(([key, r]) => (
                    <div key={key} className="flex items-center justify-between text-[12px]">
                      <span>{ITEM_LABELS[key]?.label || key}</span>
                      <span className={r.ok ? 'text-online font-semibold' : 'text-danger font-semibold'}>
                        {r.ok
                          ? (r.copied !== undefined ? t('settings.launcherImport.filesCopied', { n: r.copied }) : t('settings.launcherImport.copied'))
                          : t('settings.launcherImport.errorPrefix', { error: r.error })}
                      </span>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {}
            <div className="flex justify-end gap-2 mt-auto pt-3 border-t border-stroke">
              <button className="h-8.5 px-4 rounded-md text-[13px] font-semibold cursor-pointer transition-colors bg-hover border border-stroke text-ink-mid hover:bg-press hover:text-ink" onClick={onClose}>
                {t('settings.launcherImport.close')}
              </button>
              {status !== 'done' && (
                <button
                  className="h-8.5 px-4 rounded-md text-[13px] cursor-pointer transition-colors bg-frost hover:bg-white text-canvas font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={!anySelected || status === 'running'}
                  onClick={handleImport}
                >
                  {status === 'running'
                    ? <><span className="inline-block w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin mr-1.5" /> {t('settings.launcherImport.importing')}</>
                    : t('settings.launcherImport.doImport')
                  }
                </button>
              )}
            </div>
          </>
        )}

        {status === 'error' && (
          <div className="bg-danger/10 border border-danger/25 rounded-lg p-6 flex flex-col gap-4 text-center text-red-300 text-[13px] font-medium">
            <span>⚠ {error}</span>
            <button className="h-8.5 px-4 rounded-md text-[13px] font-semibold cursor-pointer transition-colors bg-hover border border-stroke text-ink-mid hover:bg-press hover:text-ink w-full" onClick={onClose}>{t('settings.launcherImport.close')}</button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
