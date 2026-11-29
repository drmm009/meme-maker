// Speech bubbles on the video editor's text (video-editor/VideoBubblePanel): the image editor's bubble
// styles (editor/panels/bubblePresets) as changes to a text clip.
import { bubbleLook } from '../components/editor/panels/bubblePresets';
import { DEFAULT_TEXT_LOOK } from './textBitmap';

const STAGE_W = 800;

// A text clip turned into a style's bubble (as the image editor's handleApplyBubbleStyle on plain
// text): its fill, text colour, font and outline, the bubble's wrap width on the 800-wide stage, and
// the looks a bubble doesn't draw cleared.
export const videoBubblePatch = (styleId: string) => {
  const look = bubbleLook(styleId);
  return {
    bubbleStyle: styleId,
    bgColor: look.bgColor,
    bgStyle: undefined,
    color: look.textColor,
    fontFamily: look.fontFamily,
    stroke: look.stroke,
    strokeWidth: look.strokeWidth,
    width: Math.round(look.width * STAGE_W),
    gradient: null,
    effect: undefined,
    curve: 0,
  };
};

// Back to plain meme text, its words kept (the image editor's handleRemoveBubble).
export const plainTextPatch = () => ({
  bubbleStyle: undefined,
  bgColor: undefined,
  color: DEFAULT_TEXT_LOOK.color,
  stroke: DEFAULT_TEXT_LOOK.stroke,
  strokeWidth: undefined,
  fontFamily: DEFAULT_TEXT_LOOK.fontFamily,
  width: undefined,
});
