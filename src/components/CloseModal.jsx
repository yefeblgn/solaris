import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { springSmooth } from '../lib/motion';
import { useT } from '../i18n';

export default function CloseModal() {
  const t = useT();
  const [visible, setVisible]     = useState(false);
  const [remember, setRemember]   = useState(false);
  const [choosing, setChoosing]   = useState(false);

  useEffect(() => {
    const api = window.electronAPI?.window;
    if (!api?.onCloseRequested) return;
    const off = api.onCloseRequested(() => {
      setVisible(true);
      setRemember(false);
      setChoosing(false);
    });
    return off;
  }, []);

  const respond = (choice) => {
    if (choosing) return;
    setChoosing(true);
    window.electronAPI?.window?.respondClose?.({ choice, remember });
    setVisible(false);
  };

  const choiceBtn =
    'flex w-full items-center gap-3 rounded-xl border border-stroke bg-elevated p-3 text-left ' +
    'transition-colors hover:border-stroke-strong hover:bg-overlay';

  return createPortal(
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed inset-0 z-[800] flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <motion.div
            className="flex w-full max-w-xs flex-col items-center rounded-2xl border border-stroke bg-overlay p-5 text-center shadow-[0_24px_80px_rgba(0,0,0,0.7)]"
            initial={{ scale: 0.88, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 16 }}
            transition={springSmooth}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-frost-soft text-ink-mid">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8h1a4 4 0 0 1 0 8h-1"/>
                <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/>
                <line x1="6" y1="1" x2="6" y2="4"/>
                <line x1="10" y1="1" x2="10" y2="4"/>
                <line x1="14" y1="1" x2="14" y2="4"/>
              </svg>
            </div>

            <h2 className="mt-3 font-display text-[15px] font-bold text-ink">{t('app.close.title')}</h2>
            <p className="mt-0.5 text-[12px] text-ink-dim">{t('app.close.how')}</p>

            <div className="mt-4 flex w-full flex-col gap-2">
              <button className={choiceBtn} onClick={() => respond('tray')}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-frost-soft text-ink-mid">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/>
                    <line x1="10" y1="14" x2="21" y2="3"/><line x1="3" y1="21" x2="14" y2="10"/>
                  </svg>
                </span>
                <span className="flex flex-col">
                  <strong className="text-[12.5px] font-semibold text-ink">{t('app.close.tray')}</strong>
                  <small className="text-[10.5px] text-ink-dim">{t('app.close.trayDesc')}</small>
                </span>
              </button>

              <button className={choiceBtn} onClick={() => respond('quit')}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-danger/12 text-danger">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                    <polyline points="16 17 21 12 16 7"/>
                    <line x1="21" y1="12" x2="9" y2="12"/>
                  </svg>
                </span>
                <span className="flex flex-col">
                  <strong className="text-[12.5px] font-semibold text-ink">{t('app.close.quit')}</strong>
                  <small className="text-[10.5px] text-ink-dim">{t('app.close.quitDesc')}</small>
                </span>
              </button>
            </div>

            <label className="mt-3.5 flex cursor-pointer items-center gap-2 text-[11.5px] text-ink-dim">
              <input
                type="checkbox"
                checked={remember}
                onChange={e => setRemember(e.target.checked)}
                className="h-3.5 w-3.5 cursor-pointer appearance-none rounded border border-stroke-strong bg-elevated transition-colors checked:border-frost checked:bg-frost"
              />
              <span>{t('app.close.dontAsk')}</span>
            </label>

            <button
              onClick={() => setVisible(false)}
              className="mt-2 text-[11.5px] font-medium text-ink-faint transition-colors hover:text-ink-mid"
            >
              {t('common.cancel')}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
