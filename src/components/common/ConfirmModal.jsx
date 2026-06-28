import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useUI } from '../../store/useUI';
import { useT } from '../../i18n';

export default function ConfirmModal() {
  const t = useT();
  const modal = useUI((s) => s.confirmModal);
  const closeConfirm = useUI((s) => s.closeConfirm);

  const handleConfirm = () => {
    modal?.onConfirm?.();
    closeConfirm();
  };

  return createPortal(
    <AnimatePresence>
      {modal && (
        <motion.div
          className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={closeConfirm}
        >
          <motion.div
            className="relative z-[10001] w-full max-w-[360px] bg-elevated border border-stroke-strong rounded-[14px] p-6 pb-5 shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.2, ease: [0.34, 1.1, 0.64, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[15px] font-bold text-ink mb-2">{modal.title}</h3>
            {modal.message && <p className="text-[13px] text-ink-mid leading-relaxed mb-5">{modal.message}</p>}
            <div className="flex gap-2 justify-end">
              <button
                className="bg-hover border border-stroke px-4.5 py-2 rounded-md text-[13px] font-semibold text-ink-mid transition-colors hover:bg-press hover:text-ink cursor-pointer"
                onClick={closeConfirm}
              >
                {modal.cancelLabel || t('common.cancel')}
              </button>
              <button
                className={`px-4.5 py-2 rounded-md text-[13px] font-bold transition-colors cursor-pointer ${
                  modal.variant === 'danger'
                    ? 'bg-danger/15 border border-danger/30 text-danger hover:bg-danger/25'
                    : 'bg-frost text-canvas hover:bg-white'
                }`}
                onClick={handleConfirm}
              >
                {modal.confirmLabel || t('common.confirm')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
