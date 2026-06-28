import * as THREE from 'three';

const PANEL_THICKNESS = 0.5 / 16; 

const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);

export function parseBbmodel(json) {
  const res = json.resolution || {};
  const texW = res.width || 64;
  const texH = res.height || 64;
  const elements = json.elements || [];
  const outliner = json.outliner || [];
  const textures = json.textures || [];
  const textureSrc = textures[0]?.source || '';

  const elMap = new Map();
  for (const el of elements) if (el.uuid) elMap.set(el.uuid, el);

  const roots = [];
  for (const node of outliner) {
    const parsed = parseNode(node, elMap);
    if (parsed) roots.push(parsed);
  }
  return { texW, texH, textureSrc, roots, animations: parseAnimations(json) };
}

function parseNode(node, elMap) {
  if (typeof node === 'string') {
    const el = elMap.get(node);
    return el ? parseCube(el) : null;
  }
  if (node && typeof node === 'object') {
    const children = [];
    for (const k of node.children || []) {
      const p = parseNode(k, elMap);
      if (p) children.push(p);
    }
    return { type: 'bone', uuid: node.uuid || null, origin: vec3(node.origin), rotation: vec3(node.rotation), children };
  }
  return null;
}

function parseCube(el) {
  const f = el.faces || {};
  return {
    type: 'cube',
    from: vec3(el.from),
    to: vec3(el.to),
    origin: vec3(el.origin),
    rotation: vec3(el.rotation),
    faces: {
      north: parseFace(f.north),
      south: parseFace(f.south),
      east: parseFace(f.east),
      west: parseFace(f.west),
      up: parseFace(f.up),
      down: parseFace(f.down),
    },
  };
}

function parseFace(face) {
  if (!face || !Array.isArray(face.uv) || face.uv.length < 4) return null;
  if (face.texture === null) return null; 
  const rot = (((face.rotation || 0) % 360) + 360) % 360;

  const tex = typeof face.texture === 'number' ? face.texture : 0;
  return { u0: +face.uv[0], v0: +face.uv[1], u1: +face.uv[2], v1: +face.uv[3], rot, tex };
}

function vec3(a) {
  return Array.isArray(a) && a.length >= 3 ? [+a[0], +a[1], +a[2]] : [0, 0, 0];
}

export function createBbmodelMaterial(textureSrc) {
  let texture = null;
  let material;
  if (textureSrc) {
    texture = new THREE.TextureLoader().load(textureSrc);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.05,
      side: THREE.DoubleSide,
    });
  } else {
    material = new THREE.MeshBasicMaterial({ color: 0x8866aa, side: THREE.DoubleSide });
  }
  return {
    material,
    dispose() {
      texture?.dispose?.();
      material.dispose();
    },
  };
}

export function buildNode(node, material, texW, texH) {
  if (node.type === 'cube') return buildCube(node, material, texW, texH);

  const group = new THREE.Group();
  const o = node.origin;
  const pivot = new THREE.Group();
  pivot.position.set(o[0] / 16, -o[1] / 16, o[2] / 16);
  applyBbRotation(pivot, node.rotation);
  const back = new THREE.Group();
  back.position.set(-o[0] / 16, o[1] / 16, -o[2] / 16);
  for (const child of node.children) back.add(buildNode(child, material, texW, texH));
  pivot.add(back);
  group.add(pivot);
  return group;
}

function buildCube(cube, material, texW, texH) {
  const group = new THREE.Group();

  let target = group;
  const r = cube.rotation;
  if (r[0] || r[1] || r[2]) {
    const o = cube.origin;
    const pivot = new THREE.Group();
    pivot.position.set(o[0] / 16, -o[1] / 16, o[2] / 16);
    applyBbRotation(pivot, r);
    const back = new THREE.Group();
    back.position.set(-o[0] / 16, o[1] / 16, -o[2] / 16);
    pivot.add(back);
    group.add(pivot);
    target = back;
  }

  let x0 = cube.from[0] / 16, x1 = cube.to[0] / 16;
  let y0 = -cube.to[1] / 16, y1 = -cube.from[1] / 16; 
  let z0 = cube.from[2] / 16, z1 = cube.to[2] / 16;

  if (z0 === z1) {
    const h = PANEL_THICKNESS * 0.5;
    z0 -= h;
    z1 += h;
  }

  const geom = buildCubeGeometry(cube.faces, texW, texH, x0, x1, y0, y1, z0, z1);
  if (geom) target.add(new THREE.Mesh(geom, material));
  return group;
}

function applyBbRotation(group, rot) {
  const q = group.quaternion.identity();
  const tmp = new THREE.Quaternion();
  if (rot[2]) q.multiply(tmp.setFromAxisAngle(AXIS_Z, THREE.MathUtils.degToRad(-rot[2])));
  if (rot[1]) q.multiply(tmp.setFromAxisAngle(AXIS_Y, THREE.MathUtils.degToRad(-rot[1])));
  if (rot[0]) q.multiply(tmp.setFromAxisAngle(AXIS_X, THREE.MathUtils.degToRad(rot[0])));
}

function buildCubeGeometry(faces, texW, texH, x0, x1, y0, y1, z0, z1) {
  const positions = [];
  const uvs = [];
  const indices = [];

  pushFace(positions, uvs, indices, faces.north, texW, texH,
    [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
  
  pushFace(positions, uvs, indices, faces.south, texW, texH,
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
  
  pushFace(positions, uvs, indices, faces.east, texW, texH,
    [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
  
  pushFace(positions, uvs, indices, faces.west, texW, texH,
    [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
  
  pushFace(positions, uvs, indices, faces.up, texW, texH,
    [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  
  pushFace(positions, uvs, indices, faces.down, texW, texH,
    [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);

  if (positions.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

function pushFace(positions, uvs, indices, face, texW, texH, A, B, C, D) {
  if (!face) return;
  if (face.tex !== 0) return; 
  emitFaceUv(positions, uvs, indices, face, texW, texH, A, B, C, D);
}

function pushFaceForTex(positions, uvs, indices, face, texW, texH, A, B, C, D, texIdx) {
  if (!face || face.tex !== texIdx) return;
  emitFaceUv(positions, uvs, indices, face, texW, texH, A, B, C, D);
}

function emitFaceUv(positions, uvs, indices, face, texW, texH, A, B, C, D) {
  
  if (face.u0 === face.u1 || face.v0 === face.v1) return;

  const u0 = face.u0 / texW, v0 = face.v0 / texH;
  const u1 = face.u1 / texW, v1 = face.v1 / texH;

  let au = u0, av = v0;
  let bu = u1, bv = v0;
  let cu = u1, cv = v1;
  let du = u0, dv = v1;

  for (let r = 0; r < face.rot / 90; r++) {
    const tu = au, tv = av;
    au = du; av = dv;
    du = cu; dv = cv;
    cu = bu; cv = bv;
    bu = tu; bv = tv;
  }

  const base = positions.length / 3;
  positions.push(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], D[0], D[1], D[2]);
  
  uvs.push(au, 1 - av, bu, 1 - bv, cu, 1 - cv, du, 1 - dv);
  indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

export function nodeCentreX(node) {
  if (node.type === 'cube') return (node.from[0] + node.to[0]) * 0.5;
  if (node.type === 'bone') {
    for (const child of node.children) return nodeCentreX(child);
    return node.origin[0];
  }
  return 0;
}

export function buildBbmodelGroup(json, { mcSpace = false } = {}) {
  const parsed = parseBbmodel(json);
  const { material, dispose: disposeMaterial } = createBbmodelMaterial(parsed.textureSrc);

  const inner = new THREE.Group();
  for (const node of parsed.roots) inner.add(buildNode(node, material, parsed.texW, parsed.texH));

  const geometries = [];
  inner.traverse((o) => { if (o.geometry) geometries.push(o.geometry); });

  let group = inner;
  if (!mcSpace) {
    
    group = new THREE.Group();
    group.rotation.x = Math.PI;
    group.add(inner);
  }

  return {
    group,
    dispose() {
      disposeMaterial();
      for (const g of geometries) g.dispose();
    },
  };
}

function num(v, d = 0) {
  const n = parseFloat(v);
  return Number.isNaN(n) ? d : n;
}

function parseAnimations(json) {
  const out = [];
  for (const a of json.animations || []) {
    const length = num(a.length, 0);
    const loop = a.loop || 'once'; 
    const tracks = {};             
    for (const [uuid, animator] of Object.entries(a.animators || {})) {
      if (!animator || !Array.isArray(animator.keyframes)) continue;
      const ch = {};
      for (const kf of animator.keyframes) {
        const channel = kf.channel;
        if (channel !== 'rotation' && channel !== 'position' && channel !== 'scale') continue;
        const dp = (kf.data_points && kf.data_points[0]) || {};
        const def = channel === 'scale' ? 1 : 0;
        (ch[channel] || (ch[channel] = [])).push({
          time: num(kf.time, 0),
          interp: kf.interpolation || 'linear',
          p: [num(dp.x, def), num(dp.y, def), num(dp.z, def)],
        });
      }
      for (const k of Object.keys(ch)) ch[k].sort((x, y) => x.time - y.time);
      if (Object.keys(ch).length) tracks[uuid] = ch;
    }
    out.push({ name: a.name || '', length, loop, tracks });
  }
  return out;
}

export function pickIdleAnimation(animations) {
  if (!animations || animations.length === 0) return null;
  const by = (n) => animations.find((a) => a.name.toLowerCase() === n);
  return by('idle') || by('loop') || by('walk')
      || animations.find((a) => a.loop === 'loop') || animations[0];
}

function catmull(p0, p1, p2, p3, s) {
  const s2 = s * s, s3 = s2 * s;
  return 0.5 * (2 * p1 + (-p0 + p2) * s
    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s2
    + (-p0 + 3 * p1 - 3 * p2 + p3) * s3);
}

function sampleChannel(kfs, t) {
  if (!kfs || kfs.length === 0) return null;
  if (kfs.length === 1) return kfs[0].p;
  if (t <= kfs[0].time) return kfs[0].p;
  const last = kfs[kfs.length - 1];
  if (t >= last.time) return last.p;
  let i = 0;
  while (i < kfs.length - 1 && kfs[i + 1].time <= t) i++;
  const k1 = kfs[i], k2 = kfs[i + 1];
  if (k1.interp === 'step') return k1.p;
  const span = (k2.time - k1.time) || 1e-6;
  const s = (t - k1.time) / span;
  if (k1.interp === 'catmullrom' || k2.interp === 'catmullrom') {
    const k0 = kfs[i - 1] || k1, k3 = kfs[i + 2] || k2;
    return [
      catmull(k0.p[0], k1.p[0], k2.p[0], k3.p[0], s),
      catmull(k0.p[1], k1.p[1], k2.p[1], k3.p[1], s),
      catmull(k0.p[2], k1.p[2], k2.p[2], k3.p[2], s),
    ];
  }
  return [
    k1.p[0] + (k2.p[0] - k1.p[0]) * s,
    k1.p[1] + (k2.p[1] - k1.p[1]) * s,
    k1.p[2] + (k2.p[2] - k1.p[2]) * s,
  ];
}

export function buildAnimatedModel(json) {
  const parsed = parseBbmodel(json);
  const { material, dispose: disposeMaterial } = createBbmodelMaterial(parsed.textureSrc);
  const boneMap = new Map();
  const geometries = [];

  const skeleton = new THREE.Group(); 
  for (const node of parsed.roots) {
    skeleton.add(buildSkeletonNode(node, [0, 0, 0], material, parsed.texW, parsed.texH, boneMap, geometries));
  }

  const group = new THREE.Group();
  group.rotation.x = Math.PI;
  group.add(skeleton);

  return {
    group,
    boneMap,
    animations: parsed.animations,
    dispose() {
      disposeMaterial();
      for (const g of geometries) g.dispose();
    },
  };
}

function buildSkeletonNode(node, parentOrigin, material, texW, texH, boneMap, geoms) {
  if (node.type === 'cube') {
    
    const w = new THREE.Group();
    w.position.set(-parentOrigin[0] / 16, parentOrigin[1] / 16, -parentOrigin[2] / 16);
    const cubeObj = buildCube(node, material, texW, texH);
    cubeObj.traverse((o) => { if (o.geometry) geoms.push(o.geometry); });
    w.add(cubeObj);
    return w;
  }
  
  const g = new THREE.Group();
  const o = node.origin;
  g.position.set(
    (o[0] - parentOrigin[0]) / 16,
    -(o[1] - parentOrigin[1]) / 16,
    (o[2] - parentOrigin[2]) / 16,
  );
  applyBbRotation(g, node.rotation); 
  g.userData.basePos = g.position.clone();
  g.userData.baseQuat = g.quaternion.clone();
  if (node.uuid) boneMap.set(node.uuid, g);
  for (const child of node.children) {
    g.add(buildSkeletonNode(child, o, material, texW, texH, boneMap, geoms));
  }
  return g;
}

const _animTmpQ = new THREE.Quaternion();

export function applyAnimation(anim, boneMap, tSec) {
  if (!anim) return;
  let t = tSec;
  if (anim.loop === 'loop' && anim.length > 0) t = tSec % anim.length;
  else if (anim.length > 0) t = Math.min(tSec, anim.length); 
  for (const [uuid, ch] of Object.entries(anim.tracks)) {
    const bone = boneMap.get(uuid);
    if (!bone) continue;
    const basePos = bone.userData.basePos;
    const baseQuat = bone.userData.baseQuat;

    const rot = sampleChannel(ch.rotation, t);
    if (rot) {
      const q = bone.quaternion.copy(baseQuat); 
      if (rot[2]) q.multiply(_animTmpQ.setFromAxisAngle(AXIS_Z, THREE.MathUtils.degToRad(-rot[2])));
      if (rot[1]) q.multiply(_animTmpQ.setFromAxisAngle(AXIS_Y, THREE.MathUtils.degToRad(-rot[1])));
      if (rot[0]) q.multiply(_animTmpQ.setFromAxisAngle(AXIS_X, THREE.MathUtils.degToRad(rot[0])));
    } else {
      bone.quaternion.copy(baseQuat);
    }

    const pos = sampleChannel(ch.position, t);
    if (pos) bone.position.set(basePos.x + pos[0] / 16, basePos.y - pos[1] / 16, basePos.z + pos[2] / 16);
    else bone.position.copy(basePos);

    const scl = sampleChannel(ch.scale, t);
    if (scl) bone.scale.set(scl[0], scl[1], scl[2]);
    else bone.scale.set(1, 1, 1);
  }
}

export function buildAnimatedMultiTexModel(json, materialFor) {
  const parsed = parseBbmodel(json);
  const names = (json.textures || []).map((t) => t?.name || '');
  const boneMap = new Map();
  const geometries = [];

  const skeleton = new THREE.Group(); 
  for (const node of parsed.roots) {
    skeleton.add(buildSkeletonNodeMulti(
      node, [0, 0, 0], names, materialFor, parsed.texW, parsed.texH, boneMap, geometries));
  }

  const group = new THREE.Group();
  group.rotation.x = Math.PI; 
  group.add(skeleton);

  return {
    group,
    boneMap,
    animations: parsed.animations,
    dispose() { for (const g of geometries) g.dispose(); },
  };
}

function buildSkeletonNodeMulti(node, parentOrigin, names, materialFor, texW, texH, boneMap, geoms) {
  if (node.type === 'cube') {
    const w = new THREE.Group();
    w.position.set(-parentOrigin[0] / 16, parentOrigin[1] / 16, -parentOrigin[2] / 16);
    w.add(buildCubeMulti(node, names, materialFor, texW, texH, geoms));
    return w;
  }
  const g = new THREE.Group();
  const o = node.origin;
  g.position.set(
    (o[0] - parentOrigin[0]) / 16,
    -(o[1] - parentOrigin[1]) / 16,
    (o[2] - parentOrigin[2]) / 16,
  );
  applyBbRotation(g, node.rotation);
  g.userData.basePos = g.position.clone();
  g.userData.baseQuat = g.quaternion.clone();
  if (node.uuid) boneMap.set(node.uuid, g);
  for (const child of node.children) {
    g.add(buildSkeletonNodeMulti(child, o, names, materialFor, texW, texH, boneMap, geoms));
  }
  return g;
}

function buildCubeMulti(cube, names, materialFor, texW, texH, geoms) {
  const group = new THREE.Group();
  let target = group;
  const r = cube.rotation;
  if (r[0] || r[1] || r[2]) {
    const o = cube.origin;
    const pivot = new THREE.Group();
    pivot.position.set(o[0] / 16, -o[1] / 16, o[2] / 16);
    applyBbRotation(pivot, r);
    const back = new THREE.Group();
    back.position.set(-o[0] / 16, o[1] / 16, -o[2] / 16);
    pivot.add(back);
    group.add(pivot);
    target = back;
  }

  let x0 = cube.from[0] / 16, x1 = cube.to[0] / 16;
  let y0 = -cube.to[1] / 16, y1 = -cube.from[1] / 16;
  let z0 = cube.from[2] / 16, z1 = cube.to[2] / 16;
  if (z0 === z1) { const h = PANEL_THICKNESS * 0.5; z0 -= h; z1 += h; }

  const idxs = new Set();
  for (const fk of ['north', 'south', 'east', 'west', 'up', 'down']) {
    const f = cube.faces[fk];
    if (f) idxs.add(f.tex);
  }
  for (const idx of idxs) {
    const geom = buildCubeGeometryForTex(cube.faces, texW, texH, x0, x1, y0, y1, z0, z1, idx);
    if (!geom) continue;
    geoms.push(geom);
    target.add(new THREE.Mesh(geom, materialFor(idx, names[idx] || '')));
  }
  return group;
}

function buildCubeGeometryForTex(faces, texW, texH, x0, x1, y0, y1, z0, z1, texIdx) {
  const positions = [], uvs = [], indices = [];
  pushFaceForTex(positions, uvs, indices, faces.north, texW, texH,
    [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], texIdx);
  pushFaceForTex(positions, uvs, indices, faces.south, texW, texH,
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], texIdx);
  pushFaceForTex(positions, uvs, indices, faces.east, texW, texH,
    [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], texIdx);
  pushFaceForTex(positions, uvs, indices, faces.west, texW, texH,
    [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], texIdx);
  pushFaceForTex(positions, uvs, indices, faces.up, texW, texH,
    [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], texIdx);
  pushFaceForTex(positions, uvs, indices, faces.down, texW, texH,
    [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], texIdx);
  if (positions.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}
