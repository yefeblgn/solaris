import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, X } from '../../icons/index';
import { useProfiles } from '../../store/useProfiles';
import { useT, t as translate } from '../../i18n';

const LOADER_LETTERS = { fabric: 'F', forge: 'Fg', neoforge: 'NF', quilt: 'Q', vanilla: 'V' };

function formatSize(bytes) {
  if (!bytes) return '—';
  if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  return (bytes / 1024).toFixed(0) + ' KB';
}

function timeAgo(iso) {
  if (!iso) return '';
  const secs = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (secs < 60)     return translate('mods.secAgo', { n: secs });
  if (secs < 3600)   return translate('mods.minAgo', { n: Math.floor(secs / 60) });
  if (secs < 86400)  return translate('mods.hourAgo', { n: Math.floor(secs / 3600) });
  return translate('mods.dayAgo', { n: Math.floor(secs / 86400) });
}

function checkCompatible(hit, profile, type) {
  if (type === 'resourcepack' || type === 'shader') {
    return !hit.game_versions?.length || hit.game_versions.includes(profile.mcVersion);
  }
  const versionOk = !hit.game_versions?.length || hit.game_versions.includes(profile.mcVersion);
  const loaderOk  = !hit.loaders?.length ||
    hit.loaders.map(l => l.toLowerCase()).includes((profile.loader || '').toLowerCase());
  return versionOk && loaderOk;
}

function Spinner({ sm }) {
  return <span className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${sm ? 'h-3 w-3' : 'h-4 w-4'}`} />;
}

function SectionLabel({ children, className = '' }) {
  return (
    <div className={`px-1 pb-1.5 pt-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-faint ${className}`}>
      {children}
    </div>
  );
}

function LoaderIcon({ loader, size = 28, iconDataUrl }) {
  const [imgErr, setImgErr] = useState(false);
  const lo = (loader || 'fabric').toLowerCase();

  if (iconDataUrl) {
    return (
      <img
        src={iconDataUrl}
        alt="profile icon"
        width={size}
        height={size}
        className="shrink-0 object-cover"
        style={{ borderRadius: Math.round(size * 0.22) }}
      />
    );
  }

  const hasImg = ['fabric', 'forge', 'vanilla'].includes(lo);
  if (hasImg && !imgErr) {
    return (
      <img
        src={`./${lo}.png`}
        alt={lo}
        width={size}
        height={size}
        className="shrink-0 object-contain grayscale"
        style={{ borderRadius: Math.round(size * 0.22) }}
        onError={() => setImgErr(true)}
      />
    );
  }

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center border border-stroke-strong bg-frost-soft font-extrabold leading-none text-ink-mid"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.22), fontSize: size * 0.38 }}
    >
      {LOADER_LETTERS[lo] || lo.charAt(0).toUpperCase()}
    </span>
  );
}

function ProfileRow({ profile, isActive, onClick, disabled }) {
  const t = useT();
  return (
    <div
      onClick={!disabled ? onClick : undefined}
      role={!disabled ? 'button' : undefined}
      className={[
        'flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors',
        disabled ? 'opacity-45' : 'cursor-pointer hover:bg-hover',
      ].join(' ')}
    >
      <LoaderIcon loader={profile.loader} size={28} iconDataUrl={profile.iconDataUrl} />
      <span className="flex min-w-0 flex-1 items-center gap-2 truncate text-[13px] font-semibold text-ink">
        {profile.name}
        {isActive && (
          <span className="shrink-0 rounded bg-frost-soft px-1.5 py-px text-[9px] font-bold uppercase text-ink-mid">{t('mods.install.active')}</span>
        )}
      </span>
      <span className="shrink-0 font-mono text-[11.5px] text-ink-dim">{profile.mcVersion}</span>
      {!disabled
        ? <span className="text-[16px] text-ink-faint">›</span>
        : <span className="shrink-0 rounded bg-danger/12 px-1.5 py-px text-[9.5px] font-semibold text-danger">{t('mods.install.incompatible')}</span>}
    </div>
  );
}

function VersionRow({ version, isRecommended, selected, onSelect }) {
  const t = useT();
  const primary = version.files?.find(f => f.primary) || version.files?.[0];
  return (
    <div
      onClick={onSelect}
      role="radio"
      aria-checked={selected}
      className={[
        'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors',
        selected ? 'bg-frost-soft ring-1 ring-white/15' : 'hover:bg-hover',
      ].join(' ')}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
          {version.version_number}
          {isRecommended && (
            <span className="rounded bg-frost-soft px-1.5 py-px text-[9px] font-bold text-ink-mid">{t('mods.install.recommended')}</span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[10.5px] text-ink-dim">
          <span>⬇ {(version.downloads || 0).toLocaleString()}</span>
          <span className="text-ink-faint">•</span>
          <span>{timeAgo(version.date_published)}</span>
          <span className="text-ink-faint">•</span>
          <span>{formatSize(primary?.size)}</span>
        </div>
      </div>
      <span className={[
        'h-4 w-4 shrink-0 rounded-full border-2 transition-colors',
        selected ? 'border-frost bg-frost shadow-[inset_0_0_0_3px_var(--color-overlay)]' : 'border-stroke-strong',
      ].join(' ')} />
    </div>
  );
}

function DepRow({ dep, progress }) {
  const t = useT();
  const ok = 'rounded bg-online/12 px-2 py-0.5 text-[10px] font-semibold text-online';
  const bad = 'rounded bg-danger/12 px-2 py-0.5 text-[10px] font-semibold text-danger';
  let badge;
  if (progress === 'done')        badge = <span className={ok}>{t('mods.install.depInstalled')}</span>;
  else if (progress === 'error')  badge = <span className={bad}>{t('mods.install.depError')}</span>;
  else if (progress === 'pending') badge = <span className={bad}><Spinner sm /></span>;
  else if (dep.installed)         badge = <span className={ok}>{t('mods.install.depPresent')}</span>;
  else                            badge = <span className={bad}>{t('mods.install.depMissing')}</span>;

  return (
    <div className="flex items-center gap-2.5 rounded-lg px-3 py-2">
      {dep.icon_url
        ? <img className="h-6 w-6 shrink-0 rounded-md object-cover" src={dep.icon_url} alt="" draggable={false} />
        : <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-overlay text-[11px] font-bold text-ink-dim">{dep.title?.charAt(0) || '?'}</div>}
      <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink-mid">{dep.title || dep.project_id}</span>
      {badge}
    </div>
  );
}

export default function ModInstallModal({ hit, type, source = 'modrinth', onClose, onInstalled }) {
  const t = useT();
  const profiles        = useProfiles(s => s.profiles);
  const activeProfileId = useProfiles(s => s.activeProfileId);

  const api = window.electronAPI?.[source];

  const [step,               setStep]              = useState('profile');
  const [profileSearch,      setProfileSearch]     = useState('');
  const [showIncompat,       setShowIncompat]      = useState(false);
  const [selectedProfile,    setSelectedProfile]   = useState(null);
  const [versions,           setVersions]          = useState([]);
  const [loadingVersions,    setLoadingVersions]   = useState(false);
  const [selectedVersionId,  setSelectedVersionId] = useState(null);

  const [deps,         setDeps]         = useState([]);   
  const [loadingDeps,  setLoadingDeps]  = useState(false);
  const [installingDeps, setInstallingDeps] = useState(false);
  const [depProgress,  setDepProgress]  = useState({});   

  const [installing,   setInstalling]   = useState(false);
  const [error,        setError]        = useState(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !installing && !installingDeps) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [installing, installingDeps, onClose]);

  const compatible   = profiles.filter(p => {
    if (type === 'mod' && (p.loader || '').toLowerCase() === 'vanilla') return false;
    return checkCompatible(hit, p, type);
  });
  const incompatible = profiles.filter(p => {
    if (type === 'mod' && (p.loader || '').toLowerCase() === 'vanilla') return false;
    return !checkCompatible(hit, p, type);
  });
  const q = profileSearch.toLowerCase();
  const filteredCompat   = compatible.filter(p => !q || p.name.toLowerCase().includes(q));
  const filteredIncompat = incompatible.filter(p => !q || p.name.toLowerCase().includes(q));

  const selectProfile = async (profile) => {
    setSelectedProfile(profile);
    setStep('version');
    setLoadingVersions(true);
    setVersions([]);
    setSelectedVersionId(null);
    setDeps([]);
    setError(null);
    try {
      const vers = await api.versions(hit.project_id, type, profile.mcVersion, profile.loader);
      const list = Array.isArray(vers) ? vers : [];
      setVersions(list);
      if (list.length) setSelectedVersionId(list[0].id);
    } catch {
      setError(t('mods.install.versionsFailed'));
    } finally {
      setLoadingVersions(false);
    }
  };

  const loadDeps = useCallback(async (versionId) => {
    if (!versionId || !selectedProfile) return;
    const version = versions.find(v => v.id === versionId);
    if (!version) return;

    const requiredDeps = (version.dependencies || []).filter(
      d => d.dependency_type === 'required'
    );
    if (!requiredDeps.length) { setDeps([]); return; }

    setLoadingDeps(true);
    try {
      
      const resInstalled = await api?.listInstalled?.(type);
      const installed = Array.isArray(resInstalled) ? resInstalled : [];

      const resolved = await Promise.all(requiredDeps.map(async dep => {
        let title = dep.project_id;
        let icon_url = null;
        try {
          const proj = await api.project(dep.project_id);
          title    = proj.title || dep.project_id;
          icon_url = proj.icon_url || null;
        } catch {}
        const isInstalled = installed.some(
          i => i.project_id === dep.project_id || i.projectId === dep.project_id
        );
        return { project_id: dep.project_id, title, icon_url, installed: isInstalled };
      }));
      setDeps(resolved);
    } catch {
      setDeps([]);
    } finally {
      setLoadingDeps(false);
    }
  }, [versions, selectedProfile, api, type]);

  useEffect(() => {
    loadDeps(selectedVersionId);
  }, [selectedVersionId]);

  const missingDeps = deps.filter(d => !d.installed);
  const hasMissingDeps = missingDeps.length > 0;

  const handleInstallDeps = async () => {
    if (!selectedProfile || installingDeps) return;
    setInstallingDeps(true);
    setError(null);

    const progress = {};
    for (const dep of missingDeps) progress[dep.project_id] = 'pending';
    setDepProgress({ ...progress });

    for (const dep of missingDeps) {
      try {
        
        const depVers = await api.versions(dep.project_id, type, selectedProfile.mcVersion, selectedProfile.loader);
        const depVer = Array.isArray(depVers) && depVers.length ? depVers[0] : null;
        if (!depVer) throw new Error(t('mods.install.noCompatVersion'));

        await api.install({
          projectId:       dep.project_id,
          versionId:       depVer.id,
          type,
          targetProfileId: selectedProfile.id,
        });

        progress[dep.project_id] = 'done';
        setDepProgress({ ...progress });
      } catch {
        progress[dep.project_id] = 'error';
        setDepProgress({ ...progress });
      }
    }

    await loadDeps(selectedVersionId);
    setInstallingDeps(false);
  };

  const handleInstall = async () => {
    if (!selectedVersionId || !selectedProfile || installing) return;
    setInstalling(true);
    setError(null);
    try {
      const res = await api.install({
        projectId:       hit.project_id,
        versionId:       selectedVersionId,
        type,
        targetProfileId: selectedProfile.id,
      });
      if (res?.error) throw new Error(res.error);
      onInstalled?.();
      onClose();
    } catch (e) {
      setError(e.message || t('mods.install.installFailed'));
      setInstalling(false);
    }
  };

  const goBack = () => {
    setStep('profile');
    setSelectedProfile(null);
    setVersions([]);
    setDeps([]);
    setError(null);
  };

  const sourceLogo = source === 'curseforge' ? './curseforge.png' : './modrinth.png';

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[600] flex items-center justify-center bg-black/60 p-8 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget && !installing && !installingDeps) onClose(); }}
    >
      <motion.div
        className="liquid-glass liquid-glass--bright flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-3xl"
        initial={{ opacity: 0, scale: 0.86, y: 22 }}
        animate={{ opacity: 1, scale: 1,    y: 0  }}
        exit={{    opacity: 0, scale: 0.94, y: 10 }}
        transition={{ type: 'spring', stiffness: 380, damping: 26, mass: 0.9 }}
      >
        {}
        <div className="flex shrink-0 items-center gap-3 p-4 pb-3">
          {step === 'version' && (
            <button
              onClick={goBack}
              aria-label={t('mods.install.back')}
              disabled={installing || installingDeps}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-dim transition-colors hover:bg-hover hover:text-ink disabled:opacity-40"
            >
              <ArrowLeft size={15} />
            </button>
          )}
          {hit.icon_url && <img className="h-9 w-9 shrink-0 rounded-lg object-cover" src={hit.icon_url} alt="" draggable={false} />}
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-faint">{t('mods.install.installLabel')}</span>
            <span className="truncate text-[14px] font-bold text-ink">{hit.title}</span>
          </div>
          <img className="h-4.5 w-4.5 shrink-0 object-contain opacity-70" src={sourceLogo} alt={source === 'curseforge' ? 'CurseForge' : 'Modrinth'} />
          <button
            onClick={onClose}
            disabled={installing || installingDeps}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-dim transition-colors hover:bg-hover hover:text-ink disabled:opacity-40"
          >
            <X size={14} />
          </button>
        </div>

        {}
        {step === 'profile' && (
          <>
            <div className="shrink-0 px-4 pt-3">
              <input
                className="w-full rounded-full bg-white/5 px-3.5 py-2 text-[12.5px] text-ink outline-none transition-colors placeholder:text-ink-faint hover:bg-white/7 focus:bg-white/8"
                placeholder={t('mods.install.searchProfiles', { n: profiles.length })}
                value={profileSearch}
                onChange={e => setProfileSearch(e.target.value)}
                autoFocus
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
              {filteredCompat.length > 0 && (
                <div>
                  <SectionLabel>{t('mods.install.compatProfiles', { n: compatible.length })}</SectionLabel>
                  {filteredCompat.map(p => (
                    <ProfileRow
                      key={p.id}
                      profile={p}
                      isActive={p.id === activeProfileId}
                      onClick={() => selectProfile(p)}
                    />
                  ))}
                </div>
              )}

              {filteredCompat.length === 0 && (
                <div className="flex flex-col gap-1 px-3 py-8 text-center text-[12px] leading-relaxed text-ink-dim">
                  {profileSearch
                    ? t('mods.install.noCompatProfileMatch')
                    : (
                      <>
                        {t('mods.install.noCompatProfile')}
                        {hit.loaders?.length > 0 && (
                          <small className="text-[10.5px] text-ink-faint">{t('mods.install.requires', { loaders: hit.loaders.join(', '), versions: (hit.game_versions || []).slice(0, 3).join(', ') })}</small>
                        )}
                      </>
                    )
                  }
                </div>
              )}

              {filteredIncompat.length > 0 && (
                <div>
                  <button
                    onClick={() => setShowIncompat(v => !v)}
                    className="flex w-full items-center justify-between px-1 pb-1.5 pt-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-faint transition-colors hover:text-ink-dim"
                  >
                    {t('mods.install.incompatProfiles', { n: incompatible.length })}
                    <span>{showIncompat ? '▲' : '▼'}</span>
                  </button>
                  {showIncompat && filteredIncompat.map(p => (
                    <ProfileRow key={p.id} profile={p} isActive={p.id === activeProfileId} disabled />
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {}
        {step === 'version' && (
          <>
            <div className="mx-4 mt-3 flex shrink-0 items-center gap-2 rounded-xl bg-white/5 px-3 py-2">
              <LoaderIcon loader={selectedProfile.loader} size={20} iconDataUrl={selectedProfile.iconDataUrl} />
              <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">{selectedProfile.name}</span>
              <span className="shrink-0 font-mono text-[11px] text-ink-dim">{selectedProfile.mcVersion}</span>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
              {loadingVersions && (
                <div className="flex items-center gap-2.5 px-3 py-6 text-[12px] text-ink-dim">
                  <Spinner /> {t('mods.install.loadingVersions')}
                </div>
              )}

              {!loadingVersions && versions.length === 0 && !error && (
                <div className="px-3 py-8 text-center text-[12px] text-ink-dim">
                  {t('mods.install.noCompatVersionForProfile')}
                </div>
              )}

              {!loadingVersions && versions.length > 0 && (
                <div>
                  <SectionLabel>{t('mods.install.compatVersions', { n: versions.length })}</SectionLabel>
                  <div className="flex flex-col gap-1">
                    {versions.map((v, i) => (
                      <VersionRow
                        key={v.id}
                        version={v}
                        isRecommended={i === 0}
                        selected={selectedVersionId === v.id}
                        onSelect={() => setSelectedVersionId(v.id)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {}
              {!loadingVersions && selectedVersionId && (
                <>
                  {loadingDeps && (
                    <div className="flex items-center gap-2.5 px-3 py-3 text-[12px] text-ink-dim">
                      <Spinner sm /> {t('mods.install.checkingDeps')}
                    </div>
                  )}

                  {!loadingDeps && deps.length > 0 && (
                    <div>
                      <SectionLabel className="flex items-center gap-2">
                        {t('mods.install.requiredDeps', { n: deps.length })}
                        {hasMissingDeps && (
                          <span className="rounded bg-danger/12 px-1.5 py-px text-[9px] font-bold normal-case tracking-normal text-danger">
                            {t('mods.install.nMissing', { n: missingDeps.length })}
                          </span>
                        )}
                      </SectionLabel>

                      {hasMissingDeps && (
                        <div className="mx-1 mb-1.5 flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger/8 px-3 py-2.5">
                          <span className="text-[13px]">⚠️</span>
                          <div className="flex flex-col gap-0.5">
                            <strong className="text-[11.5px] font-semibold text-ink">{t('mods.install.depsRequired')}</strong>
                            <span className="text-[11px] leading-relaxed text-ink-dim">{t('mods.install.depsNotInstalled', { n: missingDeps.length })}</span>
                          </div>
                        </div>
                      )}

                      {deps.map(dep => (
                        <DepRow key={dep.project_id} dep={dep} progress={depProgress[dep.project_id]} />
                      ))}
                    </div>
                  )}
                </>
              )}

              {error && (
                <div className="mx-1 mt-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[11.5px] text-red-300">
                  {error}
                </div>
              )}
            </div>

            {}
            <div className="flex shrink-0 items-center justify-between gap-3 bg-white/[0.03] p-3.5 shadow-[0_-8px_24px_rgba(0,0,0,0.25)]">
              <div className="flex items-center gap-2 text-[11.5px] capitalize text-ink-dim">
                <LoaderIcon loader={selectedProfile.loader} size={20} iconDataUrl={selectedProfile.iconDataUrl} />
                <span>{selectedProfile.loader} {selectedProfile.mcVersion}</span>
              </div>

              <div className="flex items-center gap-2">
                {hasMissingDeps && !loadingDeps && (
                  <button
                    disabled={installingDeps || installing}
                    onClick={handleInstallDeps}
                    aria-label={t('mods.install.installMissingDeps')}
                    className="flex h-9 items-center gap-1.5 rounded-full bg-white/7 px-4 text-[12px] font-semibold text-ink-mid transition-colors hover:bg-white/11 hover:text-ink disabled:opacity-50"
                  >
                    {installingDeps
                      ? <><Spinner sm /> {t('mods.install.installing')}</>
                      : t('mods.install.installNDeps', { n: missingDeps.length })}
                  </button>
                )}
                <button
                  disabled={!selectedVersionId || installing || loadingVersions || installingDeps}
                  onClick={handleInstall}
                  className="flex h-9 items-center gap-1.5 rounded-full bg-frost px-5 text-[12.5px] font-bold text-canvas shadow-[0_2px_12px_rgba(255,255,255,0.12)] transition-all hover:bg-white hover:shadow-[0_2px_18px_rgba(255,255,255,0.22)] disabled:opacity-50"
                >
                  {installing
                    ? <><Spinner sm /> {t('mods.install.installing')}</>
                    : t('mods.install.installBtn')}
                </button>
              </div>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>,
    document.body
  );
}
