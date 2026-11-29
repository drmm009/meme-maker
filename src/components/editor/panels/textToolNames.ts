// The text's six tools (TextTools.tsx) and their names, for the tool buttons' labels and the
// writing mode's panels.
export type TextTool = 'font' | 'style' | 'color' | 'box' | 'outline' | 'effects';

export const TEXT_TOOL_LABELS: Record<TextTool, string> = {
  font: 'Fonts',
  style: 'Style',
  color: 'Colour',
  box: 'Box',
  outline: 'Outline and shadow',
  effects: 'Effects',
};

export const isTextTool = (v: unknown): v is TextTool => typeof v === 'string' && v in TEXT_TOOL_LABELS;
