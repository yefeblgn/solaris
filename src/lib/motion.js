

export const springSnappy = { type: 'spring', stiffness: 520, damping: 34, mass: 0.7 };

export const springSmooth = { type: 'spring', stiffness: 300, damping: 32, mass: 0.9 };

export const springGentle = { type: 'spring', stiffness: 200, damping: 28, mass: 1 };

export const fadeQuick = { duration: 0.16, ease: [0.4, 0, 0.2, 1] };

export const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] } },
  exit:    { opacity: 0, y: -4, transition: { duration: 0.12, ease: [0.4, 0, 1, 1] } },
};

export const popVariants = {
  initial: { opacity: 0, y: -6, scale: 0.97 },
  animate: { opacity: 1, y: 0, scale: 1, transition: springSmooth },
  exit:    { opacity: 0, y: -4, scale: 0.98, transition: fadeQuick },
};

export const listStagger = {
  animate: { transition: { staggerChildren: 0.025, delayChildren: 0.04 } },
};

export const listItem = {
  initial: { opacity: 0, x: 8 },
  animate: { opacity: 1, x: 0, transition: springSmooth },
};

export const dropletVariants = {
  initial: { opacity: 0, scale: 0.84, y: 14 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 380, damping: 24, mass: 0.85 } },
  exit:    { opacity: 0, scale: 0.92, y: 8, transition: fadeQuick },
};

export const badgePop = {
  initial: { opacity: 0, scale: 0.5 },
  animate: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 600, damping: 22 } },
  exit:    { opacity: 0, scale: 0.5, transition: { duration: 0.12 } },
};

export const tap = { scale: 0.97 };
export const tapIcon = { scale: 0.9 };
