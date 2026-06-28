import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function TooltipLayer() {
  const [tip, setTip] = useState(null);              
  const [pos, setPos] = useState({ left: 0, top: 0, place: 'top' });
  const tipRef = useRef(null);

  useEffect(() => {
    let host = null;

    const onOver = (e) => {
      const el = e.target.closest && e.target.closest('[data-tooltip]');
      if (!el || el === host) return;
      const text = el.getAttribute('data-tooltip');
      if (!text) return;
      host = el;
      setTip({ text, rect: el.getBoundingClientRect() });
    };
    const onOut = (e) => {
      if (!host) return;
      
      if (!host.contains(e.relatedTarget)) { host = null; setTip(null); }
    };
    const dismiss = () => { if (host) { host = null; setTip(null); } };

    document.addEventListener('mouseover', onOver, true);
    document.addEventListener('mouseout', onOut, true);
    
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('wheel', dismiss, true);
    window.addEventListener('resize', dismiss, true);
    window.addEventListener('blur', dismiss, true);

    return () => {
      document.removeEventListener('mouseover', onOver, true);
      document.removeEventListener('mouseout', onOut, true);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('wheel', dismiss, true);
      window.removeEventListener('resize', dismiss, true);
      window.removeEventListener('blur', dismiss, true);
    };
  }, []);

  useLayoutEffect(() => {
    if (!tip || !tipRef.current) return;
    const t = tipRef.current.getBoundingClientRect();
    const r = tip.rect;
    const gap = 8;
    let place = 'top';
    let top = r.top - t.height - gap;
    if (top < 8) { place = 'bottom'; top = r.bottom + gap; }
    let left = r.left + r.width / 2 - t.width / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - t.width - 8));
    setPos({ left, top, place });
  }, [tip]);

  if (!tip) return null;

  return createPortal(
    <div
      ref={tipRef}
      className={`gtt gtt--${pos.place}`}
      style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
      role="tooltip"
    >
      {tip.text}
    </div>,
    document.body,
  );
}
