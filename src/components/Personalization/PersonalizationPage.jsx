import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../store/useAuth';
import { useUI } from '../../store/useUI';
import { useGameProfiles } from '../../store/useGameProfiles';
import { api } from '../../lib/api/client';
import { buildSkinUrl } from '../../lib/skinUrl';
import { getCapePreviewUrl, getCapeTextureUrl, generateCapePlaceholder } from '../../data/cosmetics';
import { listCosmeticCatalog, getMyCosmetics, equipCape as equipSolarisCapeApi } from '../../lib/api/cosmetics';
import { getCosmeticPreview, resolveCosmeticPreview } from '../../lib/cosmeticPreviews';
import { useT } from '../../i18n';
import SkinViewer3D from './SkinViewer3D';
import CosmeticsStore from './CosmeticsStore';
import WardrobeTab from './WardrobeTab';

function MicrosoftIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect x="1"    y="1"    width="10.5" height="10.5" fill="#f25022"/>
      <rect x="12.5" y="1"    width="10.5" height="10.5" fill="#7fba00"/>
      <rect x="1"    y="12.5" width="10.5" height="10.5" fill="#00a4ef"/>
      <rect x="12.5" y="12.5" width="10.5" height="10.5" fill="#ffb900"/>
    </svg>
  );
}

function UploadIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
      <polyline points="17 8 12 3 7 8"/>
      <line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
  );
}

function PaletteIcon({ size = 48 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/>
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/>
      <circle cx="8.5"  cy="7.5"  r=".5" fill="currentColor"/>
      <circle cx="6.5"  cy="12.5" r=".5" fill="currentColor"/>
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>
    </svg>
  );
}

function CheckIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

function RefreshIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10"/>
      <polyline points="1 20 1 14 7 14"/>
      <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/>
    </svg>
  );
}

function ToggleSwitch({ checked, onChange, label }) {
  return (
    <label className="flex items-center gap-2 cursor-pointer select-none" onClick={() => onChange(!checked)}>
      <span className={`relative w-[34px] h-[19px] rounded-full border flex items-center p-0.5 transition-all duration-200 shrink-0 ${checked ? 'bg-frost-soft border-stroke-strong' : 'bg-white/10 border-white/12'}`}>
        <motion.span
          className={`w-3.5 h-3.5 rounded-full shadow-md shrink-0 ${checked ? 'bg-silver shadow-[0_0_6px_rgba(255,255,255,0.16)]' : 'bg-white/50'}`}
          animate={{ x: checked ? 15 : 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 35 }}
        />
      </span>
      {label && <span className={`text-xs font-semibold transition-colors duration-180 ${checked ? 'text-ink' : 'text-ink-dim'}`}>{label}</span>}
    </label>
  );
}

const SKIN_SOURCES = [
  { id: 'solaris', label: 'Solaris', icon: 'solaris' },
  { id: 'microsoft', label: 'Microsoft', icon: 'microsoft' }
];

function SkinSourceToggle({ source, onChange }) {
  return (
    <div className="flex shrink-0 rounded-lg bg-white/5 p-0.5 border border-white/5">
      {SKIN_SOURCES.map(s => (
        <button
          key={s.id}
          onClick={() => onChange(s.id)}
          className={`relative flex items-center gap-1.5 rounded-md px-4 py-1.5 text-[12px] font-bold uppercase tracking-wider cursor-pointer border-none transition-colors duration-150 ${
            source === s.id ? 'text-ink' : 'text-ink-dim hover:text-ink-mid bg-transparent'
          }`}
        >
          {source === s.id && (
            <motion.span
              layoutId="skin-source-pill"
              className="absolute inset-0 rounded-md bg-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_1px_4px_rgba(0,0,0,0.4)]"
            />
          )}
          {s.icon === 'microsoft' ? (
            <span className="relative z-10 flex items-center"><MicrosoftIcon size={14} /></span>
          ) : (
            <img src="./solarislogo.png" alt="Solaris" className="relative z-10 h-3.5 w-3.5 object-contain" />
          )}
          <span className="relative z-10">{s.label}</span>
        </button>
      ))}
    </div>
  );
}

function SkinTab() {
  const t = useT();
  const { user }     = useAuth();
  const refreshMe    = useAuth((s) => s.refreshMe);
  const addToast     = useUI((s) => s.addToast);
  const openSettings = useUI((s) => s.openSettings);

  const [skinSource,    setSkinSource]    = useState('solaris');
  const [profile,       setProfile]       = useState(null);
  const [loading,       setLoading]       = useState(true);
  const [skinVariant,   setSkinVariant]   = useState('classic');
  const [uploading,     setUploading]     = useState(false);
  const [resetting,     setResetting]     = useState(false);
  const [equippingCape, setEquippingCape] = useState(null);
  const [imgErrors,     setImgErrors]     = useState({});
  const [dragOver,      setDragOver]      = useState(false);
  const [showCape,      setShowCape]      = useState(true);
  const [localSkinUrl,  setLocalSkinUrl]  = useState(null);
  const [skinTs,        setSkinTs]        = useState(() => Date.now());

  const [solarisCatalog,        setSolarisCatalog]        = useState([]);
  const [solarisEquippedSlug,   setSolarisEquippedSlug]   = useState(null);
  const [equippingSolarisSlug,  setEquippingSolarisSlug]  = useState(null);
  
  const [equippedWing,          setEquippedWing]          = useState(null);
  const [equippedHat,           setEquippedHat]           = useState(null);
  const [equippedPet,           setEquippedPet]           = useState(null);

  const fileRef      = useRef(null);
  const viewerRef    = useRef(null);
  const localBlobRef = useRef(null);

  const isMicrosoftLinked = !!user?.microsoft_linked;
  const mcUser            = user?.minecraft_username;
  const mcUuid            = user?.minecraft_uuid;
  const activeNickname    = useGameProfiles((s) => s.activeNickname);
  const profiles          = useGameProfiles((s) => s.profiles);

  const activeSkin     = profile?.skins?.find((s) => s.state === 'ACTIVE');
  const capes          = profile?.capes || [];
  const activeCape     = capes.find((c) => c.state === 'ACTIVE');

  useEffect(() => {
    if (activeSkin?.variant) {
      setSkinVariant(activeSkin.variant.toLowerCase() === 'slim' ? 'slim' : 'classic');
    }
  }, [activeSkin]);

  useEffect(() => {
    if (isMicrosoftLinked) {
      loadProfile({ showSpinner: true });
    } else {
      setLoading(false);
      setProfile(null);
    }
  }, [isMicrosoftLinked]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [catalog, me] = await Promise.all([
          listCosmeticCatalog(),
          getMyCosmetics().catch(() => ({})),
        ]);
        if (cancelled) return;
        const all = Array.isArray(catalog) ? catalog : [];
        const eq = me?.equipped || {};
        const ownedCapes = new Set(me?.owned_capes || []);
        if (Array.isArray(me?.owned_cosmetics)) {
          for (const item of me.owned_cosmetics) {
            if (item.kind === 'cape' && item.slug) {
              ownedCapes.add(item.slug);
            }
          }
        }
        setSolarisCatalog(all.filter((c) => c.kind === 'cape' && ownedCapes.has(c.slug)));
        setSolarisEquippedSlug(me?.equipped_cape_slug ?? eq.cape ?? null);
        setEquippedWing(eq.wing
          ? all.find((c) => c.kind === 'wing' && c.slug === eq.wing) || null : null);
        setEquippedHat(eq.hat
          ? all.find((c) => c.kind === 'hat' && c.slug === eq.hat) || null : null);
        setEquippedPet(eq.pet
          ? all.find((c) => c.kind === 'pet' && c.slug === eq.pet) || null : null);
      } catch {
        if (!cancelled) {
          setSolarisCatalog([]);
          setSolarisEquippedSlug(null);
          setEquippedWing(null);
          setEquippedHat(null);
          setEquippedPet(null);
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    return () => {
      if (localBlobRef.current) URL.revokeObjectURL(localBlobRef.current);
    };
  }, []);

  const activeProfile = profiles.find((p) => p.nickname?.toLowerCase() === activeNickname?.toLowerCase());
  let resolvedUuid = null;
  let resolvedUsername = null;
  let resolvedFallback = activeNickname;

  if (activeProfile) {
    if (activeProfile.isPremium) {
      resolvedUuid = activeProfile.mcUuid || mcUuid;
      resolvedUsername = activeProfile.nickname;
    } else {
      resolvedFallback = activeProfile.nickname;
    }
  } else if (activeNickname) {
    if (isMicrosoftLinked && activeNickname.toLowerCase() === mcUser?.toLowerCase()) {
      resolvedUuid = mcUuid;
      resolvedUsername = mcUser;
    } else {
      resolvedFallback = activeNickname;
    }
  }

  const mojangSkinUrl = activeSkin?.url ? activeSkin.url.replace('http://', 'https://') : null;
  const microsoftSkinUrl = mojangSkinUrl || buildSkinUrl({
    uuid: resolvedUuid,
    username: resolvedUsername,
    fallbackUsername: resolvedFallback,
    ts: skinTs
  });

  const skinDisplayUrl = skinSource === 'solaris'
    ? ((localSkinUrl && skinSource === 'solaris') ? localSkinUrl : (user?.hd_skin_url || microsoftSkinUrl))
    : ((localSkinUrl && skinSource === 'microsoft') ? localSkinUrl : microsoftSkinUrl);

  const loadProfile = async ({ showSpinner = true } = {}) => {
    if (showSpinner) setLoading(true);
    try {
      const data = await api.get('/minecraft/profile').then((r) => r.data);
      setProfile(data);
      setImgErrors({});
      setSkinTs(Date.now());
      return data;
    } catch {
      if (showSpinner) setProfile(null);
      return null;
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  const handleSkinFile = async (file) => {
    if (!file) return;
    if (!file.name?.toLowerCase().endsWith('.png')) {
      addToast({ type: 'error', message: t('personalization.skin.onlyPng') });
      return;
    }

    const img = new Image();
    img.onload = async () => {
      const w = img.width;
      const h = img.height;

      if (skinSource === 'microsoft') {
        if (file.size > 24 * 1024) {
          addToast({ type: 'error', message: t('personalization.skin.skinTooBig24') });
          return;
        }
        if (w !== 64 || (h !== 64 && h !== 32)) {
          addToast({ type: 'error', message: t('personalization.skin.msSkinSize') });
          return;
        }
      } else {
        if (file.size > 2 * 1024 * 1024) {
          addToast({ type: 'error', message: t('personalization.skin.skinTooBig2') });
          return;
        }
        const isAdmin = user?.role === 'admin';
        const isPlus = user?.plus_active === true;
        const canUploadHD = isAdmin || isPlus;
        let valid = false;
        if (canUploadHD) {
          if ([64, 128, 256, 512, 1024].includes(w)) {
            if (h === w || h === w / 2) {
              valid = true;
            }
          }
        } else {
          if (w === 64 && (h === 64 || h === 32)) {
            valid = true;
          }
        }

        if (!valid) {
          if (canUploadHD) {
            addToast({ type: 'error', message: t('personalization.skin.solarisSkinSize') });
          } else {
            addToast({ type: 'error', message: t('personalization.skin.solarisSkinSizeShort') });
          }
          return;
        }
      }

      const blobUrl = URL.createObjectURL(file);
      if (localBlobRef.current) URL.revokeObjectURL(localBlobRef.current);
      localBlobRef.current = blobUrl;
      setLocalSkinUrl(blobUrl);

      const isSlim = skinSource === 'microsoft' ? (skinVariant === 'slim') : null;
      viewerRef.current?.refreshSkin(blobUrl, isSlim);

      setUploading(true);
      try {
        const fd = new FormData();
        fd.append('file', file);
        if (skinSource === 'microsoft') {
          fd.append('variant', skinVariant);
          await api.post('/minecraft/skin', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        } else {
          await api.post('/minecraft/skin/solaris', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        }
        addToast({ type: 'success', message: t('personalization.skin.skinUpdated') });
        viewerRef.current?.wave();
        await refreshMe();
        loadProfile({ showSpinner: false });
      } catch {
        URL.revokeObjectURL(blobUrl);
        localBlobRef.current = null;
        setLocalSkinUrl(null);
        addToast({ type: 'error', message: t('personalization.skin.skinUploadFailed') });
      } finally {
        setUploading(false);
        if (fileRef.current) fileRef.current.value = '';
      }
    };
    img.src = URL.createObjectURL(file);
  };

  const handleResetSkin = async () => {
    setResetting(true);
    try {
      await api.delete('/minecraft/skin/solaris');
      addToast({ type: 'success', message: t('personalization.skin.skinReset') });
      setLocalSkinUrl(null);
      await refreshMe();
      loadProfile({ showSpinner: false });
    } catch {
      addToast({ type: 'error', message: t('personalization.skin.skinResetFailed') });
    } finally {
      setResetting(false);
    }
  };

  const equipCape = async (capeId) => {
    setEquippingCape(capeId);
    setProfile((prev) => prev ? {
      ...prev,
      capes: prev.capes.map((c) => ({ ...c, state: c.id === capeId ? 'ACTIVE' : 'INACTIVE' })),
    } : prev);
    viewerRef.current?.capeGlance();
    try {
      const fd = new FormData();
      fd.append('cape_id', capeId);
      await api.post('/minecraft/cape', fd);
      addToast({ type: 'success', message: t('personalization.skin.capeChanged') });
      const updatedProfile = await loadProfile({ showSpinner: false });
      const newActiveCape = updatedProfile?.capes?.find((c) => c.state === 'ACTIVE');
      if (newActiveCape?.url) viewerRef.current?.refreshCape(newActiveCape.url);
    } catch {
      addToast({ type: 'error', message: t('personalization.skin.capeChangeFailed') });
      loadProfile({ showSpinner: false });
    } finally {
      setEquippingCape(null);
    }
  };

  const unequipCape = async () => {
    setEquippingCape('none');
    setProfile((prev) => prev ? {
      ...prev,
      capes: prev.capes.map((c) => ({ ...c, state: 'INACTIVE' })),
    } : prev);
    viewerRef.current?.refreshCape(null);
    try {
      await api.delete('/minecraft/cape');
      addToast({ type: 'success', message: t('personalization.skin.capeRemoved') });
    } catch {
      addToast({ type: 'error', message: t('personalization.skin.capeRemoveFailed') });
    } finally {
      setEquippingCape(null);
      loadProfile({ showSpinner: false });
    }
  };

  const equipSolarisCape = async (slug) => {
    setEquippingSolarisSlug(slug);
    const previousSlug = solarisEquippedSlug;
    setSolarisEquippedSlug(slug);
    viewerRef.current?.capeGlance();
    try {
      await equipSolarisCapeApi(slug);
      addToast({ type: 'success', message: t('personalization.skin.solarisCapeEquipped') });
    } catch {
      setSolarisEquippedSlug(previousSlug);
      addToast({ type: 'error', message: t('personalization.skin.solarisCapeEquipFailed') });
    } finally {
      setEquippingSolarisSlug(null);
    }
  };

  const unequipSolarisCape = async () => {
    setEquippingSolarisSlug('none');
    const previousSlug = solarisEquippedSlug;
    setSolarisEquippedSlug(null);
    const activeMojangCape = profile?.capes?.find((c) => c.state === 'ACTIVE');
    const fallback = activeMojangCape
      ? (getCapeTextureUrl(activeMojangCape.id, activeMojangCape.alias) || activeMojangCape.url)
      : null;
    viewerRef.current?.refreshCape(fallback);
    try {
      await equipSolarisCapeApi(null);
      addToast({ type: 'success', message: t('personalization.skin.solarisCapeRemoved') });
    } catch {
      setSolarisEquippedSlug(previousSlug);
      addToast({ type: 'error', message: t('personalization.skin.solarisCapeRemoveFailed') });
    } finally {
      setEquippingSolarisSlug(null);
    }
  };

  const activeSolarisCape = solarisEquippedSlug
    ? solarisCatalog.find((c) => c.slug === solarisEquippedSlug)
    : null;

  const previewCapeUrl = !showCape
    ? null
    : (skinSource === 'solaris'
        ? (activeSolarisCape?.texture_url || null)
        : (getCapeTextureUrl(activeCape?.id, activeCape?.alias) || activeCape?.url || null));

  const previewCapeFrames = (showCape && skinSource === 'solaris' && activeSolarisCape?.animation_urls?.length > 1)
    ? activeSolarisCape.animation_urls
    : null;

  return (
    <div className="flex flex-col flex-1 min-h-0 p-[22px_24px_28px] overflow-y-auto gap-5">
      <div className="flex items-center gap-3 flex-wrap shrink-0">
        <h1 className="text-xl font-extrabold tracking-wider text-ink m-0 uppercase font-display">{t('personalization.skin.title')}</h1>
        <div className="flex items-center gap-2">
          {user?.is_premium && <span className="bg-gradient-to-br from-[#fafafa] via-[#c9c9d1] to-[#a1a1ab] text-neutral-950 text-[10px] font-extrabold tracking-widest px-2.5 py-0.5 rounded-full uppercase">Premium</span>}
          {mcUser && <span className="inline-flex items-center gap-1.5 h-6.5 px-2.5 rounded-full bg-white/4 border border-stroke text-[11.5px] font-semibold text-ink-mid">{mcUser}</span>}
        </div>
        
        {}
        <div className="ml-auto flex items-center gap-4">
          <SkinSourceToggle source={skinSource} onChange={(src) => { setSkinSource(src); setLocalSkinUrl(null); }} />
          <button
            className="inline-flex items-center gap-1.5 h-7.5 px-3.5 bg-elevated border border-stroke text-ink-mid text-xs font-semibold rounded-lg cursor-pointer transition-all duration-150 hover:bg-white/6 hover:text-ink hover:border-stroke-strong disabled:opacity-45 disabled:cursor-default"
            onClick={() => loadProfile({ showSpinner: true })}
            disabled={loading}
            title={t('personalization.skin.refreshProfile')}
          >
            {loading ? <span className="inline-block w-3.5 h-3.5 border-2 border-white/15 border-t-silver rounded-full animate-spin shrink-0" /> : <><RefreshIcon size={13} /> {t('personalization.skin.refresh')}</>}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-5 items-stretch">
        <div
          className={`relative w-full h-[380px] rounded-lg overflow-hidden border cursor-grab active:cursor-grabbing select-none shrink-0 flex items-center justify-center transition-all duration-200 ${
            dragOver
              ? 'border-stroke-focus bg-[radial-gradient(ellipse_at_50%_30%,rgba(255,255,255,0.08)_0%,transparent_65%)] bg-surface'
              : 'border-stroke bg-[radial-gradient(ellipse_at_50%_30%,rgba(255,255,255,0.03)_0%,transparent_65%)] bg-surface'
          }`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files[0];
            if (file) handleSkinFile(file);
          }}
        >
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/35 backdrop-blur-sm z-2">
              <span className="inline-block w-[26px] h-[26px] border-[3px] border-white/15 border-t-silver rounded-full animate-spin" />
            </div>
          )}
          <SkinViewer3D
            ref={viewerRef}
            skinUrl={skinDisplayUrl}
            capeUrl={previewCapeUrl}
            capeFrameUrls={previewCapeFrames}
            wingModelUrl={equippedWing?.model_url || null}
            hatModelUrl={equippedHat?.model_url || null}
            petModelUrl={equippedPet?.model_url || null}
            petSoundUrl={equippedPet?.sound_url || null}
            slim={skinSource === 'microsoft' ? (skinVariant === 'slim') : null}
          />
          {dragOver && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/5 text-silver text-sm font-bold z-3 pointer-events-none">
              <UploadIcon size={26} />
              <span>{t('personalization.skin.dropSkin')}</span>
            </div>
          )}
        </div>

        {skinSource === 'solaris' ? (
          <div className="flex flex-col gap-3.5 min-w-0">
            <div className="bg-surface border border-stroke rounded-lg p-4 flex flex-col gap-3">
              <span className="text-[10.5px] font-bold tracking-widest text-ink-dim uppercase m-0">{t('personalization.skin.solarisSkin')}</span>
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-frost-soft border border-stroke-focus text-ink text-xs font-bold cursor-pointer transition-colors duration-150 hover:bg-white/20 hover:border-stroke-strong disabled:opacity-65 disabled:cursor-not-allowed ${uploading ? 'opacity-65 cursor-not-allowed' : ''}`}
                  onClick={() => !uploading && fileRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading
                    ? <><span className="inline-block w-3.5 h-3.5 border-2 border-white/15 border-t-silver rounded-full animate-spin shrink-0" /><span>{t('personalization.skin.uploading')}</span></>
                    : <><UploadIcon size={13} /><span>{t('personalization.skin.uploadSkin')}</span></>
                  }
                </button>

                {(user?.hd_skin_url || localSkinUrl) && (
                  <button
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-red-500/8 border border-red-500/22 text-red-400 text-xs font-bold cursor-pointer transition-colors duration-150 hover:bg-red-500/15 disabled:opacity-50 disabled:cursor-default"
                    onClick={handleResetSkin}
                    disabled={resetting || uploading}
                  >
                    {resetting ? <span className="inline-block w-3.5 h-3.5 border-2 border-white/15 border-t-silver rounded-full animate-spin shrink-0" /> : t('personalization.skin.reset')}
                  </button>
                )}
              </div>
              <p className="text-[11.5px] text-ink-dim leading-normal m-0">
                {t('personalization.skin.pngHint2mb')}
              </p>
            </div>

            {activeSolarisCape && (
              <div className="bg-surface border border-stroke rounded-lg p-4 flex flex-col gap-3">
                <span className="text-[10.5px] font-bold tracking-widest text-ink-dim uppercase m-0">{t('personalization.skin.preview')}</span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <ToggleSwitch
                    checked={showCape}
                    onChange={setShowCape}
                    label={t('personalization.skin.showCape')}
                  />
                </div>
              </div>
            )}

            <input
              ref={fileRef}
              type="file"
              accept="image/png"
              style={{ display: 'none' }}
              onChange={(e) => handleSkinFile(e.target.files?.[0])}
            />
          </div>
        ) : isMicrosoftLinked ? (
          <div className="flex flex-col gap-3.5 min-w-0">
            <div className="bg-surface border border-stroke rounded-lg p-4 flex flex-col gap-3">
              <span className="text-[10.5px] font-bold tracking-widest text-ink-dim uppercase m-0">{t('personalization.skin.skinModel')}</span>
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="flex bg-elevated rounded-md p-0.5 gap-0.5">
                  <button
                    className={`text-xs font-semibold px-3.5 py-1.5 rounded border-none cursor-pointer transition-colors duration-150 ${skinVariant === 'classic' ? 'bg-frost-soft text-ink' : 'bg-transparent text-ink-dim hover:text-ink-mid'}`}
                    onClick={() => setSkinVariant('classic')}
                  >{t('personalization.skin.classic')}</button>
                  <button
                    className={`text-xs font-semibold px-3.5 py-1.5 rounded border-none cursor-pointer transition-colors duration-150 ${skinVariant === 'slim' ? 'bg-frost-soft text-ink' : 'bg-transparent text-ink-dim hover:text-ink-mid'}`}
                    onClick={() => setSkinVariant('slim')}
                  >{t('personalization.skin.slim')}</button>
                </div>

                <button
                  className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-frost-soft border border-stroke-focus text-ink text-xs font-bold cursor-pointer transition-colors duration-150 hover:bg-white/20 hover:border-stroke-strong disabled:opacity-65 disabled:cursor-not-allowed ${uploading ? 'opacity-65 cursor-not-allowed' : ''}`}
                  onClick={() => !uploading && fileRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading
                    ? <><span className="inline-block w-3.5 h-3.5 border-2 border-white/15 border-t-silver rounded-full animate-spin shrink-0" /><span>{t('personalization.skin.uploading')}</span></>
                    : <><UploadIcon size={13} /><span>{t('personalization.skin.uploadSkin')}</span></>
                  }
                </button>
              </div>
              <p className="text-[11.5px] text-ink-dim leading-normal m-0">
                {t('personalization.skin.pngHint24kb')}
              </p>
            </div>

            {activeCape && (
              <div className="bg-surface border border-stroke rounded-lg p-4 flex flex-col gap-3">
                <span className="text-[10.5px] font-bold tracking-widest text-ink-dim uppercase m-0">{t('personalization.skin.preview')}</span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <ToggleSwitch
                    checked={showCape}
                    onChange={setShowCape}
                    label={t('personalization.skin.showCape')}
                  />
                </div>
              </div>
            )}

            <input
              ref={fileRef}
              type="file"
              accept="image/png"
              style={{ display: 'none' }}
              onChange={(e) => handleSkinFile(e.target.files?.[0])}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-2 p-4.5 rounded-lg bg-gradient-to-b from-white/4 to-transparent border border-stroke flex-1 min-w-0">
            <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/4 border border-stroke mb-0.5">
              <MicrosoftIcon size={20} />
            </div>
            <h3 className="text-sm font-bold text-ink m-0 font-display">{t('personalization.skin.origSkinChange')}</h3>
            <p className="text-xs leading-relaxed text-ink-dim m-0 mb-1.5 font-sans">
              {t('personalization.skin.origSkinDesc')}
            </p>
            <button
              className="inline-flex items-center justify-center gap-2 self-start bg-frost-soft border border-stroke-focus text-ink text-xs font-bold px-3.5 py-2 rounded-lg cursor-pointer transition-colors duration-150 hover:bg-white/20 hover:border-stroke-strong"
              onClick={() => openSettings({ tab: 'connectedAccounts' })}
            >
              <MicrosoftIcon size={14} />
              {t('personalization.skin.linkMsAccount')}
            </button>
          </div>
        )}
      </div>

      {skinSource === 'solaris' ? (
        solarisCatalog.length > 0 && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-bold text-ink-dim uppercase tracking-wider">{t('personalization.skin.solarisCapes')}</span>
              {solarisEquippedSlug && (
                <button
                  className="ml-auto inline-flex items-center gap-1 bg-red-500/8 border border-red-500/22 text-red-400 text-[11.5px] font-semibold px-2.5 py-1 rounded cursor-pointer transition-colors duration-150 hover:bg-red-500/15 disabled:opacity-50 disabled:cursor-default"
                  onClick={unequipSolarisCape}
                  disabled={!!equippingSolarisSlug}
                >
                  {equippingSolarisSlug === 'none' ? <span className="inline-block w-2.5 h-2.5 border-2 border-white/15 border-t-silver rounded-full animate-spin" /> : t('personalization.skin.remove')}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2.5 py-1.5 px-0.5 overflow-visible">
              <AnimatePresence>
                {solarisCatalog.map((cape) => {
                  const isActive    = solarisEquippedSlug === cape.slug;
                  const isEquipping = equippingSolarisSlug === cape.slug;
                  const capePreview = resolveCosmeticPreview(cape);
                  return (
                    <motion.button
                      key={cape.slug}
                      className={`w-[calc((100%-80px)/9)] min-w-0 flex flex-col items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-all duration-150 relative disabled:opacity-40 disabled:cursor-not-allowed ${isActive ? 'border-stroke-focus bg-frost-soft' : 'border-stroke bg-surface hover:border-stroke-strong hover:bg-white/2'}`}
                      onClick={() => !isActive && !equippingSolarisSlug && equipSolarisCape(cape.slug)}
                      disabled={!!equippingSolarisSlug}
                      data-tooltip={cape.display_name || cape.slug}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.16 }}
                      whileHover={!isActive && !equippingSolarisSlug ? { y: -2 } : {}}
                      whileTap={!isActive && !equippingSolarisSlug ? { scale: 0.97 } : {}}
                    >
                      <div className="w-full aspect-square rounded-md overflow-hidden flex items-center justify-center bg-elevated">
                        {isEquipping ? (
                          <span className="inline-block w-3.5 h-3.5 border-2 border-white/15 border-t-silver rounded-full animate-spin shrink-0" />
                        ) : capePreview ? (
                          <img className="w-full h-full object-contain [image-rendering:auto] p-1" src={capePreview} alt={cape.display_name || cape.slug} />
                        ) : (
                          <img
                            className="w-full h-full object-cover [image-rendering:pixelated]"
                            src={cape.texture_url}
                            alt={cape.display_name || cape.slug}
                            onError={(e) => { e.currentTarget.style.opacity = '0.4'; }}
                          />
                        )}
                      </div>
                      <span className={`text-[11.5px] font-semibold text-center max-w-full overflow-hidden text-ellipsis whitespace-nowrap leading-tight ${isActive ? 'text-ink' : 'text-ink-mid'}`}>{cape.display_name || cape.slug}</span>
                      {isActive && <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.4)]" />}
                    </motion.button>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        )
      ) : (
        isMicrosoftLinked ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-bold text-ink-dim uppercase tracking-wider">{t('personalization.skin.mojangCapes')}</span>
              {activeCape && (
                <button
                  className="ml-auto inline-flex items-center gap-1 bg-red-500/8 border border-red-500/22 text-red-400 text-[11.5px] font-semibold px-2.5 py-1 rounded cursor-pointer transition-colors duration-150 hover:bg-red-500/15 disabled:opacity-50 disabled:cursor-default"
                  onClick={unequipCape}
                  disabled={!!equippingCape}
                >
                  {equippingCape === 'none' ? <span className="inline-block w-2.5 h-2.5 border-2 border-white/15 border-t-silver rounded-full animate-spin" /> : t('personalization.skin.remove')}
                </button>
              )}
            </div>

            {loading ? (
              <div className="flex items-center gap-2 text-xs text-ink-dim py-2"><span className="inline-block w-3.5 h-3.5 border-2 border-white/15 border-t-silver rounded-full animate-spin shrink-0" />{t('personalization.skin.loading')}</div>
            ) : capes.length === 0 ? (
              <p className="text-xs text-ink-dim m-0 py-2">{t('personalization.skin.noMojangCapes')}</p>
            ) : (
              <div className="flex flex-wrap gap-2.5 py-1.5 px-0.5 overflow-visible">
                <AnimatePresence>
                  {capes.map((cape) => {
                    const isActive    = cape.state === 'ACTIVE';
                    const isEquipping = equippingCape === cape.id;
                    return (
                      <motion.button
                        key={cape.id}
                        className={`w-[calc((100%-80px)/9)] min-w-0 flex flex-col items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-all duration-150 relative disabled:opacity-40 disabled:cursor-not-allowed ${isActive ? 'border-stroke-focus bg-frost-soft' : 'border-stroke bg-surface hover:border-stroke-strong hover:bg-white/2'}`}
                        onClick={() => !isActive && !isEquipping && !equippingCape && equipCape(cape.id)}
                        disabled={!!equippingCape}
                        data-tooltip={cape.alias || cape.id}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ duration: 0.16 }}
                        whileHover={!isActive && !equippingCape ? { y: -2 } : {}}
                        whileTap={!isActive && !equippingCape ? { scale: 0.97 } : {}}
                      >
                        <div className="w-full aspect-square rounded-md overflow-hidden flex items-center justify-center bg-elevated">
                          {isEquipping ? (
                            <span className="inline-block w-3.5 h-3.5 border-2 border-white/15 border-t-silver rounded-full animate-spin shrink-0" />
                          ) : !imgErrors[cape.id] ? (
                            <img
                              className="w-full h-full object-cover [image-rendering:pixelated]"
                              src={getCapePreviewUrl(cape.id, cape.alias) || generateCapePlaceholder(cape.alias)}
                              alt={cape.alias || 'Cape'}
                              onError={() => setImgErrors((p) => ({ ...p, [cape.id]: true }))}
                            />
                          ) : (
                            <img
                              className="w-full h-full object-cover [image-rendering:pixelated]"
                              src={generateCapePlaceholder(cape.alias)}
                              alt={cape.alias || 'Cape'}
                              style={{ opacity: 0.7 }}
                            />
                          )}
                        </div>
                        <span className={`text-[11.5px] font-semibold text-center max-w-full overflow-hidden text-ellipsis whitespace-nowrap leading-tight ${isActive ? 'text-ink' : 'text-ink-mid'}`}>{cape.alias || t('personalization.skin.capeFallback')}</span>
                        {isActive && <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.4)]" />}
                      </motion.button>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-bold text-ink-dim uppercase tracking-wider font-sans">{t('personalization.skin.mojangCapes')}</span>
            </div>
            <div className="flex flex-col gap-2 p-4.5 rounded-lg bg-gradient-to-b from-white/4 to-transparent border border-stroke flex-1 min-w-0">
              <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/4 border border-stroke mb-0.5">
                <MicrosoftIcon size={20} />
              </div>
              <h3 className="text-sm font-bold text-ink m-0 font-display">{t('personalization.skin.origCapes')}</h3>
              <p className="text-xs leading-relaxed text-ink-dim m-0 mb-1.5 font-sans">
                {t('personalization.skin.origCapesDesc')}
              </p>
              <button
                className="inline-flex items-center justify-center gap-2 self-start bg-frost-soft border border-stroke-focus text-ink text-xs font-bold px-3.5 py-2 rounded-lg cursor-pointer transition-colors duration-150 hover:bg-white/20 hover:border-stroke-strong"
                onClick={() => openSettings({ tab: 'connectedAccounts' })}
              >
                <MicrosoftIcon size={14} />
                {t('personalization.skin.linkMsAccount')}
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
}

const PAGE_TABS = [
  { id: 'skin',     labelKey: 'personalization.tabs.skin' },
  { id: 'wardrobe', labelKey: 'personalization.tabs.wardrobe' },
  { id: 'store',    labelKey: 'personalization.tabs.store' },
];

export default function PersonalizationPage() {
  const t = useT();
  const pageTab = useUI((s) => s.personalizationTab);
  const setPageTab = useUI((s) => s.setPersonalizationTab);

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden bg-canvas">
      {}
      <div className="flex gap-1 pt-3 px-6 pb-0 bg-transparent shrink-0">
        {PAGE_TABS.map((tab) => (
          <button
            key={tab.id}
            className={`px-4 py-2 bg-transparent border border-transparent text-ink-dim text-[12.5px] font-bold uppercase tracking-wider cursor-pointer rounded-t-lg transition-colors duration-150 hover:text-ink ${pageTab === tab.id ? 'text-ink border-stroke border-b-transparent bg-surface' : ''}`}
            onClick={() => setPageTab(tab.id)}
          >
            {t(tab.labelKey)}
          </button>
        ))}
      </div>

      {}
      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {pageTab === 'skin' && (
            <motion.div
              key="skin"
              className="absolute inset-0 overflow-hidden flex flex-col min-h-0"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.18 }}
            >
              <SkinTab />
            </motion.div>
          )}
          {pageTab === 'wardrobe' && (
            <motion.div
              key="wardrobe"
              className="absolute inset-0 overflow-hidden flex flex-col min-h-0"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.18 }}
            >
              <WardrobeTab onGoToStore={() => setPageTab('store')} />
            </motion.div>
          )}
          {pageTab === 'store' && (
            <motion.div
              key="store"
              className="absolute inset-0 overflow-hidden flex flex-col min-h-0"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.18 }}
            >
              <CosmeticsStore />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
