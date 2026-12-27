// The part of canvas-confetti (the celebration after a save, editor/hooks/useExport) the app uses.
declare module 'canvas-confetti' {
  interface ConfettiOptions {
    particleCount?: number;
    spread?: number;
    origin?: { x?: number; y?: number };
    disableForReducedMotion?: boolean;
  }
  const confetti: (options?: ConfettiOptions) => Promise<null> | null;
  export default confetti;
}
