import { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import * as THREE from 'three';
import {
  SkinViewer, PlayerAnimation,
  IdleAnimation, WalkingAnimation, WaveAnimation,
} from 'skinview3d';
import {
  buildBbmodelGroup, parseBbmodel, buildNode, createBbmodelMaterial, nodeCentreX,
  buildAnimatedModel, pickIdleAnimation, applyAnimation,
} from '../../lib/bbmodel';
import { DEFAULT_STEVE_SKIN_URL } from '../../lib/skinUrl';

const WING_ATTACH = { x: -0.5, y: 0.88, z: 0.22 };
const WING_SPINE = 0.5;     
const WING_X_OFFSET = 0.24; 
const WING_FLAP_MIN = 22.5; 
const WING_FLAP_AMP = 25;   
const WING_FLAP_SPEED = 0.8; 

const HAT_SCALE = 0.625;
const HAT_TRANSLATE = [-0.5, 0.1, -0.5];

const PET_POS = [9, 9.5, 4];
const PET_SCALE = 8.5;
const PET_SOUND_AMBIENT_MS = 17000; 
const PET_SOUND_VOLUME = 0.15;

const BODY_NECK_Y = 6;  

function makeMcWrapper(neckY = 0) {
  const g = new THREE.Group();
  g.position.set(0, neckY, 0);
  g.rotation.x = Math.PI; 
  g.scale.setScalar(16);  
  return g;
}

class LookAroundAnim extends PlayerAnimation {
  animate(player) {
    player.skin.head.rotation.y = Math.sin(this.progress * Math.PI * 2) * 0.6;
    
  }
}

class CapeGlanceAnim extends PlayerAnimation {
  animate(player) {
    const t = Math.sin(this.progress * Math.PI);
    player.skin.head.rotation.y  = -t * 0.85;
    player.skin.body.rotation.y  = -t * 0.28;
  }
}

class SpinAnim extends PlayerAnimation {
  animate(player) {
    player.skin.body.rotation.y = this.progress * Math.PI * 4;
  }
}

class NodAnim extends PlayerAnimation {
  animate(player) {
    player.skin.head.rotation.y = Math.sin(this.progress * Math.PI * 3) * 0.45;
  }
}

class ShakeAnim extends PlayerAnimation {
  animate(player) {
    player.skin.head.rotation.y = Math.sin(this.progress * Math.PI * 8) * 0.25;
  }
}

const POOL = [
  () => Object.assign(new IdleAnimation(),    { speed: 0.5 }),
  () => Object.assign(new IdleAnimation(),    { speed: 0.5 }),
  () => Object.assign(new IdleAnimation(),    { speed: 0.5 }),
  () => Object.assign(new LookAroundAnim(),   { speed: 0.32 }),
  () => Object.assign(new WaveAnimation(),    { speed: 0.42 }),
  () => Object.assign(new WalkingAnimation(), { speed: 0.55 }),
  () => Object.assign(new SpinAnim(),         { speed: 0.35 }),
  () => Object.assign(new NodAnim(),          { speed: 0.38 }),
  () => Object.assign(new ShakeAnim(),        { speed: 0.45 }),
];

export const VIEWER_W = 260;
export const VIEWER_H = 310;

async function loadSkinBlob(viewer, url, slimOverride) {
  if (!viewer) return;
  if (!url) { viewer.resetSkin(); return; }

  if (url.startsWith('blob:') || url.startsWith('data:')) {
    let model = 'default';
    if (slimOverride === true) {
      model = 'slim';
    } else if (slimOverride === false) {
      model = 'default';
    } else {
      
      try {
        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = url;
        });
        const w = img.width;
        const h = img.height;
        if (h === w) {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          const testX = Math.floor((54 * w) / 64);
          const testY = Math.floor((20 * w) / 64);
          const pixel = ctx.getImageData(testX, testY, 1, 1).data;
          if (pixel[3] === 0) {
            model = 'slim';
          }
        }
      } catch (e) {
        console.warn('[Skin] Auto-detect model failed, defaulting to classic:', e);
      }
    }
    try {
      await viewer.loadSkin(url, { model });
    } catch (err) {
      console.warn('[Skin] failed to load direct local URL, falling back to local Steve:', url, err);
      try {
        await viewer.loadSkin(DEFAULT_STEVE_SKIN_URL, { model: 'default' });
      } catch (err2) {
        console.error('[Skin] local Steve fallback failed:', err2);
      }
    }
    return;
  }

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);

    let model = 'default';
    if (slimOverride === true) {
      model = 'slim';
    } else if (slimOverride === false) {
      model = 'default';
    } else {
      
      try {
        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = blobUrl;
        });
        const w = img.width;
        const h = img.height;
        if (h === w) {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          const testX = Math.floor((54 * w) / 64);
          const testY = Math.floor((20 * w) / 64);
          const pixel = ctx.getImageData(testX, testY, 1, 1).data;
          if (pixel[3] === 0) {
            model = 'slim';
          }
        }
      } catch (e) {
        console.warn('[Skin] Auto-detect model failed, defaulting to classic:', e);
      }
    }

    await viewer.loadSkin(blobUrl, { model });
    
    setTimeout(() => {
      try { URL.revokeObjectURL(blobUrl); } catch (e) {}
    }, 1000);
  } catch (err) {
    console.warn('[Skin] blob load failed, falling back to direct URL:', url, err);
    try {
      await viewer.loadSkin(url, { model: slimOverride === true ? 'slim' : 'default' });
    } catch (err2) {
      console.warn('[Skin] both blob fetch and direct load failed, falling back to local Steve:', err2);
      try {
        await viewer.loadSkin(DEFAULT_STEVE_SKIN_URL, { model: 'default' });
      } catch (err3) {
        console.error('[Skin] local Steve fallback failed:', err3);
      }
    }
  }
}

async function loadCapeBitmap(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buffer = await res.arrayBuffer();
  const sig = new Uint8Array(buffer);
  const isWebP = sig[0] === 0x52 && sig[1] === 0x49 && sig[8] === 0x57 && sig[9] === 0x45;
  const mime = isWebP ? 'image/webp' : 'image/png';
  return createImageBitmap(new Blob([buffer], { type: mime }));
}

const CAPE_FRAME_MS = 50; 

function stopCape(ref) {
  const a = ref.current;
  if (!a) return;
  if (a.timer) clearInterval(a.timer);
  if (a.bitmaps) for (const b of a.bitmaps) b.close?.();
  ref.current = null;
}

function showFrame(viewer, bitmap) {
  try { viewer.loadCape(bitmap, { backEquipment: 'cape' }); }
  catch (e) { console.warn('[Cape] unsupported cape size, skipped frame:', e?.message); }
}

async function applyCape(viewer, ref, urls, token) {
  const player = viewer?.playerObject;
  if (!player) return;
  stopCape(ref);

  const list = (Array.isArray(urls) ? urls : [urls]).filter(Boolean);
  if (list.length === 0) { try { viewer.resetCape(); } catch {  } return; }

  let bitmaps;
  try { bitmaps = await Promise.all(list.map(loadCapeBitmap)); }
  catch (e) { console.error('[Cape] load failed:', list, e); return; }
  if (token?.cancelled) { for (const b of bitmaps) b.close?.(); return; }

  if (player.cape?.cape) player.cape.cape.visible = true;
  showFrame(viewer, bitmaps[0]);

  if (bitmaps.length > 1) {
    let i = 0;
    const timer = setInterval(() => {
      i = (i + 1) % bitmaps.length;
      showFrame(viewer, bitmaps[i]);
    }, CAPE_FRAME_MS);
    ref.current = { timer, bitmaps };
  } else {
    ref.current = { bitmaps };
  }
}

const D2R = (d) => THREE.MathUtils.degToRad(d || 0);

function disposeAttachment(ref) {
  const a = ref.current;
  if (!a) return;
  a.group?.parent?.remove(a.group);
  a.group?.traverse?.((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { m.map?.dispose?.(); m.dispose?.(); }
    }
  });
  a.dispose?.();
  ref.current = null;
}

async function attachHat(token, viewer, ref, modelUrl) {
  disposeAttachment(ref);
  const player = viewer?.playerObject;
  if (!player || !modelUrl) return;
  let json;
  try { json = await fetch(modelUrl).then((r) => r.json()); } catch { return; }
  if (token.cancelled) return;

  const { group: mcRoot, dispose } = buildBbmodelGroup(json, { mcSpace: true });

  const wrapper = makeMcWrapper(0); 
  const scaleG = new THREE.Group();
  scaleG.scale.setScalar(HAT_SCALE);
  const transG = new THREE.Group();
  transG.position.set(HAT_TRANSLATE[0], HAT_TRANSLATE[1], HAT_TRANSLATE[2]);
  transG.add(mcRoot);
  scaleG.add(transG);
  wrapper.add(scaleG);

  player.skin.head.add(wrapper);
  ref.current = { group: wrapper, dispose };
}

async function attachWing(token, viewer, ref, modelUrl) {
  disposeAttachment(ref);
  const player = viewer?.playerObject;
  if (!player || !modelUrl) return;
  let json;
  try { json = await fetch(modelUrl).then((r) => r.json()); } catch { return; }
  if (token.cancelled) return;

  const parsed = parseBbmodel(json);
  const { material, dispose: disposeMaterial } = createBbmodelMaterial(parsed.textureSrc);

  const wrapper = makeMcWrapper(BODY_NECK_Y); 
  const attachG = new THREE.Group();
  attachG.position.set(WING_ATTACH.x, WING_ATTACH.y, WING_ATTACH.z);
  wrapper.add(attachG);

  const geometries = [];
  const panels = [];
  for (const node of parsed.roots) {
    const isLeft = nodeCentreX(node) > 8;
    const xShift = isLeft ? WING_X_OFFSET : -WING_X_OFFSET;
    
    const pivot = new THREE.Group();
    pivot.position.set(WING_SPINE + xShift, 0, 0);
    const inner = new THREE.Group();
    inner.position.set(-WING_SPINE, 0, 0);
    const nodeObj = buildNode(node, material, parsed.texW, parsed.texH);
    nodeObj.traverse((o) => { if (o.geometry) geometries.push(o.geometry); });
    inner.add(nodeObj);
    pivot.add(inner);
    attachG.add(pivot);
    panels.push({ pivot, isLeft });
  }

  player.skin.body.add(wrapper);
  ref.current = {
    group: wrapper,
    panels,
    dispose() {
      disposeMaterial();
      for (const g of geometries) g.dispose();
    },
  };
}

function updateWings(ref, elapsedSec) {
  const a = ref.current;
  if (!a?.panels) return;
  const openness = (1 - Math.cos(elapsedSec * WING_FLAP_SPEED)) * 0.5;
  const sweepBack = WING_FLAP_MIN + openness * WING_FLAP_AMP;
  for (const p of a.panels) {
    p.pivot.rotation.y = D2R(p.isLeft ? -sweepBack : sweepBack);
  }
}

async function attachPet(token, viewer, ref, modelUrl) {
  disposeAttachment(ref);
  const player = viewer?.playerObject;
  if (!player || !modelUrl) return;
  let json;
  try { json = await fetch(modelUrl).then((r) => r.json()); } catch { return; }
  if (token.cancelled) return;

  const { group, boneMap, animations, dispose } = buildAnimatedModel(json);
  const anim = pickIdleAnimation(animations);

  const face = new THREE.Group();
  face.rotation.y = Math.PI;
  face.add(group);

  applyAnimation(anim, boneMap, 0);
  face.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(face);
  const center = new THREE.Vector3();
  if (!box.isEmpty()) box.getCenter(center);
  const recenter = new THREE.Group();
  recenter.position.copy(center).multiplyScalar(-1);
  recenter.add(face);

  const holder = new THREE.Group();
  holder.scale.setScalar(PET_SCALE);
  holder.position.set(PET_POS[0], PET_POS[1], PET_POS[2]);
  holder.add(recenter);
  player.skin.body.add(holder);

  ref.current = { group: holder, dispose, boneMap, anim, startTime: performance.now() };
}

function updatePet(ref, nowMs) {
  const a = ref.current;
  if (!a?.boneMap) return;
  const t = (nowMs - a.startTime) / 1000;
  applyAnimation(a.anim, a.boneMap, t);
  a.group.position.y = PET_POS[1] + Math.sin(t * 1.6) * 1.4;
}

function stopPetSound(ref) {
  const a = ref.current;
  if (!a) return;
  if (a.interval) clearInterval(a.interval);
  try { a.audio?.pause?.(); } catch {  }
  ref.current = null;
}

function startPetSound(ref, url) {
  stopPetSound(ref);
  if (!url) return;
  const play = () => {
    try {
      const audio = new Audio(url);
      audio.volume = PET_SOUND_VOLUME;
      audio.play?.().catch(() => {  });
      ref.current.audio = audio;
    } catch {  }
  };
  ref.current = { interval: setInterval(play, PET_SOUND_AMBIENT_MS), audio: null };
  play();
}

const SkinViewer3D = forwardRef(function SkinViewer3D({ skinUrl, capeUrl, capeFrameUrls, slim, wingModelUrl, hatModelUrl, petModelUrl, petSoundUrl }, ref) {
  const canvasRef   = useRef(null);
  const viewerRef   = useRef(null);
  const timerRef    = useRef(null);
  
  const scheduleRef = useRef(null);
  const oneShotRef  = useRef(null);
  
  const capeAttachRef = useRef(null);
  const wingAttachRef = useRef(null);
  const hatAttachRef  = useRef(null);
  const petAttachRef  = useRef(null);
  const petSoundRef   = useRef(null);

  scheduleRef.current = () => {
    clearTimeout(timerRef.current);
    
    timerRef.current = setTimeout(() => {
      const v = viewerRef.current;
      if (!v) return;
      v.animation = POOL[Math.floor(Math.random() * POOL.length)]();
      
      if (v.playerObject?.skin?.head) {
        v.playerObject.skin.head.rotation.x = 0;
      }
      scheduleRef.current();
    }, 4500 + Math.random() * 4500);
  };

  oneShotRef.current = (AnimCls, speed, durationMs) => {
    const v = viewerRef.current;
    if (!v) return;
    clearTimeout(timerRef.current);
    const anim = new AnimCls();
    anim.speed  = speed;
    v.animation = anim;
    timerRef.current = setTimeout(() => {
      const vv = viewerRef.current;
      if (!vv) return;
      
      vv.animation = Object.assign(new IdleAnimation(), { speed: 0.5 });
      scheduleRef.current();
    }, durationMs);
  };

  useImperativeHandle(ref, () => ({
    capeGlance: () => oneShotRef.current(CapeGlanceAnim, 0.45, 1800),
    wave:       () => oneShotRef.current(WaveAnimation,  0.5,  2400),
    refreshSkin: (url, slim) => {
      const v = viewerRef.current;
      if (!v) return;
      v.resetSkin();
      if (url) {
        const cacheBuster = (url.startsWith('blob:') || url.startsWith('data:'))
          ? url
          : `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`;
        loadSkinBlob(v, cacheBuster, slim);
      }
    },
    refreshCape: (url) => {
      const busted = (url && !url.startsWith('blob:') && !url.startsWith('data:'))
        ? `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`
        : url;
      applyCape(viewerRef.current, capeAttachRef, busted, null);
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initialRect = canvas.getBoundingClientRect();
    const initialW = Math.max(1, Math.round(initialRect.width || VIEWER_W));
    const initialH = Math.max(1, Math.round(initialRect.height || VIEWER_H));

    const viewer = new SkinViewer({ canvas, width: initialW, height: initialH });
    viewer.background             = null; 
    viewer.fov                    = 50;
    viewer.zoom                   = 0.9;
    viewer.controls.enableZoom    = false;
    viewer.controls.enablePan     = false;
    viewer.globalLight.intensity  = 3;
    viewer.cameraLight.intensity  = 1.2;
    viewer.animation              = Object.assign(new IdleAnimation(), { speed: 0.5 });
    viewerRef.current             = viewer;
    scheduleRef.current();

    const startTime = performance.now();
    let rafId;
    const tick = () => {
      const now = performance.now();
      if (viewer.playerObject?.skin?.head) {
        viewer.playerObject.skin.head.rotation.x = 0;
      }
      updateWings(wingAttachRef, (now - startTime) / 1000);
      updatePet(petAttachRef, now);
      rafId = requestAnimationFrame(tick);
    };
    tick();

    const parent = canvas.parentElement;
    let ro;
    if (parent && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        const r = parent.getBoundingClientRect();
        const w = Math.max(1, Math.round(r.width));
        const h = Math.max(1, Math.round(r.height));
        try { viewer.setSize(w, h); } catch {  }
      });
      ro.observe(parent);
    }

    return () => {
      ro?.disconnect();
      cancelAnimationFrame(rafId);
      clearTimeout(timerRef.current);
      stopCape(capeAttachRef);
      stopPetSound(petSoundRef);
      disposeAttachment(wingAttachRef);
      disposeAttachment(hatAttachRef);
      disposeAttachment(petAttachRef);
      viewer.dispose();
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const v = viewerRef.current;
    if (!v) return;
    if (skinUrl) loadSkinBlob(v, skinUrl, slim);
    else         loadSkinBlob(v, DEFAULT_STEVE_SKIN_URL, slim);
  }, [skinUrl, slim]);

  const frameKey = Array.isArray(capeFrameUrls) ? capeFrameUrls.join('|') : '';
  useEffect(() => {
    const token = { cancelled: false };
    const frames = Array.isArray(capeFrameUrls) && capeFrameUrls.length > 1
      ? capeFrameUrls
      : (capeUrl || null);
    applyCape(viewerRef.current, capeAttachRef, frames, token);
    return () => { token.cancelled = true; };
  }, [capeUrl, frameKey]);

  useEffect(() => {
    const token = { cancelled: false };
    attachWing(token, viewerRef.current, wingAttachRef, wingModelUrl || null);
    return () => { token.cancelled = true; disposeAttachment(wingAttachRef); };
  }, [wingModelUrl]);

  useEffect(() => {
    const token = { cancelled: false };
    attachHat(token, viewerRef.current, hatAttachRef, hatModelUrl || null);
    return () => { token.cancelled = true; disposeAttachment(hatAttachRef); };
  }, [hatModelUrl]);

  useEffect(() => {
    const token = { cancelled: false };
    attachPet(token, viewerRef.current, petAttachRef, petModelUrl || null);
    return () => { token.cancelled = true; disposeAttachment(petAttachRef); };
  }, [petModelUrl]);

  useEffect(() => {
    if (petModelUrl && petSoundUrl) startPetSound(petSoundRef, petSoundUrl);
    else stopPetSound(petSoundRef);
    return () => stopPetSound(petSoundRef);
  }, [petSoundUrl, petModelUrl]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        border: 'none',
        background: 'transparent',
      }}
    />
  );
});

export default SkinViewer3D;
