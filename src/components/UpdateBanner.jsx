import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { springSmooth } from '../lib/motion';
import { useT } from '../i18n';

function OverlayCard({ children }) {
  return (
    <div className="fixed inset-0 z-[900] flex items-center justify-center bg-black/70 backdrop-blur-md">
      <motion.div
        className="flex w-full max-w-xs flex-col items-center rounded-2xl border border-stroke bg-overlay p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.7)]"
        initial={{ scale: 0.88, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={springSmooth}
      >
        {children}
      </motion.div>
    </div>
  );
}

export default function UpdateBanner() {
  const t = useT();
  
  const [state, setState]     = useState('idle');
  const [info, setInfo]       = useState(null);
  const [percent, setPercent] = useState(0);
  const dismissed             = useRef(false);

  useEffect(() => {
    const api = window.electronAPI?.updater;
    if (!api) return;
    
    const offAvail    = api.onAvailable((d) => {
      if (dismissed.current && !d?.mandatory) return;
      setInfo(d);
      setState('downloading');
      setPercent(0);
    });
    const offProgress = api.onProgress((d) => { setPercent(d.percent); setState('downloading'); });
    const offDone     = api.onDownloaded(() => setState('downloaded'));
    const offErr      = api.onError((e) => { console.warn('[Updater]', e); if (!info?.mandatory) setState('idle'); });
    return () => { offAvail(); offProgress(); offDone(); offErr(); };
  }, [info?.mandatory]);

  const install = useCallback(() => {
    setState('installing');
    
    setTimeout(() => window.electronAPI?.updater?.install(), 600);
  }, []);
  const dismiss = useCallback(() => { dismissed.current = true; setState('idle'); }, []);
  const mandatory = info?.mandatory;

  if (state === 'installing') {
    return (
      <OverlayCard>
        <motion.div
          className="text-[28px] text-ink"
          animate={{ rotate: 360 }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
        >
          ↻
        </motion.div>
        <h2 className="mt-3 font-display text-[15px] font-bold text-ink">{t('app.banner.installing')}</h2>
        <p className="mt-1 text-[12px] text-ink-dim">{t('app.banner.installingWait')}</p>
      </OverlayCard>
    );
  }

  if (mandatory && state !== 'idle') {
    return (
      <OverlayCard>
        <div className="text-[28px] text-ink">{state === 'downloaded' ? '✓' : '↻'}</div>
        <h2 className="mt-3 font-display text-[15px] font-bold text-ink">{t('app.banner.mandatory')}</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-dim">
          {state === 'downloading'
            ? t('app.banner.mandatoryDownloading', { version: info?.version })
            : t('app.banner.mandatoryReady', { version: info?.version })}
        </p>
        {state === 'downloading' && (
          <>
            <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-white/8">
              <div className="h-full rounded-full bg-gradient-to-r from-silver to-frost transition-[width] duration-300" style={{ width: `${percent}%` }} />
            </div>
            <span className="mt-1.5 text-[11px] font-semibold tabular-nums text-ink-mid">%{Math.round(percent)}</span>
          </>
        )}
        {state === 'downloaded' && (
          <button
            onClick={install}
            className="mt-4 h-9 rounded-lg bg-frost px-5 text-[12.5px] font-bold text-canvas transition-colors hover:bg-white"
          >
            {t('app.banner.restartInstall')}
          </button>
        )}
      </OverlayCard>
    );
  }

  return (
    <AnimatePresence>
      {state !== 'idle' && (
        <motion.div
          className="absolute left-1/2 top-3 z-[850] flex w-[min(560px,90%)] -translate-x-1/2 items-center gap-3 rounded-xl border border-stroke bg-overlay/95 px-4 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.5)] backdrop-blur-md"
          initial={{ y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -60, opacity: 0 }}
          transition={springSmooth}
        >
          {state === 'downloading' && (
            <>
              <span className="animate-spin text-[14px] text-ink-mid">↻</span>
              <div className="flex-1 text-[12px] text-ink-mid">
                {t('app.banner.downloadingShort')} <strong className="text-ink">%{Math.round(percent)}</strong>
              </div>
              <div className="h-1 w-24 overflow-hidden rounded-full bg-white/8">
                <div className="h-full rounded-full bg-frost transition-[width] duration-300" style={{ width: `${percent}%` }} />
              </div>
              <button
                onClick={dismiss}
                className="text-[11.5px] font-medium text-ink-dim transition-colors hover:text-ink"
              >{t('app.banner.later')}</button>
            </>
          )}
          {state === 'downloaded' && (
            <>
              <span className="text-[14px] text-online">✓</span>
              <div className="flex-1 text-[12px] text-ink-mid">{t('app.banner.updateReady')}</div>
              <button
                onClick={install}
                className="h-7 rounded-lg bg-frost px-3 text-[11.5px] font-bold text-canvas transition-colors hover:bg-white"
              >{t('app.banner.restartInstall')}</button>
              <button
                onClick={dismiss}
                className="text-[11.5px] font-medium text-ink-dim transition-colors hover:text-ink"
              >{t('app.banner.later')}</button>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
