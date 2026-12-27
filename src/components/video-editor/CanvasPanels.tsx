import { useState } from 'react';
import { Palette } from 'lucide-react';
import { useEditorStore } from '../../store/useVideoEditorStore';
import { DEFAULT_END_CARD, endCardClip, isEndCard, renderEndCard } from '../../utils/brandCard';
import type { EndCardSettings } from '../../model/videoProject';

const BACKGROUND_SWATCHES = ['#ffffff', '#000000', '#1a1d27', '#ff5e36', '#ec4899', '#facc15', '#22c55e', '#3b82f6'];

// The canvas's own colour, behind every clip.
export function BackgroundPanel() {
  const color = useEditorStore((s) => s.backgroundColor || '#ffffff');
  const setColor = useEditorStore((s) => s.setBackgroundColor);
  return (
    <div className="vt-swatch-row" role="radiogroup" aria-label="Background colour">
      {BACKGROUND_SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={color.toLowerCase() === c}
          aria-label={c}
          className={`vt-swatch-btn${color.toLowerCase() === c ? ' is-on' : ''}`}
          style={{ background: c }}
          onClick={() => setColor(c)}
        />
      ))}
      <label className={`vt-swatch-btn vt-swatch-custom${BACKGROUND_SWATCHES.includes(color.toLowerCase()) ? '' : ' is-on'}`} title="Custom colour">
        <Palette size={16} />
        <input type="color" className="vt-hidden-input" value={color} onChange={(e) => setColor(e.target.value)} />
      </label>
    </div>
  );
}

const END_CARD_SWATCHES = ['#111111', '#ffffff', '#ff5e36', '#ec4899', '#facc15', '#22c55e', '#3b82f6'];

// A closing picture after everything else: a title, a line under it and a colour. Adding again
// redraws it (and moves it back to the end).
export function EndCardPanel() {
  const current = useEditorStore((s) => s.items.find(isEndCard));
  const [card, setCard] = useState<EndCardSettings>(() => current?.endCard || DEFAULT_END_CARD);
  const set = (patch: Partial<EndCardSettings>) => setCard((c) => ({ ...c, ...patch }));
  const place = () => {
    const { items, canvasAspectRatio, placeEndCard } = useEditorStore.getState();
    const aspect = canvasAspectRatio || 16 / 9;
    placeEndCard(endCardClip(card, renderEndCard(card, aspect), items, aspect));
    // Onto it, to see it.
    const { items: placed, setPlayhead } = useEditorStore.getState();
    setPlayhead((placed.find(isEndCard)?.startMs ?? 0) + 200);
  };
  return (
    <>
      <input className="vt-text-input" value={card.title} maxLength={60} placeholder="Title" aria-label="End card title" onChange={(e) => set({ title: e.target.value })} />
      <input className="vt-text-input vt-text-input--small" value={card.subtitle} maxLength={80} placeholder="A line under it" aria-label="End card subtitle" onChange={(e) => set({ subtitle: e.target.value })} />
      <div className="vt-swatch-row" role="radiogroup" aria-label="End card colour">
        {END_CARD_SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={card.color === c}
            aria-label={c}
            className={`vt-swatch-btn${card.color === c ? ' is-on' : ''}`}
            style={{ background: c }}
            onClick={() => set({ color: c })}
          />
        ))}
        <label className={`vt-swatch-btn vt-swatch-custom${END_CARD_SWATCHES.includes(card.color) ? '' : ' is-on'}`} title="Custom colour">
          <Palette size={16} />
          <input type="color" className="vt-hidden-input" value={card.color} onChange={(e) => set({ color: e.target.value })} />
        </label>
      </div>
      <div className="vt-chip-row">
        <button type="button" className="vt-chip is-on" onClick={place} disabled={!card.title.trim() && !card.subtitle.trim()}>
          {current ? 'Update end card' : 'Add end card'}
        </button>
        {current && <button type="button" className="vt-chip" onClick={() => useEditorStore.getState().removeItems([current.id])}>Remove</button>}
      </div>
    </>
  );
}
