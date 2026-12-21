// A page of the app as it comes and goes (inside App's AnimatePresence): it rises in and fades,
// or, for a full-screen page, only fades.
import type { ReactNode } from 'react';
import { m as motion } from 'framer-motion';

const RISE = {
  initial: { opacity: 0, y: 15 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -15 },
  transition: { duration: 0.25 },
};
const FADE = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.2 },
};

export default function PageFade({ fade = false, children }: { fade?: boolean; children: ReactNode }) {
  return <motion.div {...(fade ? FADE : RISE)}>{children}</motion.div>;
}
