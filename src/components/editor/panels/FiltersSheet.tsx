import { FiltersIcon } from './editorIcons';
import { RotateCcw } from 'lucide-react';
import { Sheet } from '../../ui';
import { useMemeEditorStore } from '../store/useMemeEditorStore';
import type { FilterValues } from '../../../data/photoFilters';
import FilterControls, { SAMPLE_IMAGE } from './FilterControls';
import { ADJUSTMENTS, PRESETS, adjustmentBase, filtersChanged } from './filterAdjustments';
import type { FilterPreset } from './filterAdjustments';
import { useSelection } from './selection';
import type { EditorActions } from './selection';

// The AI strip's Filters, for the selected image or else the meme: Presets (a photo of
// each look) or Adjust (brightness, contrast..., two to a line), and Reset in the header to go back
// to the untouched photo.
export default function FiltersSheet({ actions, onClose }: { actions: EditorActions; onClose: () => void }) {
  const imageFilters = useMemeEditorStore((s) => s.imageFilters);
  // Read by name, an older meme's `saturate` included.
  const filterValues = (imageFilters || {}) as unknown as Record<string, number | undefined>;
  const setImageFilters = useMemeEditorStore((s) => s.setImageFilters);
  const patchLayer = useMemeEditorStore((s) => s.patchLayer);
  const pushHistoryDebounced = useMemeEditorStore((s) => s.pushHistoryDebounced);
  const activeTemplate = useMemeEditorStore((s) => s.activeTemplate);
  const { id, image } = useSelection();
  const onLayer = Boolean(image && id);

  // Use the active photo or template image if available; otherwise use the colorful sample image
  const templatePhoto = activeTemplate?.type !== 'video' && activeTemplate?.mediaType !== 'video'
    ? (activeTemplate?.imageUrl || activeTemplate?.url || activeTemplate?.rawImageUrl)
    : null;
  const previewSrc = (onLayer && image?.url) || templatePhoto || SAMPLE_IMAGE;

  const layerValues = (image?.filters && typeof image.filters === 'object' ? image.filters : {}) as Record<string, number>;
  const preset = onLayer ? String(image?.filterId || 'original') : String(imageFilters?.preset || 'original');
  const value = (key: string) => Number((onLayer ? layerValues[key] : filterValues[key]) ?? (key === 'saturation' ? filterValues.saturate ?? 100 : adjustmentBase(key)));

  const applyPreset = (p: FilterPreset) => {
    if (onLayer) actions.updateActiveImageLayer({ filterId: p.id, filter: p.filterString, filters: p.values });
    else {
      setImageFilters((prev) => ({ ...prev, preset: p.id, filterString: p.filterString, ...p.values }));
      pushHistoryDebounced();
    }
  };
  // Moving a slider keeps the preset's name but drops its fixed filter string, so the values rule.
  const adjust = (key: string, v: number) => {
    if (onLayer && id) patchLayer('imageLayers', id, { filters: { ...PRESETS[0].values, ...layerValues, [key]: v }, filter: undefined });
    else {
      setImageFilters((prev) => ({ ...prev, ...({ [key]: v } as Partial<FilterValues>), filterString: '' }));
      pushHistoryDebounced();
    }
  };

  // Back to the untouched photo: the Original preset and every adjustment at its base.
  const bases = Object.fromEntries(ADJUSTMENTS.map((a) => [a.key, a.base]));
  const reset = () => {
    const original = PRESETS[0];
    if (onLayer) actions.updateActiveImageLayer({ filterId: original.id, filter: original.filterString, filters: original.values });
    else {
      setImageFilters((prev) => ({ ...prev, ...bases, preset: original.id, filterString: original.filterString, ...original.values }));
      pushHistoryDebounced();
    }
  };
  const changed = filtersChanged(preset, value);

  return (
    <Sheet Icon={FiltersIcon}
      className="ie-filters-sheet ie-tool-sheet"
      title="Filters"
      onClose={onClose}
      action={{ label: 'Reset', Icon: RotateCcw, variant: 'plain', disabled: !changed, onClick: reset }}
    >
      <FilterControls src={previewSrc} preset={preset} value={value} onPreset={applyPreset} onAdjust={adjust} />
    </Sheet>
  );
}
