// What shows while an editor (image, video, GIF) loads: the MemeLime slice playing its cut → morph → join
// over and over (LimeMark with `loop`) over Home's dark backdrop, the orange glow at the top, which the
// image editor sits on too, and what's loading under it.
import LimeMark from './LimeMark';
import './editorLoader.css';

export default function EditorLoader({ label = 'Loading editor…' }: { label?: string }) {
  return (
    <div className="editor-loader" role="status">
      <LimeMark size={84} loop className="editor-loader-mark" />
      <span className="editor-loader-label">{label}</span>
    </div>
  );
}
