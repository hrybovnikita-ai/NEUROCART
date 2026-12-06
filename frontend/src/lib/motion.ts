export const springSoft = { type: "spring" as const, stiffness: 320, damping: 28, mass: 0.7 };
export const springSnappy = { type: "spring" as const, stiffness: 480, damping: 30, mass: 0.55 };
export const springPress = { type: "spring" as const, stiffness: 560, damping: 28, mass: 0.5 };

/** Soft page transitions without blur filters (blur causes layout jank/flicker). */
export const pageTransition = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
};
