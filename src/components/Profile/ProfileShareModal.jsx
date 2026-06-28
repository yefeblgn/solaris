import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useProfiles } from '../../store/useProfiles';
import { Upload, Download, Copy, Check, X, Loader2 } from '../../icons/index';
import { useT, t as i18nT, getLanguage } from '../../i18n';

const SPRING = { type: 'spring', stiffness: 320, damping: 32 };
const FADE   = { duration: 0.18 };

const typeLabel = (type) => i18nT(`profile.share.typeLabels.${type}`);

const BADGE_CLASSES = {
  mod: 'text-[#c084fc] bg-[#c084fc]/10 border-[#c084fc]/20',
  resourcepack: 'text-[#4ade80] bg-[#4ade80]/10 border-[#4ade80]/20',
  shader: 'text-[#f97316] bg-[#f97316]/10 border-[#f97316]/20',
};

const FALLBACK_ICON_CLASSES = {
  mod: 'text-[#c084fc] bg-[#c084fc]/10',
  resourcepack: 'text-[#4ade80] bg-[#4ade80]/10',
  shader: 'text-[#f97316] bg-[#f97316]/10',
};

function ContentBadge({ type }) {
  return (
    <span className={`text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border shrink-0 ${BADGE_CLASSES[type] || 'text-ink-mid bg-white/5 border-stroke'}`}>
      {typeLabel(type) || type}
    </span>
  );
}

function ContentList({ items }) {
  const grouped = { mod: [], resourcepack: [], shader: [] };
  for (const item of items) {
    if (grouped[item.type]) grouped[item.type].push(item);
    else grouped.mod.push(item);
  }

  return (
    <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-0.5">
      {Object.entries(grouped).map(([type, arr]) =>
        arr.length > 0 ? (
          <div key={type} className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 pb-0.5 border-b border-stroke">
              <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{typeLabel(type)}</span>
              <span className="text-[10px] bg-white/5 rounded-full px-1.5 py-0.25 text-ink-dim">{arr.length}</span>
            </div>
            {arr.map((item, i) => (
              <div key={i} className="flex items-center gap-2 p-1 px-1.5 rounded-lg transition-colors hover:bg-white/3">
                {item.iconUrl ? (
                  <img src={item.iconUrl} className="w-6 h-6 rounded object-cover shrink-0" alt="" />
                ) : (
                  <div className={`w-6 h-6 rounded flex items-center justify-center font-bold text-[11px] shrink-0 ${FALLBACK_ICON_CLASSES[type] || 'text-ink-mid bg-white/5'}`}>
                    <span>{(item.title || '?').charAt(0).toUpperCase()}</span>
                  </div>
                )}
                <div className="flex-1 flex flex-col gap-0.25 overflow-hidden">
                  <span className="text-[12.5px] text-ink truncate">{item.title || item.filename}</span>
                  {item.versionNumber && (
                    <span className="text-[10.5px] text-ink-faint">{item.versionNumber}</span>
                  )}
                </div>
                <ContentBadge type={type} />
              </div>
            ))}
          </div>
        ) : null
      )}
    </div>
  );
}

export default function ProfileShareModal({ initialTab = 'export', onClose, onStartImport }) {
  const t = useT();
  const { profiles, activeProfileId } = useProfiles();
  const [tab, setTab]         = useState(initialTab);

  const [selectedId, setSelectedId] = useState(activeProfileId || profiles[0]?.id || '');
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated]   = useState(null);
  const [genError, setGenError]     = useState(null);
  const [copied, setCopied]         = useState(false);

  const [codeInput, setCodeInput]     = useState('');
  const [previewing, setPreviewing]   = useState(false);
  const [preview, setPreview]         = useState(null);
  const [previewError, setPreviewError] = useState(null);
  const [profileName, setProfileName] = useState('');

  const previewTimerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { setGenerated(null); setGenError(null); }, [selectedId]);

  useEffect(() => {
    const clean = codeInput.replace(/-/g, '');
    if (clean.length !== 8) { setPreview(null); setPreviewError(null); return; }
    clearTimeout(previewTimerRef.current);
    previewTimerRef.current = setTimeout(() => fetchPreview(clean), 400);
    return () => clearTimeout(previewTimerRef.current);
  }, [codeInput]);

  async function fetchPreview(code) {
    setPreviewing(true);
    setPreviewError(null);
    setPreview(null);
    const result = await window.electronAPI?.profiles?.importPreview(code);
    setPreviewing(false);
    if (result?.success && result.data) {
      setPreview(result.data);
      setProfileName(result.data.profile_name || '');
    } else {
      setPreviewError(result?.error === 'not_found' ? t('profile.share.notFound') : t('profile.share.connectError'));
    }
  }

  async function handleGenerate() {
    if (!selectedId) return;
    setGenerating(true);
    setGenError(null);
    setGenerated(null);
    const result = await window.electronAPI?.profiles?.share(selectedId);
    setGenerating(false);
    if (result?.error) {
      const msg = {
        NOT_AUTHENTICATED:  t('profile.share.mustLogin'),
        PROFILE_NOT_FOUND:  t('profile.share.profileNotFound'),
        PROFILE_EMPTY:      t('profile.share.profileEmpty'),
      }[result.error] || t('profile.share.errorGeneric', { error: result.error });
      setGenError(msg);
    } else if (result?.shareCode) {
      setGenerated(result);
    }
  }

  function handleCopy() {
    const code = generated?.shareCode;
    if (!code) return;
    navigator.clipboard.writeText(`${code.slice(0, 4)}-${code.slice(4)}`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleCodeInput(e) {
    const raw = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const trimmed = raw.slice(0, 8);
    setCodeInput(trimmed.length > 4 ? `${trimmed.slice(0, 4)}-${trimmed.slice(4)}` : trimmed);
  }

  function handleStartImport() {
    if (!preview) return;
    onStartImport({ shareData: preview, profileName: profileName || preview.profile_name });
    onClose();
  }

  const selectedProfile = profiles.find((p) => p.id === selectedId);

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[10000] bg-black/65 backdrop-blur-[6px] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={FADE}
      onClick={onClose}
    >
      <motion.div
        className="bg-elevated border border-stroke-strong rounded-2xl w-[460px] max-w-full max-h-[calc(100vh-40px)] flex flex-col overflow-hidden shadow-2xl"
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 8 }}
        transition={SPRING}
        onClick={(e) => e.stopPropagation()}
      >
        {}
        <div className="flex items-center p-3.5 px-4 gap-2">
          <div className="flex gap-1 flex-1 bg-white/5 border border-stroke rounded-xl p-1">
            <button
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 border-none bg-transparent text-[12.5px] font-medium cursor-pointer rounded-lg transition-all ${
                tab === 'export'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-dim hover:text-ink-mid'
              }`}
              onClick={() => setTab('export')}
            >
              <Upload size={14} />
              {t('profile.share.export')}
            </button>
            <button
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 border-none bg-transparent text-[12.5px] font-medium cursor-pointer rounded-lg transition-all ${
                tab === 'import'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-dim hover:text-ink-mid'
              }`}
              onClick={() => setTab('import')}
            >
              <Download size={14} />
              {t('profile.share.import')}
            </button>
          </div>
          <button className="shrink-0 w-7.5 h-7.5 border-none bg-transparent text-ink-dim cursor-pointer rounded-lg flex items-center justify-center transition-all hover:bg-hover hover:text-ink" onClick={onClose}><X size={16} /></button>
        </div>

        <AnimatePresence mode="wait">
          {tab === 'export' ? (
            <motion.div
              key="export"
              className="p-4 px-5 pb-5 overflow-y-auto flex flex-col gap-2.5"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.18 }}
            >
              <p className="text-[12.5px] text-ink-dim leading-relaxed m-0">
                {t('profile.share.exportDesc')}
              </p>

              <label className="text-[10.5px] font-bold tracking-wider text-ink-dim uppercase mt-1 mb-0.5">{t('profile.share.profile')}</label>
              <div className="relative">
                <select
                  className="w-full p-2.5 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus placeholder:text-ink-dim appearance-none cursor-pointer"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id} className="bg-elevated text-ink">{p.name}</option>
                  ))}
                </select>
              </div>

              {selectedProfile && (
                <div className="flex gap-1.5 flex-wrap">
                  <span className="p-1 px-3 bg-white/5 border border-stroke rounded-full text-[11px] text-ink-mid">{selectedProfile.mcVersion || '1.21.1'}</span>
                  <span className="p-1 px-3 bg-white/5 border border-stroke rounded-full text-[11px] text-ink-mid">{selectedProfile.loader || 'solaris-client'}</span>
                </div>
              )}

              <button
                className="inline-flex items-center justify-center gap-1.5 p-2.5 px-4 border-none rounded-lg text-[13px] font-bold cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-frost text-canvas hover:bg-white"
                onClick={handleGenerate}
                disabled={generating || !selectedId}
              >
                {generating ? <><Loader2 size={14} className="animate-spin" /> {t('profile.share.generating')}</> : t('profile.share.generateCode')}
              </button>

              {genError && <p className="text-[12px] text-danger m-0 p-2.5 px-3 bg-danger/5 rounded-lg border border-danger/15">{genError}</p>}

              <AnimatePresence>
                {generated && (
                  <motion.div
                    className="bg-white/3 border border-stroke rounded-xl p-3.5 px-4 flex flex-col gap-2"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.22 }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex-1 font-mono text-[26px] font-bold text-ink tracking-widest">
                        {generated.shareCode.slice(0, 4)}-{generated.shareCode.slice(4)}
                      </span>
                      <button className="inline-flex items-center gap-1.25 p-1.5 px-3 bg-white/5 border border-stroke rounded-md text-ink-mid hover:bg-white/10 text-[12px] font-semibold cursor-pointer transition-all whitespace-nowrap" onClick={handleCopy}>
                        {copied ? <Check size={14} /> : <Copy size={14} />}
                        {copied ? t('profile.share.copied') : t('profile.share.copy')}
                      </button>
                    </div>
                    <p className="text-[12px] text-ink-dim m-0">
                      <span className="text-ink font-semibold">{generated.totalCount}</span>{t('profile.share.itemsIncludedSuffix')}
                      {generated.skippedCount > 0 && (
                        <> · <span className="text-ink-faint">{t('profile.share.skippedItems', { count: generated.skippedCount })}</span></>
                      )}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ) : (
            <motion.div
              key="import"
              className="p-4 px-5 pb-5 overflow-y-auto flex flex-col gap-2.5"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.18 }}
            >
              <p className="text-[12.5px] text-ink-dim leading-relaxed m-0">
                {t('profile.share.importDesc')}
              </p>

              <label className="text-[10.5px] font-bold tracking-wider text-ink-dim uppercase mt-1 mb-0.5">{t('profile.share.shareCode')}</label>
              <div className="relative flex items-center">
                <input
                  ref={inputRef}
                  className={`w-full p-2.5 px-3 bg-white/5 border rounded-lg text-ink font-mono text-[16px] font-semibold tracking-widest uppercase outline-none transition-colors focus:border-stroke-focus placeholder:text-ink-faint ${
                    previewError ? 'border-danger focus:border-danger' : 'border-stroke'
                  }`}
                  placeholder="XXXX-XXXX"
                  value={codeInput}
                  onChange={handleCodeInput}
                  maxLength={9}
                  spellCheck={false}
                  autoComplete="off"
                />
                {previewing && <Loader2 size={15} className="absolute right-2.5 text-ink-dim pointer-events-none animate-spin" />}
              </div>

              {previewError && <p className="text-[12px] text-danger m-0 p-2.5 px-3 bg-danger/5 rounded-lg border border-danger/15">{previewError}</p>}

              <AnimatePresence>
                {preview && (
                  <motion.div
                    className="bg-white/3 border border-stroke rounded-xl p-3.5 flex flex-col gap-2.5"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.22 }}
                  >
                    <div className="flex items-center gap-2.5">
                      {preview.creator_avatar_url ? (
                        <img src={preview.creator_avatar_url} className="w-9 h-9 rounded-full object-cover shrink-0" alt="" />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-white/5 flex items-center justify-center text-[15px] font-bold text-ink-mid shrink-0">
                          {(preview.creator_display_name || '?').charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[13.5px] font-semibold text-ink">{preview.creator_display_name}</span>
                        <span className="text-[11px] text-ink-dim">
                          @{preview.creator_username} · {new Date(preview.created_at).toLocaleDateString(getLanguage(), { day: 'numeric', month: 'long', year: 'numeric' })}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-[16px] font-bold text-ink">{preview.profile_name}</span>
                      <div className="flex gap-1.5 flex-wrap">
                        <span className="p-1 px-3 bg-white/5 border border-stroke rounded-full text-[11px] text-ink-mid">{preview.mc_version}</span>
                        <span className="p-1 px-3 bg-white/5 border border-stroke rounded-full text-[11px] text-ink-mid">{preview.loader}</span>
                        <span className="p-1 px-3 border border-frost bg-white/10 text-white rounded-full text-[11px]">{t('profile.share.items', { count: preview.total_count })}</span>
                      </div>
                    </div>

                    <ContentList items={preview.content} />

                    {preview.skipped_count > 0 && (
                      <p className="text-[11.5px] text-ink-faint m-0 p-1.5 px-2.5 bg-white/2 rounded border border-white/5">
                        {t('profile.share.skippedNotIncluded', { count: preview.skipped_count })}
                      </p>
                    )}

                    <label className="text-[10.5px] font-bold tracking-wider text-ink-dim uppercase mt-1 mb-0.5" style={{ marginTop: '12px' }}>{t('profile.share.profileNameLabel')}</label>
                    <input
                      className="w-full p-2.5 px-3 bg-white/5 border border-stroke rounded-lg text-ink font-mono text-[16px] font-semibold tracking-widest uppercase outline-none transition-colors focus:border-stroke-focus placeholder:text-ink-faint"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      maxLength={64}
                      placeholder={preview.profile_name}
                    />

                    <button
                      className="inline-flex items-center justify-center gap-1.5 p-2.5 px-4 border-none rounded-lg text-[13px] font-bold cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-frost text-canvas hover:bg-white w-full mt-1"
                      onClick={handleStartImport}
                      disabled={!profileName.trim()}
                    >
                      <Download size={14} /> {t('profile.share.addProfile')}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
