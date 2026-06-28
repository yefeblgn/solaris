import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, X, Loader2, AlertCircle } from '../../icons/index';
import { useT, t as i18nT } from '../../i18n';

const typeLabel = (type) => i18nT(`profile.share.typeLabels.${type}`);
const SOURCE_LABEL = { modrinth: 'Modrinth', curseforge: 'CurseForge' };

const FALLBACK_ICON_CLASSES = {
  mod: 'text-[#c084fc] bg-[#c084fc]/10',
  resourcepack: 'text-[#4ade80] bg-[#4ade80]/10',
  shader: 'text-[#f97316] bg-[#f97316]/10',
};

const TEXT_CLASSES = {
  mod: 'text-[#c084fc]',
  resourcepack: 'text-[#4ade80]',
  shader: 'text-[#f97316]',
};

function formatSpeed(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec <= 0) return null;
  if (bytesPerSec >= 1024 * 1024) return `${(bytesPerSec / 1024 / 1024).toFixed(1)} MB/s`;
  return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
}

function formatEta(seconds) {
  if (!seconds || seconds <= 0) return null;
  if (seconds < 60) return i18nT('profile.import.etaSec', { n: Math.ceil(seconds) });
  return i18nT('profile.import.etaMin', { n: Math.ceil(seconds / 60) });
}

export default function ProfileImportProgress({ shareData, profileName, onDone, onCancel }) {
  const t = useT();
  const [progress, setProgress] = useState({
    phase: 'starting',
    current: 0,
    total: shareData?.content?.length || 0,
    item: null,
    filePercent: 0,
    speed: null,
    eta: null,
    completed: [],
    failed: [],
  });
  const [cancelling, setCancelling] = useState(false);
  const unsubRef = useRef(null);
  const doneRef  = useRef(false);

  useEffect(() => {
    const api = window.electronAPI?.profiles;
    if (!api) return;

    unsubRef.current = api.onImportProgress((data) => {
      setProgress((prev) => ({ ...prev, ...data }));
      if (data.phase === 'done' || data.phase === 'cancelled' || data.phase === 'error') {
        if (!doneRef.current) {
          doneRef.current = true;
          setTimeout(() => onDone(data), data.phase === 'done' ? 800 : 0);
        }
      }
    });

    api.importExecute({ shareData, profileName }).then((result) => {
      if (!doneRef.current && result) {
        doneRef.current = true;
        const finalPhase = result.cancelled ? 'cancelled' : result.success ? 'done' : 'error';
        setProgress((prev) => ({ ...prev, phase: finalPhase, ...result }));
        setTimeout(() => onDone({ ...result, phase: finalPhase }), finalPhase === 'done' ? 800 : 0);
      }
    });

    return () => {
      unsubRef.current?.();
    };
  }, []);

  async function handleCancel() {
    if (cancelling) return;
    setCancelling(true);
    await window.electronAPI?.profiles?.importCancel();
  }

  const { phase, current, total, item, filePercent, speed, eta, completed, failed } = progress;
  const overallPercent = total > 0 ? Math.round(((current - 1) / total) * 100 + (filePercent / 100) * (1 / total) * 100) : 0;
  const isDone = phase === 'done';
  const isCancelled = phase === 'cancelled';
  const isError = phase === 'error';
  const isFinished = isDone || isCancelled || isError;

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[10100] bg-black/72 backdrop-blur-[8px] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="bg-elevated border border-stroke-strong rounded-2xl w-[440px] max-w-full max-h-[calc(100vh-40px)] flex flex-col gap-0 overflow-hidden shadow-2xl"
        initial={{ opacity: 0, scale: 0.94, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 10 }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
      >
        {}
        <div className="flex items-center justify-between p-4 px-4.5 border-b border-stroke">
          <div className="flex flex-col gap-0.5">
            <span className="text-[15px] font-bold text-ink">
              {isDone ? t('profile.import.done') : isCancelled ? t('profile.import.cancelled') : isError ? t('profile.import.errorOccurred') : t('profile.import.importing')}
            </span>
            <span className="text-[12px] text-ink-dim">
              &ldquo;{profileName}&rdquo;
              {total > 0 && !isFinished && <> · {t('profile.import.items', { count: total })}</>}
            </span>
          </div>
          {isDone && (
            <motion.div
              className="w-8 h-8 rounded-full bg-online/15 border border-online/30 flex items-center justify-center text-online shrink-0"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
            >
              <Check size={16} />
            </motion.div>
          )}
        </div>

        {}
        {!isFinished && item && (
          <div className="p-3.5 px-4.5 border-b border-stroke flex flex-col gap-2">
            <div className="flex items-center gap-2.5">
              {item.iconUrl ? (
                <img src={item.iconUrl} className="w-8 h-8 rounded-lg object-cover shrink-0" alt="" />
              ) : (
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-[13px] shrink-0 ${FALLBACK_ICON_CLASSES[item.type] || 'text-ink-mid bg-white/5'}`}>
                  <span>
                    {(item.title || '?').charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
              <div className="flex-1 flex flex-col gap-0.5 overflow-hidden">
                <span className="text-[13px] font-semibold text-ink truncate">{item.title}</span>
                <span className="text-[11px] text-ink-dim">
                  {typeLabel(item.type) || item.type}
                  {item.source && <> · {SOURCE_LABEL[item.source] || item.source}</>}
                </span>
              </div>
              <span className="text-[13px] font-bold text-frost shrink-0 min-w-9 text-right">{Math.round(filePercent || 0)}%</span>
            </div>

            {}
            <div>
              <div className="h-1.25 bg-white/5 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-frost-soft to-frost rounded-full shadow-md min-w-1"
                  animate={{ width: `${filePercent || 0}%` }}
                  transition={{ duration: 0.18 }}
                />
              </div>
            </div>

            {}
            {(speed || eta) && (
              <div className="flex items-center gap-3">
                {speed && <span className="text-[11.5px] font-semibold text-online">⇡ {formatSpeed(speed)}</span>}
                {eta   && <span className="text-[11.5px] font-semibold text-ink-mid">{formatEta(eta)}</span>}
              </div>
            )}
          </div>
        )}

        {}
        {completed.length > 0 && (
          <div className="p-2.5 px-4.5 flex flex-col gap-1 max-h-[150px] overflow-y-auto border-b border-stroke">
            {completed.map((c, i) => (
              <motion.div
                key={i}
                className="flex items-center gap-1.5"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, delay: i * 0.02 }}
              >
                <Check size={11} className="text-online shrink-0" />
                <span className="flex-1 text-[12px] text-ink-mid truncate">{c.title}</span>
                <span className={`text-[10.5px] shrink-0 font-medium ${TEXT_CLASSES[c.type] || 'text-ink-faint'}`}>
                  {typeLabel(c.type) || c.type}
                </span>
              </motion.div>
            ))}
          </div>
        )}

        {}
        {failed.length > 0 && (
          <div className="p-2 px-4.5 flex flex-col gap-1 border-b border-stroke">
            {failed.map((f, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <AlertCircle size={11} className="text-danger shrink-0" />
                <span className="text-[12px] text-ink-mid">{f.title}</span>
                <span className="text-[11px] text-ink-faint ml-auto">{f.error}</span>
              </div>
            ))}
          </div>
        )}

        {}
        {!isFinished && total > 0 && (
          <div className="p-2.5 px-4.5 pb-3.5 flex flex-col gap-1.5">
            <div className="h-1 bg-white/5 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-frost-soft to-frost rounded-full shadow-md min-w-1"
                animate={{ width: `${overallPercent}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
            <span className="text-[11.5px] text-ink-dim text-right">{t('profile.import.completedCount', { current, total })}</span>
          </div>
        )}

        {}
        <div className="p-3 px-4.5 pb-4 flex justify-end border-t border-stroke">
          {isFinished ? (
            <button className="inline-flex items-center gap-1.5 p-2 px-4.5 border-none rounded-lg text-[13px] font-bold cursor-pointer transition-all bg-frost text-canvas hover:bg-white" onClick={() => onDone(progress)}>
              {t('profile.import.close')}
            </button>
          ) : (
            <button
              className="inline-flex items-center gap-1.5 p-2 px-4.5 border-none rounded-lg text-[13px] font-bold cursor-pointer transition-all bg-danger/10 border border-danger/20 text-danger hover:bg-danger/20"
              onClick={handleCancel}
              disabled={cancelling}
            >
              {cancelling ? <><Loader2 size={13} className="animate-spin" /> {t('profile.import.cancelling')}</> : t('profile.import.cancel')}
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
