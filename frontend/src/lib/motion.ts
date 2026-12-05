export const springSoft = { type: "spring" as const, stiffness: 320, damping: 28, mass: 0.7 };
export const springSnappy = { type: "spring" as const, stiffness: 480, damping: 30, mass: 0.55 };
export const springPress = { type: "spring" as const, stiffness: 560, damping: 28, mass: 0.5 };

export const pageTransition = {
  initial: { opacity: 0, y: 14, filter: "blur(6px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  exit: { opacity: 0, y: -8, filter: "blur(4px)" },
};