import MakerPicks from '../../makers/MakerPicks';
import { filterTemplates } from '../panels/mediaPickers';
import type { EditorActions } from '../panels/selection';
import { useEditorUiStore } from '../store/useEditorUiStore';
import type { EditorTemplate } from '../store/useMemeEditorStore';
import './memeWords.css';

const COUNT = 10;

/** The most popular memes in a row under a blank canvas, to start from at one tap: the meme opens in its own shape with
    its own words to change. See all is the Templates sheet, whose pick does the same while the canvas is blank
    (EditorPanels). */
export default function StartTemplates({ actions }: { actions: EditorActions }) {
  const templates = useEditorUiStore((s) => s.openSourceTemplates);
  const openSheet = useEditorUiStore((s) => s.openSheet);
  const popular = filterTemplates(templates, '', 'all', []).filter((t) => t.category !== 'social' && t.type !== 'video' && t.imageUrl).slice(0, COUNT);
  if (!popular.length) return null;
  return (
    <div className="ie-start-picks">
      <MakerPicks
        title="Or start from a meme"
        oneRow
        picks={popular.map((t) => ({ id: String(t.id), name: t.name || 'Meme', src: t.previewUrl || t.imageUrl }))}
        onPick={(id) => { const t = popular.find((m) => String(m.id) === id); if (t) actions.handleChangeMeme({ ...t } as EditorTemplate); }}
        onSeeAll={() => openSheet('templates')}
      />
    </div>
  );
}
