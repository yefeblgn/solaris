import { useRef, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useAnimationControls } from 'framer-motion';

const MARGIN = 16;

function _clamp(value, max) {
  if (max < MARGIN) return MARGIN;
  return Math.max(MARGIN, Math.min(value, max));
}

export function useCornerSnap({ storageKey, width, height, defaultCorner = 'tr', nodeRef = null }) {
  const controls = useAnimationControls();
  const xRef = useRef(0);
  const yRef = useRef(0);
  const sizeRef = useRef({ w: width, h: height });
  const cornerRef = useRef(defaultCorner);
  const draggingRef = useRef(false);

  const [, _bump] = useState(0);
  const _forceUpdate = useCallback(() => _bump((n) => n + 1), []);

  const computeCorner = useCallback((corner) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { w, h } = sizeRef.current;
    const maxX = vw - w - MARGIN;
    const maxY = vh - h - MARGIN;
    const positions = {
      tl: { x: MARGIN, y: MARGIN },
      tr: { x: maxX, y: MARGIN },
      bl: { x: MARGIN, y: maxY },
      br: { x: maxX, y: maxY },
    };
    const pos = positions[corner] || positions.tr;

    return { x: _clamp(pos.x, maxX), y: _clamp(pos.y, maxY) };
  }, []);

  const applyImmediate = useCallback((corner) => {
    const pos = computeCorner(corner);
    xRef.current = pos.x;
    yRef.current = pos.y;
    controls.set({ x: pos.x, y: pos.y });
  }, [computeCorner, controls]);

  const setSize = useCallback((w, h) => {
    const prev = sizeRef.current;
    sizeRef.current = { w, h };
    if (prev.w !== w || prev.h !== h) {
      applyImmediate(cornerRef.current);
      _forceUpdate();
    }
  }, [applyImmediate, _forceUpdate]);

  const snapTo = useCallback((corner) => {
    cornerRef.current = corner;
    try { localStorage.setItem(storageKey, corner); } catch {}
    const pos = computeCorner(corner);
    xRef.current = pos.x;
    yRef.current = pos.y;
    controls.start({ x: pos.x, y: pos.y, transition: { type: 'spring', stiffness: 380, damping: 32 } });
  }, [computeCorner, controls, storageKey]);

  const onDragStart = useCallback(() => { draggingRef.current = true; }, []);

  const onDragEnd = useCallback((_e, info) => {
    draggingRef.current = false;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { w, h } = sizeRef.current;
    
    const px = info.point.x;
    const py = info.point.y;
    const corners = {
      tl: { x: MARGIN, y: MARGIN },
      tr: { x: vw - w - MARGIN, y: MARGIN },
      bl: { x: MARGIN, y: vh - h - MARGIN },
      br: { x: vw - w - MARGIN, y: vh - h - MARGIN },
    };
    let best = 'tr';
    let bestDist = Infinity;
    for (const [name, pos] of Object.entries(corners)) {
      const dx = px - (pos.x + w / 2);
      const dy = py - (pos.y + h / 2);
      const d = dx * dx + dy * dy;
      if (d < bestDist) { bestDist = d; best = name; }
    }
    snapTo(best);
  }, [snapTo]);

  useEffect(() => {
    const onResize = () => { applyImmediate(cornerRef.current); _forceUpdate(); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [applyImmediate, _forceUpdate]);

  useLayoutEffect(() => {
    let saved = defaultCorner;
    try { saved = localStorage.getItem(storageKey) || defaultCorner; } catch {}

    if (!['tl', 'tr', 'bl', 'br'].includes(saved)) saved = defaultCorner;
    cornerRef.current = saved;
    applyImmediate(saved);
  }, [applyImmediate, defaultCorner, storageKey]);

  useEffect(() => {
    if (!nodeRef) return undefined;
    const t = setInterval(() => {
      if (draggingRef.current) return;
      const el = nodeRef.current;
      if (!el) return;

      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (w > 0 && h > 0) {
        if (w !== sizeRef.current.w || h !== sizeRef.current.h) {
          setSize(w, h);
        }
      }

      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const out = r.left < 0 || r.top < 0
               || r.right > window.innerWidth || r.bottom > window.innerHeight;
      if (out) applyImmediate(cornerRef.current);
    }, 600);
    return () => clearInterval(t);
  }, [nodeRef, applyImmediate, setSize]);

  const resnap = useCallback(() => {
    applyImmediate(cornerRef.current);
  }, [applyImmediate]);

  const dragConstraints = {
    left: MARGIN,
    top: MARGIN,
    right: Math.max(MARGIN, window.innerWidth - sizeRef.current.w - MARGIN),
    bottom: Math.max(MARGIN, window.innerHeight - sizeRef.current.h - MARGIN),
  };

  return { controls, onDragStart, onDragEnd, setSize, resnap, dragConstraints };
}
