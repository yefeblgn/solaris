import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildAnimatedMultiTexModel, applyAnimation } from '../../lib/bbmodel';
import { resolveTextureUrl } from '../../lib/api/cosmetics';

function sanitizeTexName(name) {
  let n = (name || '').toLowerCase();
  if (n.endsWith('.png')) n = n.slice(0, -4);
  n = n.replace(/[^a-z0-9._-]/g, '_');
  return n || 'tex';
}

export default function AnimPreview({ item, userSkinUrl, size = 260 }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !item?.model_url) return;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio || 1);
    renderer.setSize(size, size);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 0.2, 5);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 1.0));

    const root = new THREE.Group();
    scene.add(root);

    let cancelled = false;
    let built = null;             
    let clip = null;
    let loopLen = 3;
    const materialCache = new Map(); 
    const loader = new THREE.TextureLoader();
    loader.crossOrigin = 'anonymous';

    const skinRig = true;
    const animName = item?.flags?.anim || null;
    const duration = Number(item?.flags?.duration) || 0;

    const texUrlFor = (index, name) => {
      if (index === 0 && skinRig && userSkinUrl) return userSkinUrl;
      const kind = item.kind, slug = item.slug;
      if (kind && slug) {
        const rel = `${kind}/${slug}/${sanitizeTexName(name)}.png`;
        const resolved = resolveTextureUrl(rel);
        if (resolved) return resolved;
      }
      return null;
    };

    const materialFor = (index, name) => {
      if (materialCache.has(index)) return materialCache.get(index);
      const emissive = /_e$/i.test(sanitizeTexName(name));
      const mat = new THREE.MeshBasicMaterial({
        transparent: true,
        alphaTest: emissive ? 0 : 0.05,
        side: THREE.DoubleSide,
        depthWrite: !emissive,
        blending: emissive ? THREE.AdditiveBlending : THREE.NormalBlending,
        color: 0xffffff,
        opacity: 1,
      });
      const url = texUrlFor(index, name);
      if (url) {
        loader.load(url, (tex) => {
          if (cancelled) { tex.dispose(); return; }
          tex.magFilter = THREE.NearestFilter;
          tex.minFilter = THREE.NearestFilter;
          tex.generateMipmaps = false;
          tex.colorSpace = THREE.SRGBColorSpace;
          mat.map = tex;
          mat.needsUpdate = true;
        }, undefined, () => {  });
      }
      materialCache.set(index, mat);
      return mat;
    };

    fetch(item.model_url)
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        built = buildAnimatedMultiTexModel(json, materialFor);
        root.add(built.group);
        clip = built.animations.find((a) => a.name === animName)
            || built.animations[0] || null;
        loopLen = (duration || clip?.length || 2) + 1.0; 

        const box = new THREE.Box3().setFromObject(root);
        if (!box.isEmpty()) {
          const center = new THREE.Vector3();
          box.getCenter(center);
          built.group.position.sub(center);
          const sphere = new THREE.Sphere();
          box.getBoundingSphere(sphere);
          built.group.scale.setScalar(1.7 / Math.max(sphere.radius, 0.01));
        }
      })
      .catch(() => {  });

    let rafId;
    let start = performance.now();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = (performance.now() - start) / 1000;
      if (built && clip) {
        applyAnimation(clip, built.boneMap, elapsed % loopLen);
      }
      root.rotation.y = Math.sin(elapsed * 0.4) * 0.5; 
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (built) built.dispose();
      for (const m of materialCache.values()) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [item?.model_url, item?.slug, item?.kind, userSkinUrl, size]);

  return (
    <div
      ref={containerRef}
      style={{ width: size, height: size, display: 'flex',
               alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}
    />
  );
}
