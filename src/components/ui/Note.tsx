import { AnimatePresence, motion } from 'framer-motion';
import { Check, CircleAlert, Info } from 'lucide-react';
import './note.css';

export interface NoteText {
  text: string;
  // Why something didn't work.
  error?: boolean;
  // What to do, for something that can't be done yet.
  hint?: boolean;
}

/** A line at the top of an editor for a moment, above an open sheet too: what just happened, why something didn't, or
    what to do first. */
export default function Note({ note }: { note: NoteText | null | false }) {
  const Icon = note && (note.error ? CircleAlert : note.hint ? Info : Check);
  return (
    <AnimatePresence>
      {note && Icon && (
        <motion.div
          className={`ie-note${note.error ? ' is-error' : ''}`}
          role="status"
          style={{ x: '-50%' }}
          initial={{ opacity: 0, y: -14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -14, scale: 0.96 }}
          transition={{ duration: 0.2 }}
        >
          <Icon size={17} strokeWidth={Icon === Check ? 2.8 : 2.4} aria-hidden="true" />
          {note.text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
