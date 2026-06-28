import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, Terminal, X, Copy, Trash2, Loader2, CheckCircle2 } from '../icons/index';
import { useProfiles } from '../store/useProfiles';
import { springSmooth, tap } from '../lib/motion';
import { useT } from '../i18n';

export default function CrashModal({ crash, nickname, onClose }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [reportingState, setReportingState] = useState('idle'); 
  const [reportingError, setReportingError] = useState('');
  const [reportId, setReportId] = useState('');
  const [removingState, setRemovingState] = useState('idle'); 
  const [removingError, setRemovingError] = useState('');

  const { profiles, activeProfileId } = useProfiles();
  const activeProfile = profiles.find((p) => p.id === activeProfileId);
  const mcVersion = activeProfile?.mcVersion || '1.21.1';
  const loader = activeProfile?.loader || 'vanilla';
  const loaderVersion = activeProfile?.loaderVersion || t('app.crash.unknown');
  const solarisClientVersion = loader === 'solaris-client' ? loaderVersion : t('app.crash.unknown');

  if (!crash) return null;

  const code = crash.code || 'SL-9001';

  const handleOpenTerminal = () => {
    window.ipcRenderer?.send('terminal:open');
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRemoveMod = async () => {
    if (!crash.offendingMod) return;
    setRemovingState('removing');
    setRemovingError('');
    try {
      const res = await window.electronAPI.launcher.removeMod(crash.offendingMod.path);
      if (res && res.success) {
        setRemovingState('success');
      } else {
        setRemovingState('error');
        setRemovingError(res?.error || t('app.crash.modDeleteFailed'));
      }
    } catch (err) {
      setRemovingState('error');
      setRemovingError(err.message || t('app.crash.errorOccurred'));
    }
  };

  const handleSubmitReport = async () => {
    setReportingState('submitting');
    setReportingError('');
    try {
      const res = await window.electronAPI.launcher.submitCrashReport({
        username: nickname || t('app.crash.player'),
        minecraftVersion: mcVersion,
        solarisClientVersion: solarisClientVersion
      });
      if (res && res.success) {
        setReportingState('success');
        setReportId(res.report_id);
      } else {
        setReportingState('error');
        setReportingError(res?.error || t('app.crash.reportFailed'));
      }
    } catch (err) {
      setReportingState('error');
      setReportingError(err.message || t('app.crash.errorOccurred'));
    }
  };

  return createPortal(
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[800] bg-canvas/70 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <div className="pointer-events-none fixed inset-0 z-[801] flex items-center justify-center p-8">
        <motion.div
          className="pointer-events-auto relative flex w-full max-w-[500px] flex-col overflow-hidden rounded-2xl border border-stroke bg-elevated shadow-[0_24px_80px_rgba(0,0,0,0.7)]"
          initial={{ opacity: 0, scale: 0.94, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 18 }}
          transition={springSmooth}
        >
          {}
          <button
            onClick={onClose}
            aria-label={t('common.close')}
            className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-md text-ink-dim transition-colors hover:bg-hover hover:text-ink"
          >
            <X size={14} />
          </button>

          {}
          <div className="flex items-start gap-3.5 p-6 pb-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-frost-soft text-ink ring-1 ring-stroke-strong">
              <AlertCircle size={22} />
            </div>
            <div className="flex flex-col gap-0.5 pt-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                {t('app.crash.gameError')}
              </span>
              <h2 className="font-display text-[17px] font-bold leading-tight text-ink">
                {crash.title || t('app.crash.gameCrashed')}
              </h2>
            </div>
          </div>

          {}
          <div className="mx-6 flex flex-col gap-3 rounded-xl border border-stroke bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
                <span className="h-1.5 w-1.5 rounded-full bg-danger" />
                {t('app.crash.errorCode')}
              </span>
              <button
                onClick={handleCopyCode}
                className="flex items-center gap-1.5 rounded-md bg-hover px-2 py-1 font-mono text-[11px] font-medium text-ink-mid transition-colors hover:bg-press hover:text-ink"
              >
                <Copy size={11} />
                <span>{copied ? t('common.copied') : code}</span>
              </button>
            </div>
            <p className="text-[13px] leading-relaxed text-ink-mid">
              {crash.message || t('app.crash.unknownCrash')}
            </p>
          </div>

          {}
          {crash.offendingMod && (
            <div className="mx-6 mt-4 flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger-soft/10 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-danger">
                  {t('app.crash.offendingMod')}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[13px] font-bold text-ink">{crash.offendingMod.name}</span>
                <span className="font-mono text-[11px] text-ink-dim">{crash.offendingMod.filename}</span>
              </div>

              {removingState === 'success' ? (
                <div className="flex items-center gap-2 text-[12px] font-semibold text-success">
                  <CheckCircle2 size={16} />
                  <span>{t('app.crash.modDeleted')}</span>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <motion.button
                    whileTap={tap}
                    onClick={handleRemoveMod}
                    disabled={removingState === 'removing'}
                    className="flex h-9 items-center justify-center gap-2 rounded-lg bg-danger text-[12px] font-semibold text-white transition-colors hover:bg-danger/80 disabled:opacity-50"
                  >
                    {removingState === 'removing' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Trash2 size={14} />
                    )}
                    <span>{t('app.crash.removeMod')}</span>
                  </motion.button>
                  {removingState === 'error' && (
                    <span className="text-[11px] text-danger">{removingError}</span>
                  )}
                </div>
              )}
            </div>
          )}

          {}
          <div className="mx-6 mt-4 flex flex-col gap-3 rounded-xl border border-stroke bg-surface p-4">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
              {t('app.crash.reportTitle')}
            </span>
            <p className="text-[12px] text-ink-dim leading-relaxed">
              {t('app.crash.reportDesc')}
            </p>

            {reportingState === 'success' ? (
              <div className="flex flex-col gap-1.5 rounded-lg bg-success-soft/10 border border-success/30 p-3">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-success">
                  <CheckCircle2 size={16} />
                  <span>{t('app.crash.reported')}</span>
                </div>
                <span className="font-mono text-[10.5px] text-ink-dim">{t('app.crash.reportCode', { id: reportId })}</span>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <motion.button
                  whileTap={tap}
                  onClick={handleSubmitReport}
                  disabled={reportingState === 'submitting'}
                  className="flex h-10 items-center justify-center gap-2 rounded-xl bg-frost text-[13px] font-semibold text-canvas transition-colors hover:bg-white disabled:opacity-50"
                >
                  {reportingState === 'submitting' ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>{t('app.crash.reporting')}</span>
                    </>
                  ) : (
                    <span>{t('app.crash.report')}</span>
                  )}
                </motion.button>
                {reportingState === 'error' && (
                  <span className="text-[11px] text-danger">{reportingError}</span>
                )}
              </div>
            )}
          </div>

          {}
          <div className="flex items-center gap-2.5 p-6 pt-4">
            <motion.button
              whileTap={tap}
              onClick={handleOpenTerminal}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-stroke bg-overlay text-[13px] font-medium text-ink transition-colors hover:bg-hover"
            >
              <Terminal size={15} />
              <span>{t('app.crash.openTerminal')}</span>
            </motion.button>
            <motion.button
              whileTap={tap}
              onClick={onClose}
              className="flex h-11 flex-1 items-center justify-center rounded-xl bg-overlay border border-stroke text-[13px] font-semibold text-ink transition-colors hover:bg-hover"
            >
              {t('common.close')}
            </motion.button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body,
  );
}
