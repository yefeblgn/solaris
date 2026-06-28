import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { useProfiles } from '../../store/useProfiles';
import { useUI } from '../../store/useUI';
import { useSolarisSettings } from '../../store/useSolarisSettings';
import { Puzzle, Box, Layers, Trash2, FolderOpen, Plus, Upload, Download } from '../../icons/index';
import { SUPPORTED_VERSIONS, READY_VERSIONS, isBetaVersion } from '../../data/supportedVersions';
import ProfileShareModal from './ProfileShareModal';
import ProfileImportProgress from './ProfileImportProgress';
import { useT } from '../../i18n';

const CONTENT_TABS = [
  { key: 'mod',          labelKey: 'profile.profileTab.contentTabs.mod',          Icon: Puzzle },
  { key: 'resourcepack', labelKey: 'profile.profileTab.contentTabs.resourcepack', Icon: Box    },
  { key: 'shader',       labelKey: 'profile.profileTab.contentTabs.shader',       Icon: Layers },
];

const LOADERS = [
  { value: 'solaris-client', label: 'Solaris Client', descKey: 'profile.profileTab.loaderDesc' },
];

const DROP_EXTENSIONS = {
  mod:          ['.jar'],
  resourcepack: ['.zip', '.rar'],
  shader:       ['.zip'],
};

function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function LoaderIcon({ loader, size = 16, iconDataUrl }) {
  const [imgErr, setImgErr] = useState(false);
  const lo = (loader || 'fabric').toLowerCase();
  const roundedClass = size >= 20 ? 'rounded-lg' : 'rounded';

  if (iconDataUrl) {
    return (
      <img
        src={iconDataUrl}
        alt="profile icon"
        className={`${roundedClass} shrink-0 object-cover`}
        style={{ width: size, height: size }}
      />
    );
  }

  const hasImg = ['solaris-client', 'fabric', 'forge', 'vanilla'].includes(lo);
  const imgSrc = lo === 'solaris-client' ? './solarisicon.png' : `./${lo}.png`;
  if (hasImg && !imgErr) {
    return (
      <img
        src={imgSrc}
        alt={lo}
        className={`${roundedClass} shrink-0`}
        style={{ width: size, height: size }}
        onError={() => setImgErr(true)}
      />
    );
  }

  const classes = {
    vanilla: 'text-[#4ade80] bg-[#4ade80]/10',
    fabric: 'text-[#c084fc] bg-[#c084fc]/10',
    forge: 'text-[#f97316] bg-[#f97316]/10',
    'solaris-client': 'text-white bg-white/10 border border-white/10',
  };

  const letter = lo === 'solaris-client' ? 'S' : lo === 'forge' ? 'Fg' : lo === 'fabric' ? 'F' : 'V';

  return (
    <span
      className={`inline-flex items-center justify-center font-bold leading-none shrink-0 ${roundedClass} ${classes[lo] || 'text-ink-mid bg-white/5'}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.55,
      }}
    >
      {letter}
    </span>
  );
}

function CreateProfileModal({ onClose, onCreate, unlockedBetaVersions = [] }) {
  const t = useT();
  const [name, setName] = useState('');
  const loader = 'solaris-client';

  const availableVersions = READY_VERSIONS.filter(
    (v) => !isBetaVersion(v.id) || unlockedBetaVersions.includes(v.id)
  );

  const [mcVersion, setMcVersion] = useState(availableVersions[0]?.id || '1.21.1');
  const [busy, setBusy] = useState(false);

  const [iconDataUrl, setIconDataUrl] = useState(null);
  const [iconPreview, setIconPreview] = useState(null);
  const iconInputRef = useRef(null);

  function handleIconFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target.result;
      const img = new Image();
      img.onload = () => {
        const size = Math.min(img.width, img.height);
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        ctx.drawImage(img, sx, sy, size, size, 0, 0, 128, 128);
        const dataUrl = canvas.toDataURL('image/png');
        setIconDataUrl(dataUrl);
        setIconPreview(dataUrl);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  }

  function handleIconDrop(e) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleIconFile(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim() || !mcVersion) return;
    setBusy(true);
    try {
      await onCreate({
        name: name.trim(),
        mcVersion,
        loader,
        loaderVersion: null,
        iconDataUrl: iconDataUrl || null,
      });
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[9300] bg-black/70 backdrop-blur-[4px] flex items-center justify-center p-8"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
    >
      <motion.form
        className="w-[460px] max-w-full bg-elevated border border-stroke-strong rounded-2xl p-5.5 px-6 flex flex-col gap-3 shadow-2xl"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }}
        transition={{ duration: 0.2, ease: [0.34, 1.1, 0.64, 1] }}
      >
        <h3 className="text-[16px] font-bold text-ink m-0 mb-1">{t('profile.profileTab.newProfile')}</h3>

        {}
        <div className="flex items-center gap-3">
          <div
            className="w-16 h-16 shrink-0 rounded-xl border-2 border-dashed border-stroke-strong bg-white/3 flex flex-col items-center justify-center gap-1 cursor-pointer transition-all hover:border-frost hover:bg-white/5 overflow-hidden"
            onClick={() => iconInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleIconDrop}
            aria-label={t('profile.profileTab.iconPickAria')}
          >
            {iconPreview
              ? <img src={iconPreview} alt="icon preview" className="w-full h-full object-cover block" />
              : (
                <>
                  <Upload size={18} className="text-ink-faint" />
                  <span className="text-[9px] font-semibold text-ink-faint uppercase tracking-wider">{t('profile.profileTab.icon')}</span>
                </>
              )
            }
          </div>
          <input
            ref={iconInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => handleIconFile(e.target.files?.[0])}
          />
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            <label className="text-[10.5px] font-bold tracking-wider text-ink-dim uppercase" style={{ margin: 0 }}>{t('profile.profileTab.profileName')}</label>
            <input
              className="w-full p-2 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus placeholder:text-ink-dim"
              autoFocus
              maxLength={32}
              placeholder={t('profile.profileTab.namePlaceholder')}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        </div>

        <label className="text-[10.5px] font-bold tracking-wider text-ink-dim uppercase mt-1 mb-0.5">{t('profile.profileTab.modSystem')}</label>
        <div className="grid grid-cols-3 gap-2">
          {LOADERS.map((l) => (
            <div
              key={l.value}
              className="p-2.5 px-3 rounded-xl border border-frost bg-white/10 text-white cursor-pointer flex flex-col gap-0.5 items-start transition-all"
              aria-label={l.label}
            >
              <LoaderIcon loader={l.value} size={20} />
              <span className="text-[13px] font-semibold">{l.label}</span>
              <span className="text-[10px] text-ink-dim">{t(l.descKey)}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col">
            <label className="text-[10.5px] font-bold tracking-wider text-ink-dim uppercase mt-1 mb-0.5">{t('profile.profileTab.mcVersion')}</label>
            <select
              className="w-full p-2 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus placeholder:text-ink-dim"
              value={mcVersion}
              onChange={(e) => setMcVersion(e.target.value)}
            >
              {availableVersions.map((v) => (
                <option key={v.id} value={v.id} className="bg-elevated text-ink">{v.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-2 justify-end mt-2">
          <button type="button" className="h-8.5 px-4 rounded-md text-[12.5px] font-semibold cursor-pointer transition-colors bg-hover border border-stroke text-ink-mid hover:bg-press hover:text-ink" onClick={onClose} disabled={busy}>
            {t('profile.profileTab.cancel')}
          </button>
          <button type="submit" className="h-8.5 px-4 rounded-md text-[12.5px] font-bold cursor-pointer transition-colors bg-frost text-canvas hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed" disabled={busy || !name.trim() || !mcVersion}>
            {busy ? t('profile.profileTab.creating') : t('profile.profileTab.create')}
          </button>
        </div>
      </motion.form>
    </motion.div>,
    document.body,
  );
}

export default function ProfileTab() {
  const t = useT();
  const {
    profiles, activeProfileId,
    hydrate, createProfile, deleteProfile, setActive,
    contentByType, loadingContent, loadContent, removeContent,
  } = useProfiles();

  const { openConfirm, addToast } = useUI();
  const unlockedBetaVersions = useSolarisSettings((s) => s.unlockedBetaVersions);

  const [contentTab, setContentTab] = useState('mod');
  const [showCreate, setShowCreate] = useState(false);
  const [switchingId, setSwitchingId] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [shareModal, setShareModal] = useState(null);
  const [importProgress, setImportProgress] = useState(null);

  const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0];

  useEffect(() => { hydrate(); }, []);
  useEffect(() => { loadContent(contentTab); }, [activeProfileId, contentTab]);

  useEffect(() => {
    useUI.getState().setRpcDetails({ profileName: activeProfile?.name });
  }, [activeProfile?.name]);

  const items = contentByType[contentTab] || [];

  async function handleCreate(data) {
    const result = await createProfile(data.name, {
      mcVersion: data.mcVersion,
      loader: data.loader,
      loaderVersion: data.loaderVersion,
      iconDataUrl: data.iconDataUrl,
    });
    if (result) {
      setShowCreate(false);
      addToast({ type: 'info', message: t('profile.profileTab.createdToast', { name: data.name }) });
      try {
        const installLoader = data.loader === 'solaris-client' ? 'fabric' : data.loader;
        await window.electronAPI?.versions?.ensure?.({
          mcVersion: data.mcVersion,
          loader: installLoader,
          loaderVersion: data.loaderVersion || null,
        });
        addToast({ type: 'info', message: t('profile.profileTab.clientReady', { version: data.mcVersion }) });
      } catch (err) {
        addToast({ type: 'error', message: t('profile.profileTab.versionFailed', { error: err?.message || t('profile.profileTab.unknownError') }) });
      }
    } else {
      addToast({ type: 'error', message: t('profile.profileTab.createFailed') });
    }
  }

  function handleDeleteProfile(profile) {
    if (profile.id === 'default') return;
    openConfirm({
      title: t('profile.profileTab.deleteTitle'),
      message: t('profile.profileTab.deleteMsg', { name: profile.name }),
      confirmLabel: t('profile.profileTab.delete'),
      variant: 'danger',
      onConfirm: async () => {
        const result = await deleteProfile(profile.id);
        if (result?.success) {
          addToast({ type: 'info', message: t('profile.profileTab.deletedToast', { name: profile.name }) });
        } else {
          addToast({ type: 'error', message: result?.error || t('profile.profileTab.deleteFailed') });
        }
      },
    });
  }

  async function handleSetActive(id) {
    if (id === activeProfileId) return;
    setSwitchingId(id);
    addToast({ type: 'info', message: t('profile.profileTab.switchingToast') });
    await setActive(id);
    setSwitchingId(null);
  }

  function handleRemoveContent(filename) {
    openConfirm({
      title: t('profile.profileTab.removeContentTitle'),
      message: t('profile.profileTab.removeContentMsg', { filename }),
      confirmLabel: t('profile.profileTab.remove'),
      variant: 'danger',
      onConfirm: async () => {
        await removeContent(contentTab, filename);
      },
    });
  }

  function handleOpenFolder() {
    if (!activeProfileId) return;
    window.electronAPI?.profiles?.openFolder?.(activeProfileId);
  }

  function handleDragOver(e) {
    e.preventDefault();
    const exts = DROP_EXTENSIONS[contentTab] || [];
    const files = Array.from(e.dataTransfer.items || []);
    const valid = files.some(f => {
      const name = f.getAsFile?.()?.name || '';
      return exts.some(ext => name.toLowerCase().endsWith(ext));
    });
    if (valid || files.length > 0) {
      e.dataTransfer.dropEffect = 'copy';
      setIsDragging(true);
    }
  }

  function handleDragLeave(e) {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragging(false);
    }
  }

  async function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const exts = DROP_EXTENSIONS[contentTab] || [];
    const files = Array.from(e.dataTransfer.files || []);
    const valid = files.filter(f => exts.some(ext => f.name.toLowerCase().endsWith(ext)));

    if (!valid.length) {
      addToast({ type: 'error', message: t('profile.profileTab.dropOnly', { exts: exts.join(', ') }) });
      return;
    }

    let added = 0;
    for (const file of valid) {
      const res = await window.electronAPI?.profiles?.addContentFile?.(
        activeProfileId, contentTab, file.path
      );
      if (res?.success) added++;
    }
    if (added > 0) {
      addToast({ type: 'info', message: t('profile.profileTab.filesAdded', { count: added }) });
      await loadContent(contentTab);
    }
  }

  return (
    <div className="flex flex-col h-full pt-6 px-7 pb-0 gap-0 overflow-hidden">
      <div className="shrink-0 mb-5">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="block text-[11px] font-semibold tracking-wider uppercase text-ink-dim m-0">{t('profile.profileTab.activeProfile')}</span>
            <button className="w-6 h-6 rounded bg-white/5 border border-white/8 text-ink-dim hover:bg-white/10 hover:text-ink hover:border-white/20 flex items-center justify-center shrink-0 cursor-pointer transition-all" onClick={handleOpenFolder} aria-label={t('profile.profileTab.openFolderAria')}>
              <FolderOpen size={14} />
            </button>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            {profiles.map((p) => (
              <button
                key={p.id}
                className={`flex items-center gap-1.5 py-1 px-3 pl-2.5 rounded-full border text-[13px] cursor-pointer transition-all ${
                  p.id === activeProfileId
                    ? 'border-frost bg-white/10 text-white'
                    : 'border-stroke bg-surface text-ink-mid hover:border-stroke-focus hover:text-ink hover:bg-hover'
                }`}
                onClick={() => handleSetActive(p.id)}
                disabled={switchingId !== null}
                aria-label={`${p.name} • ${p.loader || 'fabric'} ${p.mcVersion || ''}`}
              >
                {switchingId === p.id ? (
                  <span className="inline-block w-2.5 h-2.5 border-1.5 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <LoaderIcon loader={p.loader} size={16} iconDataUrl={p.iconDataUrl} />
                )}
                <span className="font-medium">{p.name}</span>
                <span className="text-[11px] font-medium text-ink-dim tracking-wide">{p.mcVersion || ''}</span>
                {p.id !== 'default' && (
                  <span
                    className="flex items-center ml-1 text-ink-faint hover:text-danger cursor-pointer transition-colors"
                    aria-label={t('profile.profileTab.deleteProfileAria')}
                    onClick={(e) => { e.stopPropagation(); handleDeleteProfile(p); }}
                  >
                    <Trash2 size={11} />
                  </span>
                )}
              </button>
            ))}
            <button className="flex items-center gap-1.5 py-1 px-3 rounded-full border border-dashed border-stroke-strong bg-transparent text-ink-dim text-[13px] cursor-pointer transition-all hover:border-frost hover:text-ink" onClick={() => setShowCreate(true)} aria-label={t('profile.profileTab.newProfileAria')}>
              <Plus size={14} /> {t('profile.profileTab.newProfile')}
            </button>
            <button className="flex items-center gap-1.5 py-1 px-3 rounded-full border border-dashed border-stroke-strong bg-transparent text-ink-dim text-[13px] cursor-pointer transition-all hover:border-frost hover:text-ink" onClick={() => setShareModal({ tab: 'export' })} aria-label={t('profile.profileTab.shareAria')}>
              <Upload size={13} /> {t('profile.profileTab.share')}
            </button>
            <button className="flex items-center gap-1.5 py-1 px-3 rounded-full border border-dashed border-stroke-strong bg-transparent text-ink-dim text-[13px] cursor-pointer transition-all hover:border-frost hover:text-ink" onClick={() => setShareModal({ tab: 'import' })} aria-label={t('profile.profileTab.importAria')}>
              <Download size={13} /> {t('profile.profileTab.import')}
            </button>
          </div>
        </div>
      </div>

      <div className="flex gap-1 shrink-0 border-b border-stroke pb-0 mb-4">
        {CONTENT_TABS.map(({ key, labelKey, Icon }) => (
          <button
            key={key}
            className={`flex items-center gap-1.5 py-2 px-4 border-b-2 -mb-px bg-transparent text-[13px] cursor-pointer transition-all ${
              contentTab === key
                ? 'border-frost text-ink font-medium'
                : 'border-transparent text-ink-dim hover:text-ink-mid'
            }`}
            onClick={() => setContentTab(key)}
          >
            <Icon size={15} />
            {t(labelKey)}
          </button>
        ))}
      </div>

      <div
        className={`flex-1 overflow-y-auto overflow-x-hidden pb-6 relative ${
          isDragging ? 'outline-2 outline-dashed outline-frost outline-offset-[-4px] rounded-xl' : ''
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {isDragging && (
          <div className="absolute inset-0 flex items-center justify-center bg-frost/5 z-10 rounded-xl pointer-events-none">
            <div className="flex flex-col items-center gap-2 text-frost text-[13px] font-semibold">
              <Upload size={28} />
              <span>{t('profile.profileTab.dropHere', { exts: DROP_EXTENSIONS[contentTab]?.join(', ') })}</span>
            </div>
          </div>
        )}

        {loadingContent ? (
          <div className="flex flex-col items-center justify-center gap-3 h-[200px] text-ink-faint text-[13px]">{t('profile.profileTab.loading')}</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 h-[200px] text-ink-faint text-[13px]">
            <FolderOpen size={32} />
            <span>{t('profile.profileTab.emptyContent', { label: (t(CONTENT_TABS.find((ct) => ct.key === contentTab)?.labelKey) || '').toLocaleLowerCase() })}</span>
            <p className="text-[11px] text-ink-faint mt-1 mb-0 text-center">
              {t('profile.profileTab.dragHint', { exts: DROP_EXTENSIONS[contentTab]?.join(', ') })}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <AnimatePresence initial={false}>
              {items.map((item) => (
                <motion.div
                  key={item.filename}
                  className="flex items-center gap-3 p-2.5 px-3.5 rounded-xl bg-surface border border-stroke transition-all hover:bg-hover"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15 }}
                >
                  {item.iconUrl ? (
                    <img className="w-9 h-9 rounded-lg object-cover shrink-0" src={item.iconUrl} alt="" />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center text-ink-faint shrink-0">
                      <Puzzle size={18} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <span className="text-[13px] font-medium text-ink truncate">{item.title || item.filename.replace(/\.(jar|zip)$/i, '')}</span>
                    <span className="text-[11px] text-ink-dim truncate">
                      {item.filename}
                      {item.size ? ` · ${formatBytes(item.size)}` : ''}
                      {item.versionNumber ? ` · v${item.versionNumber}` : ''}
                    </span>
                  </div>
                  <button
                    className="shrink-0 flex items-center justify-center w-7 h-7 bg-transparent border-none text-ink-faint rounded-md cursor-pointer transition-colors hover:bg-danger/10 hover:text-danger"
                    aria-label={t('profile.profileTab.removeAria')}
                    onClick={() => handleRemoveContent(item.filename)}
                  >
                    <Trash2 size={14} />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showCreate && <CreateProfileModal onClose={() => setShowCreate(false)} onCreate={handleCreate} unlockedBetaVersions={unlockedBetaVersions} />}
      </AnimatePresence>

      <AnimatePresence>
        {shareModal && (
          <ProfileShareModal
            initialTab={shareModal.tab}
            onClose={() => setShareModal(null)}
            onStartImport={(opts) => {
              setShareModal(null);
              setImportProgress(opts);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {importProgress && (
          <ProfileImportProgress
            shareData={importProgress.shareData}
            profileName={importProgress.profileName}
            onDone={async (result) => {
              setImportProgress(null);
              if (result?.phase === 'done' || result?.success) {
                addToast({ type: 'info', message: t('profile.profileTab.importedToast', { name: importProgress.profileName }) });
                await hydrate();
              } else if (result?.phase === 'cancelled') {
                addToast({ type: 'info', message: t('profile.profileTab.importCancelledToast') });
              }
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
