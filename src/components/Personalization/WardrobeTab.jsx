import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getWardrobe, equipCosmetic, listCosmeticCatalog } from '../../lib/api/cosmetics';
import { useAuth } from '../../store/useAuth';
import { useUI } from '../../store/useUI';
import { useGameProfiles } from '../../store/useGameProfiles';
import { buildSkinUrl } from '../../lib/skinUrl';
import SkinViewer3D from './SkinViewer3D';
import Wing3DPreview from './Wing3DPreview';
import AnimPreview from './AnimPreview';
import ProfileCosmeticSwatch from './ProfileCosmeticSwatch';
import Avatar from '../common/Avatar';
import { frameStyle, backgroundStyle, colorpackAccents } from '../../lib/profileCosmetics';
import { getCosmeticPreview, resolveCosmeticPreview } from '../../lib/cosmeticPreviews';
import { useT } from '../../i18n';

const ANIM_SUBTABS = [
  { id: 'join_anim',  labelKey: 'personalization.wardrobe.sub.join' },
  { id: 'leave_anim', labelKey: 'personalization.wardrobe.sub.leave' },
  { id: 'kill_anim',  labelKey: 'personalization.wardrobe.sub.kill' },
  { id: 'death_anim', labelKey: 'personalization.wardrobe.sub.death' },
];
const ANIM_KINDS = ANIM_SUBTABS.map((s) => s.id);
const isAnimKind = (k) => ANIM_KINDS.includes(k);

const PROFILE_SUBTABS = [
  { id: 'frame',      labelKey: 'personalization.wardrobe.sub.frame' },
  { id: 'background', labelKey: 'personalization.wardrobe.sub.background' },
  { id: 'colorpack',  labelKey: 'personalization.wardrobe.sub.colorpack' },
];
const PROFILE_KINDS = PROFILE_SUBTABS.map((s) => s.id);
const isProfileKind = (k) => PROFILE_KINDS.includes(k);

const KIND_TABS = [
  { id: 'cape',    labelKey: 'personalization.wardrobe.kinds.cape' },
  { id: 'hat',     labelKey: 'personalization.wardrobe.kinds.hat' },
  { id: 'wing',    labelKey: 'personalization.wardrobe.kinds.wing' },
  { id: 'pet',     labelKey: 'personalization.wardrobe.kinds.pet' },
  { id: 'effect',  labelKey: 'personalization.wardrobe.kinds.effect' },
  { id: 'emote',   labelKey: 'personalization.wardrobe.kinds.emote' },
  { id: 'anim',    labelKey: 'personalization.wardrobe.kinds.anim', kinds: ANIM_KINDS, subtabs: ANIM_SUBTABS },
  { id: 'profile', labelKey: 'personalization.wardrobe.kinds.profile', kinds: PROFILE_KINDS, subtabs: PROFILE_SUBTABS },
];

function ProfileCardPreview({ user, frame, background, colorpack }) {
  const t = useT();
  const { accent } = colorpackAccents(colorpack?.style);
  const hasColorpack = !!colorpack;
  return (
    <div className="w-full max-w-[250px] rounded-xl border border-stroke overflow-hidden bg-surface">
      {}
      <div
        className="h-[64px] w-full"
        style={background ? backgroundStyle(background.style) : { background: 'linear-gradient(135deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02))' }}
      />
      <div className="px-3.5 pb-3.5 -mt-[26px] flex flex-col gap-1.5">
        <div
          className="w-[52px] h-[52px] rounded-[16px] border-[3px] border-surface bg-surface"
          style={frame ? { ...frameStyle(frame.style), borderRadius: 16 } : undefined}
        >
          <Avatar src={user?.avatar_url} username={user?.username} size={46} />
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="text-[13.5px] font-bold truncate"
            style={hasColorpack ? { color: accent } : undefined}
          >
            {user?.display_name || user?.username || t('personalization.wardrobe.player')}
          </span>
          {frame?.style?.level && (
            <span
              className="text-[9px] font-extrabold tracking-wider px-1.5 py-0.5 rounded-full border whitespace-nowrap"
              style={{ color: frame.style.glow || '#ff7a2b', borderColor: frame.style.glow || '#ff7a2b' }}
            >
              SV {frame.style.level}
            </span>
          )}
        </div>
        <span className="text-[11px] text-ink-faint truncate">@{user?.username || 'kullanici'}</span>
        <div
          className="h-px w-full mt-1"
          style={hasColorpack
            ? { background: `linear-gradient(90deg, ${accent}, ${colorpackAccents(colorpack?.style).accent2})` }
            : { background: 'rgba(255,255,255,0.08)' }}
        />
        <span className="text-[10px] text-ink-dim leading-relaxed">
          {t('personalization.wardrobe.profileCardHint')}
        </span>
      </div>
    </div>
  );
}

export default function WardrobeTab({ onGoToStore }) {
  const t = useT();
  const addToast = useUI((s) => s.addToast);
  const { user } = useAuth();

  const [wardrobe, setWardrobe] = useState(null);
  const [catalogIndex, setCatalogIndex] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedKind, setSelectedKind] = useState('cape');
  const [equipping, setEquipping] = useState(null);
  const viewerRef = useRef(null);

  const activeNickname = useGameProfiles((s) => s.activeNickname);
  const profiles       = useGameProfiles((s) => s.profiles);

  const userSkinUrl = useMemo(() => {
    const activeProfile = profiles.find((p) => p.nickname === activeNickname);
    let resolvedUuid = null;
    let resolvedUsername = null;
    let resolvedFallback = activeNickname;

    if (activeProfile) {
      if (activeProfile.isPremium) {
        resolvedUuid = activeProfile.mcUuid || user?.minecraft_uuid;
        resolvedUsername = activeProfile.nickname;
      } else {
        resolvedFallback = activeProfile.nickname;
      }
    } else if (activeNickname) {
      if (user?.minecraft_linked && activeNickname === user?.minecraft_username) {
        resolvedUuid = user?.minecraft_uuid;
        resolvedUsername = user?.minecraft_username;
      } else {
        resolvedFallback = activeNickname;
      }
    }

    return user?.hd_skin_url || buildSkinUrl({
      uuid: resolvedUuid,
      username: resolvedUsername,
      fallbackUsername: resolvedFallback,
    });
  }, [user?.hd_skin_url, user?.minecraft_uuid, user?.minecraft_username, user?.minecraft_linked, activeNickname, profiles]);

  const [userSlim, setUserSlim] = useState(false);
  useEffect(() => {
    if (!userSkinUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        
        const pixel = ctx.getImageData(54, 20, 1, 1).data;
        setUserSlim(pixel[3] === 0); 
      } catch {
        setUserSlim(false);
      }
    };
    img.onerror = () => setUserSlim(false);
    img.src = userSkinUrl;
  }, [userSkinUrl]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([getWardrobe(), listCosmeticCatalog()])
      .then(([wd, cat]) => {
        if (cancelled) return;
        setWardrobe(wd);
        const idx = {};
        for (const c of cat) idx[c.slug] = c;
        setCatalogIndex(idx);
        setLoading(false);
      })
      .catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const items = useMemo(() => {
    const owned = wardrobe?.by_kind?.[selectedKind] ?? [];
    return owned.map(it => ({ ...it, ...(catalogIndex[it.slug] || {}) }));
  }, [wardrobe, selectedKind, catalogIndex]);

  const equipped = wardrobe?.equipped ?? {};
  const equippedCapeSlug = equipped.cape;
  const equippedCapeUrl = equippedCapeSlug ? catalogIndex[equippedCapeSlug]?.texture_url : null;
  const equippedCapeFrames = equippedCapeSlug && catalogIndex[equippedCapeSlug]?.animation_urls?.length > 1
    ? catalogIndex[equippedCapeSlug].animation_urls
    : null;
  const equippedCapeName = equippedCapeSlug
    ? (catalogIndex[equippedCapeSlug]?.display_name || equippedCapeSlug)
    : null;

  const handleEquip = async (kind, slug) => {
    if (equipping) return;
    setEquipping(slug);
    const prev = equipped[kind];
    setWardrobe(w => w ? { ...w, equipped: { ...w.equipped, [kind]: slug } } : w);
    try {
      await equipCosmetic(kind, slug);
      addToast({ type: 'success', message: t('personalization.wardrobe.equippedToast') });
    } catch {
      setWardrobe(w => w ? { ...w, equipped: { ...w.equipped, [kind]: prev } } : w);
      addToast({ type: 'error', message: t('personalization.wardrobe.equipFailed') });
    } finally {
      setEquipping(null);
    }
  };

  const handleUnequip = async (kind) => {
    if (equipping) return;
    setEquipping('unequip');
    const prev = equipped[kind];
    setWardrobe(w => w ? { ...w, equipped: { ...w.equipped, [kind]: null } } : w);
    try {
      await equipCosmetic(kind, null);
      addToast({ type: 'success', message: t('personalization.wardrobe.removedToast') });
    } catch {
      setWardrobe(w => w ? { ...w, equipped: { ...w.equipped, [kind]: prev } } : w);
      addToast({ type: 'error', message: t('personalization.wardrobe.removeFailed') });
    } finally {
      setEquipping(null);
    }
  };

  const removeLabel = (kind) => t(`personalization.wardrobe.remove.${kind}`);

  const equippedWingModel = equipped.wing ? catalogIndex[equipped.wing]?.model_url : null;
  const equippedHatModel  = equipped.hat  ? catalogIndex[equipped.hat]?.model_url  : null;
  const equippedPetModel  = equipped.pet  ? catalogIndex[equipped.pet]?.model_url  : null;
  const equippedPetSound  = equipped.pet  ? catalogIndex[equipped.pet]?.sound_url  : null;

  const animSelected = isAnimKind(selectedKind);
  const selectedAnimItem = animSelected
    ? (items.find((it) => it.slug === equipped[selectedKind]) || items[0] || null)
    : null;
  const selectedAnimSub = ANIM_SUBTABS.find((s) => s.id === selectedKind);
  const selectedAnimLabel = selectedAnimSub ? t(selectedAnimSub.labelKey) : '';

  const profileSelected = isProfileKind(selectedKind);
  const equippedProfile = {
    frame:      equipped.frame      ? catalogIndex[equipped.frame]      : null,
    background: equipped.background ? catalogIndex[equipped.background] : null,
    colorpack:  equipped.colorpack  ? catalogIndex[equipped.colorpack]  : null,
  };
  const profileStyleOf = (row) => row ? { ...row, style: row.flags?.style || {} } : null;
  const selectedProfileSub = PROFILE_SUBTABS.find((s) => s.id === selectedKind);
  const selectedProfileLabel = selectedProfileSub ? t(selectedProfileSub.labelKey) : '';
  const equippedProfileName = equipped[selectedKind]
    ? (catalogIndex[equipped[selectedKind]]?.display_name || equipped[selectedKind])
    : null;

  const activeGroup = KIND_TABS.find((k) => k.kinds?.includes(selectedKind)) || null;

  return (
    <div className="flex flex-1 min-h-0 bg-transparent text-ink overflow-hidden font-sans">
      {}
      <div className="w-[320px] shrink-0 flex flex-col gap-3.5 border-r border-stroke p-[22px_20px]">
        <div className="relative flex-1 min-h-0 flex items-center justify-center bg-[radial-gradient(ellipse_at_50%_30%,rgba(255,255,255,0.03)_0%,transparent_65%)] bg-surface border border-stroke rounded-lg p-2 overflow-hidden">
          {profileSelected ? (
            <ProfileCardPreview
              user={user}
              frame={profileStyleOf(equippedProfile.frame)}
              background={profileStyleOf(equippedProfile.background)}
              colorpack={profileStyleOf(equippedProfile.colorpack)}
            />
          ) : animSelected ? (
            selectedAnimItem ? (
              <AnimPreview
                key={selectedAnimItem.slug}
                item={selectedAnimItem}
                userSkinUrl={userSkinUrl}
                size={280}
              />
            ) : (
              <div className="p-[60px_20px] text-center text-ink-dim text-[13px] flex flex-col items-center gap-3" style={{ height: '100%' }}>
                <p>{t('personalization.wardrobe.noAnimInCategory')}</p>
              </div>
            )
          ) : (
            <SkinViewer3D
              ref={viewerRef}
              skinUrl={userSkinUrl}
              capeUrl={equippedCapeUrl}
              capeFrameUrls={equippedCapeFrames}
              wingModelUrl={equippedWingModel}
              hatModelUrl={equippedHatModel}
              petModelUrl={equippedPetModel}
              petSoundUrl={equippedPetSound}
              slim={userSlim}
            />
          )}
        </div>
        <div className="p-[12px_14px] rounded-lg bg-surface border border-stroke">
          {profileSelected ? (
            <>
              <span className="text-[10.5px] text-ink-dim uppercase tracking-wider font-bold">{t('personalization.wardrobe.equippedKind', { kind: selectedProfileLabel })}</span>
              <span className="block text-[13px] font-bold text-ink mt-1">{equippedProfileName || t('personalization.wardrobe.none')}</span>
            </>
          ) : animSelected ? (
            <>
              <span className="text-[10.5px] text-ink-dim uppercase tracking-wider font-bold">{t('personalization.wardrobe.animOf', { kind: selectedAnimLabel })}</span>
              <span className="block text-[13px] font-bold text-ink mt-1">
                {selectedAnimItem?.display_name || selectedAnimItem?.slug || t('personalization.wardrobe.none')}
              </span>
            </>
          ) : (
            <>
              <span className="text-[10.5px] text-ink-dim uppercase tracking-wider font-bold">{t('personalization.wardrobe.currentCape')}</span>
              <span className="block text-[13px] font-bold text-ink mt-1">{equippedCapeName || t('personalization.wardrobe.none')}</span>
            </>
          )}
        </div>
      </div>

      {}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <div className="flex gap-1 flex-wrap p-[18px_24px_14px] shrink-0">
          {KIND_TABS.map((k) => {
            const count = k.kinds
              ? k.kinds.reduce((n, id) => n + (wardrobe?.by_kind?.[id]?.length ?? 0), 0)
              : (wardrobe?.by_kind?.[k.id]?.length ?? 0);
            const active = k.kinds ? k.kinds.includes(selectedKind) : selectedKind === k.id;
            return (
              <button
                key={k.id}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12.5px] font-semibold font-sans cursor-pointer transition-colors duration-130 ${active ? 'bg-frost-soft text-ink border-stroke-focus' : 'border-stroke bg-transparent text-ink-dim hover:bg-white/4 hover:text-ink'}`}
                onClick={() => setSelectedKind(k.kinds ? k.kinds[0] : k.id)}
              >
                {t(k.labelKey)}
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full bg-black/30 font-bold tabular-nums ${active ? 'bg-white/10 text-ink' : 'text-ink-dim'}`}>{count}</span>
              </button>
            );
          })}
        </div>

        {activeGroup && (
          <div className="flex gap-1 flex-wrap p-[0_24px_12px] shrink-0">
            {activeGroup.subtabs.map((sub) => {
              const count = wardrobe?.by_kind?.[sub.id]?.length ?? 0;
              const active = selectedKind === sub.id;
              return (
                <button
                  key={sub.id}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-[11.5px] font-semibold font-sans cursor-pointer transition-colors duration-120 ${active ? 'bg-frost-soft text-ink border-stroke-focus' : 'border-transparent bg-white/3 text-ink-dim hover:bg-white/6 hover:text-ink'}`}
                  onClick={() => setSelectedKind(sub.id)}
                >
                  {t(sub.labelKey)}
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full bg-black/30 font-bold tabular-nums ${active ? 'bg-white/10 text-ink' : 'text-ink-dim'}`}>{count}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-[6px_24px_24px] min-h-0">
          {loading ? (
            <div className="p-[60px_20px] text-center text-ink-dim text-[13px] flex flex-col items-center gap-3">{t('personalization.wardrobe.loading')}</div>
          ) : items.length === 0 ? (
            <div className="p-[60px_20px] text-center text-ink-dim text-[13px] flex flex-col items-center gap-3">
              {profileSelected ? (
                <p className="max-w-[420px]">{t('personalization.wardrobe.noProfileCosmetics')}</p>
              ) : (
                <>
                  <p>{t('personalization.wardrobe.noCosmetics')}</p>
                  <button className="inline-flex items-center gap-1.5 p-[9px_16px] rounded-lg border border-stroke-focus bg-frost-soft text-ink text-[12.5px] font-bold cursor-pointer transition-colors duration-150 hover:bg-white/20" onClick={onGoToStore}>
                    {t('personalization.wardrobe.goToStore')}
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className={`grid gap-2.5 ${animSelected ? 'grid-cols-[repeat(auto-fill,minmax(185px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(150px,1fr))]'}`}>
              <AnimatePresence>
                {items.map((item) => {
                  const isEquipped = equipped[selectedKind] === item.slug;
                  const isBusy = equipping === item.slug;
                  const preview = resolveCosmeticPreview(item);
                  return (
                    <motion.button
                      key={item.slug}
                      className={`relative flex flex-col gap-1.5 p-2.5 rounded-lg border transition-colors duration-130 text-left color-inherit font-sans cursor-pointer ${isEquipped ? 'border-green-500/50 bg-green-500/6 cursor-default' : 'border-stroke bg-surface hover:border-stroke-strong hover:bg-white/3'}`}
                      onClick={() => !isEquipped && handleEquip(selectedKind, item.slug)}
                      disabled={!!equipping}
                      data-tooltip={item.display_name || item.slug}
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.12 }}
                      whileHover={!isEquipped ? { y: -2 } : {}}
                      whileTap={!isEquipped ? { scale: 0.97 } : {}}
                    >
                      {isEquipped && (
                        <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-green-500/85 text-white text-[9px] font-extrabold tracking-wider z-1">
                          {t('personalization.wardrobe.equippedBadge')}
                        </span>
                      )}
                      <div className="relative w-full aspect-square rounded bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.025)_0%,transparent_80%)] bg-elevated overflow-hidden flex items-center justify-center">
                        {isProfileKind(selectedKind) ? (
                          <ProfileCosmeticSwatch kind={selectedKind} style={item.flags?.style} />
                        ) : preview ? (
                          <img className="max-w-full max-h-full object-contain [image-rendering:auto] [filter:drop-shadow(0_6px_14px_rgba(0,0,0,0.45))]" src={preview} alt="" />
                        ) : (selectedKind === 'wing' || selectedKind === 'pet') && item.model_url ? (
                          <Wing3DPreview
                            modelUrl={item.model_url}
                            textureUrl={item.texture_url}
                            hoverToRotate
                            size={140}
                          />
                        ) : item.texture_url ? (
                          <img className="max-w-[82%] max-h-[82%] [image-rendering:pixelated]" src={item.texture_url} alt="" onError={(e) => e.target.style.opacity = 0.4} />
                        ) : null}
                        {isBusy && <span className="absolute inset-0 flex items-center justify-center bg-black/55 backdrop-blur-[2px]"><span className="inline-block w-3.5 h-3.5 border-2 border-white/15 border-t-silver rounded-full animate-spin shrink-0" /></span>}
                      </div>
                      <span className="text-xs font-semibold text-ink-mid whitespace-nowrap overflow-hidden text-ellipsis">{item.display_name || item.slug}</span>
                    </motion.button>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>

        {}
        {equipped[selectedKind] && (
          <div className="shrink-0 flex justify-end p-[12px_24px_16px] border-t border-stroke">
            <button
              className="p-[9px_18px] rounded-lg border border-red-500/40 bg-red-500/12 text-red-400 text-xs font-bold cursor-pointer transition-all duration-140 hover:bg-red-500/20 hover:border-red-500/60 active:scale-97 disabled:opacity-50 disabled:cursor-default"
              onClick={() => handleUnequip(selectedKind)}
              disabled={!!equipping}
            >
              {equipping === 'unequip' ? t('personalization.wardrobe.removing') : removeLabel(selectedKind)}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
