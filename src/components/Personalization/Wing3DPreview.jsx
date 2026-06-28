import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buildBbmodelGroup } from '../../lib/bbmodel';

export default function Wing3DPreview({
  modelUrl,
  textureUrl,
  size = 200,
  autoRotate = false,
  hoverToRotate = false,
}) {
  const containerRef = useRef(null);
  const stateRef = useRef({ hover: false });
  const [hover, setHover] = useState(false);

  useEffect(() => {
    stateRef.current.hover = hover;
  }, [hover]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || (!modelUrl && !textureUrl)) return;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio || 1);
    renderer.setSize(size, size);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0, 5);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const keyLight = new THREE.DirectionalLight(0xc084fc, 0.45);
    keyLight.position.set(2, 3, 4);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.2);
    fillLight.position.set(-2, -1, -3);
    scene.add(fillLight);

    const root = new THREE.Group();
    scene.add(root);

    let cancelled = false;
    let leftPivot = null;
    let rightPivot = null;
    let hasBbmodel = false;

    const cleanupObjects = [];

    if (modelUrl) {
      hasBbmodel = true;
      fetch(modelUrl)
        .then(r => r.json())
        .then(json => {
          if (cancelled) return;
          const { group, dispose } = buildBbmodelGroup(json);
          root.add(group);
          cleanupObjects.push({ dispose });
          if (cancelled) return;

          const box = new THREE.Box3().setFromObject(root);
          if (!box.isEmpty()) {
            const center = new THREE.Vector3();
            box.getCenter(center);
            root.position.sub(center);

            const sphere = new THREE.Sphere();
            box.getBoundingSphere(sphere);
            const scale = 1.6 / Math.max(sphere.radius, 0.01);
            root.scale.setScalar(scale);
          }
        })
        .catch(() => {
          
        });
    } else if (textureUrl) {
      
      const SHOULDER_GAP = 0.10;
      leftPivot = new THREE.Group();
      leftPivot.position.set(-SHOULDER_GAP, 0, 0);
      root.add(leftPivot);
      rightPivot = new THREE.Group();
      rightPivot.position.set(+SHOULDER_GAP, 0, 0);
      root.add(rightPivot);

      const loader = new THREE.TextureLoader();
      loader.crossOrigin = 'anonymous';
      loader.load(textureUrl, (texture) => {
        if (cancelled) return;
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestFilter;
        texture.generateMipmaps = false;
        texture.colorSpace = THREE.SRGBColorSpace;

        const { width: w, height: h } = texture.image;
        const capeFormat = w > 0 && h > 0 && (w / h) > 1.7;
        const bbox = readAlphaBbox(texture.image, capeFormat);

        const planeH = 1.85;
        const cropAspect =
          (bbox.x1 - bbox.x0) * w / Math.max(1, (bbox.y1 - bbox.y0) * h);
        const planeW = Math.max(0.55, Math.min(1.4, planeH * cropAspect));

        const rightMat = makeWingMaterial(texture, false);
        const rightGeom = new THREE.PlaneGeometry(planeW, planeH);
        const rightWing = new THREE.Mesh(rightGeom, rightMat);
        rightWing.position.x = planeW / 2;
        rightPivot.rotation.y = -Math.PI / 6;
        assignWingUv(rightGeom, bbox, false);
        rightPivot.add(rightWing);
        cleanupObjects.push(rightGeom, rightMat);

        const leftMat = makeWingMaterial(texture, capeFormat);
        const leftGeom = new THREE.PlaneGeometry(planeW, planeH);
        const leftWing = new THREE.Mesh(leftGeom, leftMat);
        leftWing.position.x = -planeW / 2;
        leftPivot.rotation.y = +Math.PI / 6;
        assignWingUv(leftGeom, bbox, true);
        leftPivot.add(leftWing);
        cleanupObjects.push(leftGeom, leftMat, texture);
      });
    }

    let elapsed = 0;
    let lastTime = performance.now();
    let rotationY = 0;
    let rotationVelocity = 0;
    let rafId;

    const targetVelocity = () => {
      if (autoRotate) return 0.011;
      if (hoverToRotate && stateRef.current.hover) return 0.018;
      return 0;
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      const breath = Math.sin(elapsed * 0.9) * 0.04;
      root.rotation.x = THREE.MathUtils.degToRad(8) + breath;

      if (!hasBbmodel && leftPivot && rightPivot) {
        
        const base = THREE.MathUtils.degToRad(28);
        const amp = THREE.MathUtils.degToRad(30);
        const flap = Math.sin(elapsed * 3.4) * amp;
        rightPivot.rotation.y = -(base + flap);
        leftPivot.rotation.y = +(base + flap);
      }

      const tv = targetVelocity();
      rotationVelocity += (tv - rotationVelocity) * 0.08;
      rotationY += rotationVelocity;
      root.rotation.y = rotationY;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      for (const obj of cleanupObjects) {
        if (obj && typeof obj.dispose === 'function') obj.dispose();
      }
      scene.traverse((obj) => {
        if (obj.geometry && !cleanupObjects.includes(obj.geometry)) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m.map) m.map.dispose();
            m.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl, textureUrl, size, autoRotate, hoverToRotate]);

  return (
    <div
      ref={containerRef}
      onMouseEnter={hoverToRotate ? () => setHover(true) : undefined}
      onMouseLeave={hoverToRotate ? () => setHover(false) : undefined}
      style={{
        width: size,
        height: size,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        margin: '0 auto',
      }}
    />
  );
}

function makeWingMaterial(texture, mirror) {
  const tex = texture.clone();
  tex.needsUpdate = true;
  return new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.1,
    side: THREE.DoubleSide,
  });
}

function assignWingUv(geom, bbox, mirror) {
  const u0 = mirror ? bbox.x1 : bbox.x0;
  const u1 = mirror ? bbox.x0 : bbox.x1;
  const v0 = 1 - bbox.y1;
  const v1 = 1 - bbox.y0;
  const uv = geom.attributes.uv;
  uv.setXY(0, u0, v1);
  uv.setXY(1, u1, v1);
  uv.setXY(2, u0, v0);
  uv.setXY(3, u1, v0);
  uv.needsUpdate = true;
}

function readAlphaBbox(image, rightHalfOnly) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, image.width, image.height).data;
    const xStart = rightHalfOnly ? Math.floor(image.width / 2) : 0;
    let minX = image.width, minY = image.height, maxX = -1, maxY = -1;
    for (let y = 0; y < image.height; y++) {
      for (let x = xStart; x < image.width; x++) {
        if (data[(y * image.width + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) {
      return rightHalfOnly ? { x0: 0.5, x1: 1, y0: 0, y1: 1 } : { x0: 0, x1: 1, y0: 0, y1: 1 };
    }
    minX = Math.max(0, minX - 1);
    minY = Math.max(0, minY - 1);
    maxX = Math.min(image.width - 1, maxX + 1);
    maxY = Math.min(image.height - 1, maxY + 1);
    return {
      x0: minX / image.width,
      x1: (maxX + 1) / image.width,
      y0: minY / image.height,
      y1: (maxY + 1) / image.height,
    };
  } catch {
    return rightHalfOnly ? { x0: 0.5, x1: 1, y0: 0, y1: 1 } : { x0: 0, x1: 1, y0: 0, y1: 1 };
  }
}
