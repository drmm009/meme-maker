import { THEME_BADGE_BG, accentOf, drawLayerDot, drawLayerPill, drawLockedFrame, drawSelectionBox, drawSideHandle } from './handles';
import { textFrameWidth } from '../interaction/layerBoxes';
import { isColorDark } from '../../../utils/captionLayout';
import { drawCurvedText, drawRoundRect, drawTextLineWithEffect, type TextFill } from '../draw/text';
import { drawWhatsAppCard, getWhatsAppCardHeight } from '../draw/socialCards/whatsapp';
import { drawBreakingNewsChyron, getBreakingNewsHeight } from '../draw/chyron';
import { drawTweetCard, getTweetCardHeight } from '../draw/socialCards/tweet';
import { drawInstagramCard, getInstagramCardHeight } from '../draw/socialCards/instagram';
import { drawSpeechBubble } from '../draw/speechBubble';
import { captionGradient, ensureIndicFonts, underlineMetrics } from '../draw/captionFont';
import { sameColor } from '../../../utils/sameColor';
import { captionTextLayout } from './captionTextLayout';
import type { MemeCaption } from '../../../model/memeDocument';
import type { SceneCanvas } from '../interaction/hitTest';
import type { DragRef, LayerPaintOptions, Ref } from './sceneTypes';

interface CaptionOptions extends Pick<LayerPaintOptions, 'activeLayerId' | 'isDrawingMode' | 'reportActiveBox' | 'reportBox' | 'setActiveHandleDrawer' | 'targetCtx'> {
  canvas: SceneCanvas;
  layer: MemeCaption;
  getCaptionCenterY: (cap: MemeCaption, canvas?: SceneCanvas | null) => number;
  // The handle being dragged, for the size or angle badge beside it.
  isDragging: Ref<boolean>;
  dragTarget: DragRef;
}

export function paintCaption({
  activeLayerId, canvas, dragTarget, getCaptionCenterY, isDragging, isDrawingMode, layer,
  reportActiveBox, reportBox, setActiveHandleDrawer, targetCtx
}: CaptionOptions): void {
  const cap = layer;
let cx = (cap.x ?? 0.5) * canvas.width;
let cy = getCaptionCenterY(cap, canvas);
if (cap.isWhatsAppCard) {
  const cardW = Math.max(180, (cap.width || 0.82) * canvas.width);
  const halfW = cardW / 2;
  const minPadX = 14;
  if (cardW <= canvas.width - minPadX * 2) {
    cx = Math.max(halfW + minPadX, Math.min(canvas.width - halfW - minPadX, cx));
  }
}

targetCtx.save();
targetCtx.translate(cx, cy);
if (cap.rotation) targetCtx.rotate(cap.rotation * Math.PI / 180);

// Text opacity support (0.0 to 1.0)
let opacity = 1;
if (cap.opacity !== undefined && cap.opacity !== null) {
  const num = Number(cap.opacity);
  if (!isNaN(num)) {
    opacity = num > 1 ? num / 100 : num;
    opacity = Math.max(0, Math.min(1, opacity));
  }
}
targetCtx.globalAlpha = opacity;

// Text blur support (px)
if (cap.blur && Number(cap.blur) > 0) {
  targetCtx.filter = `blur(${Number(cap.blur)}px)`;
} else {
  targetCtx.filter = 'none';
}

ensureIndicFonts(cap.text, () => window.__memeCanvasForceRender?.());
// The font, the wrapped lines and the box round them (shared with the cursor while typing).
const layout = captionTextLayout(targetCtx, cap, canvas.width);
const { fontSize, align, maxLineWidth, isBubble, hasBg, lineHeight, totalHeight, startY } = layout;
const lines = layout.lines.map((line) => line.text);
let { boxWidth, boxHeight } = layout;
// The frame its handles sit on: for a word or two of plain text, wider than the words.
let frameWidth = boxWidth;

if (cap.isBreakingNews) {
  boxWidth = Math.max(300 * (cap.chyronScale || 1), (cap.width || 0.94) * canvas.width);
  boxHeight = getBreakingNewsHeight(cap);
  drawBreakingNewsChyron(targetCtx, boxWidth, cap);
} else if (cap.isTweetCard) {
  boxWidth = Math.max(180, (cap.width || 0.88) * canvas.width);
  boxHeight = getTweetCardHeight(targetCtx, cap, boxWidth);
  drawTweetCard(targetCtx, boxWidth, cap);
} else if (cap.isInstagramCard) {
  boxWidth = Math.max(180, (cap.width || 0.88) * canvas.width);
  boxHeight = getInstagramCardHeight(targetCtx, cap, boxWidth);
  drawInstagramCard(targetCtx, boxWidth, cap);
} else if (cap.isWhatsAppCard) {
  boxWidth = Math.max(180, (cap.width || 0.84) * canvas.width);
  boxHeight = getWhatsAppCardHeight(targetCtx, cap, boxWidth);
  drawWhatsAppCard(targetCtx, boxWidth, cap);
} else {
  frameWidth = textFrameWidth(cap, hasBg, boxWidth, canvas.width);
  let bgFillColor = '#ffffff';
  if (isBubble) {
    const boxStartX = - boxWidth / 2;
    const boxStartY = - boxHeight / 2;
    const bubbleFill = cap.bgColor === 'black' ? '#000000' : (cap.bgColor || '#ffffff');
    const bubbleBorder = cap.stroke && cap.stroke !== 'transparent' ? cap.stroke : (bubbleFill === '#000000' ? '#ffffff' : '#000000');
    const bubbleStrokeWidth = cap.strokeWidth || 3;
    drawSpeechBubble(targetCtx, boxStartX, boxStartY, boxWidth, boxHeight, cap.bubbleStyle, bubbleFill, bubbleBorder, bubbleStrokeWidth);
  } else if (hasBg) {
    targetCtx.save();
    // (A box has a colour: hasBg.)
    bgFillColor = cap.bgColor === 'white' ? '#ffffff' : (cap.bgColor === 'black' ? '#000000' : cap.bgColor || bgFillColor);
    targetCtx.fillStyle = bgFillColor;

    if (cap.bgStyle === 'banner') {
      // Full-width edge-to-edge banner across the canvas
      const bannerPadY = Math.max(14, fontSize * 0.28);
      const bannerH = totalHeight + bannerPadY * 2;
      const bannerY = startY - lineHeight / 2 - bannerPadY;
      const bannerX = -cx;
      const bannerW = canvas.width;
      targetCtx.fillRect(bannerX, bannerY, bannerW, bannerH);
    } else {
      // Box style: clean padded rounded rectangle enclosing the text
      const boxStartX = - boxWidth / 2;
      const boxStartY = - boxHeight / 2;
      const r = Math.min(8, fontSize * 0.15);
      drawRoundRect(targetCtx, boxStartX, boxStartY, boxWidth, boxHeight, r);
    }
    targetCtx.restore();
  }

  // Determine text color with smart contrast for White / Black BG and Bubbles
  let textColor: TextFill = cap.color || '#ffffff';
  if (isBubble) {
    if (cap.bubbleStyle === 'imessage-send' || cap.bubbleStyle === 'imessage-sms' || cap.bubbleStyle === 'whatsapp-send' || cap.bubbleStyle === 'action-red') {
      textColor = '#ffffff';
    } else if (cap.bubbleStyle === 'whatsapp-light-send' || cap.bubbleStyle === 'whatsapp-light-receive') {
      textColor = '#111b21';
    } else if (cap.bubbleStyle === 'action-neon') {
      textColor = '#38bdf8';
    } else if (cap.bubbleStyle === 'imessage-receive' || cap.bubbleStyle === 'imessage-dark') {
      textColor = isColorDark(cap.bgColor) ? '#ffffff' : '#000000';
    } else if (cap.bubbleStyle === 'whatsapp-receive') {
      textColor = isColorDark(cap.bgColor) ? '#ffffff' : '#111b21';
    } else {
      const bubbleFill = cap.bgColor === 'black' ? '#000000' : (cap.bgColor || '#ffffff');
      textColor = isColorDark(bubbleFill) ? '#ffffff' : '#000000';
    }
  } else if (cap.bgColor === 'white' && typeof textColor === 'string' && (textColor.toLowerCase() === '#ffffff' || textColor.toLowerCase() === '#fff' || textColor === 'white')) {
    textColor = '#000000';
  } else if (cap.bgColor === 'black' && typeof textColor === 'string' && (textColor.toLowerCase() === '#000000' || textColor.toLowerCase() === '#000' || textColor === 'black')) {
    textColor = '#ffffff';
  }
  // A gradient fill replaces the colour (not on bubbles, whose text colour follows the bubble).
  const gradientFill = isBubble ? null : captionGradient(targetCtx, cap, maxLineWidth);
  if (gradientFill) textColor = gradientFill;

  // No outline in the text's own colour (it would only thicken the letters): skipped then, as is
  // one matching the text's box.
  const stroke = cap.stroke || '';
  const shouldStroke = Boolean(stroke) && stroke !== 'transparent' && !sameColor(stroke, textColor)
    && (!hasBg || (stroke !== cap.bgColor && stroke !== bgFillColor));
  const { textAnchorX } = layout;

  // The caption's own drop shadow, under every line (the text effects may add their own).
  targetCtx.save();
  const shadowSize = cap.shadowSize || 0;
  if (shadowSize > 0) {
    targetCtx.shadowColor = cap.shadowColor || 'rgba(0, 0, 0, 0.8)';
    targetCtx.shadowBlur = shadowSize;
    targetCtx.shadowOffsetX = Math.round(shadowSize * 0.35);
    targetCtx.shadowOffsetY = Math.round(shadowSize * 0.35);
  }
  lines.forEach((line, index) => {
    const ly = startY + index * lineHeight;

    if (cap.curve && Math.abs(cap.curve) > 0) {
      drawCurvedText(
        targetCtx,
        line,
        cap.curve,
        ly,
        textAnchorX,
        fontSize,
        shouldStroke,
        stroke,
        cap.strokeWidth || Math.max(3, fontSize / 7),
        textColor,
        cap.effect
      );
    } else {
      drawTextLineWithEffect(
        targetCtx,
        line,
        textAnchorX,
        ly,
        fontSize,
        shouldStroke,
        stroke,
        cap.strokeWidth || Math.max(3, fontSize / 7),
        textColor,
        cap.effect
      );
      if (cap.underline && line.trim()) {
        const w = targetCtx.measureText(line).width;
        const x0 = align === 'left' ? textAnchorX : align === 'right' ? textAnchorX - w : textAnchorX - w / 2;
        const { offset, thickness } = underlineMetrics(fontSize);
        targetCtx.save();
        if (shouldStroke) {
          targetCtx.strokeStyle = stroke;
          targetCtx.lineWidth = Math.max(2, (cap.strokeWidth || fontSize / 7) / 2);
          targetCtx.strokeRect(x0, ly + offset, w, thickness);
        }
        targetCtx.fillStyle = textColor;
        targetCtx.fillRect(x0, ly + offset, w, thickness);
        targetCtx.restore();
      }
    }
  });
  targetCtx.restore();
}

reportBox?.(cap.id, { x: cx, y: cy, w: boxWidth, h: boxHeight });
if (cap.id === activeLayerId && !isDrawingMode) {
  const rot = cap.rotation || 0;
  if (cap.isBreakingNews || cap.isTweetCard || cap.isInstagramCard || cap.isWhatsAppCard) frameWidth = boxWidth;
  reportActiveBox?.({ x: cx, y: cy, w: frameWidth, h: boxHeight, rotation: rot });
  setActiveHandleDrawer((uiCtx) => {
    uiCtx.save();
    uiCtx.translate(cx, cy);
    if (rot) uiCtx.rotate((rot * Math.PI) / 180);
    uiCtx.globalAlpha = 1.0;
    const boxX = - frameWidth / 2;
    const boxY = - boxHeight / 2;

    if (cap.locked) {
      drawLockedFrame(uiCtx, frameWidth, boxHeight);
      uiCtx.restore();
      return;
    }

    // The frame, side bars to stretch the text box, the resize dot and the action pill.
    drawSelectionBox(uiCtx, boxX, boxY, frameWidth, boxHeight, 10);
    drawSideHandle(uiCtx, boxX, 0, true);
    drawSideHandle(uiCtx, boxX + frameWidth, 0, true);
    drawLayerDot(uiCtx, cap, cx, cy, boxX + frameWidth, boxY + boxHeight);
    drawLayerPill(uiCtx, cap, cx, cy, boxHeight / 2, dragTarget.current);

    // Live Dimension / Size pill feedback during drag
    if (isDragging.current && dragTarget.current?.id === cap.id && dragTarget.current?.type?.startsWith('resize_caption_')) {
      uiCtx.save();
      const isWidthResize = dragTarget.current.type === 'resize_caption_l' || dragTarget.current.type === 'resize_caption_r';
      const label = isWidthResize
        ? `Width: ${Math.round(frameWidth)}px`
        : `Font: ${Math.round(cap.fontSize || 50)}px`;
      uiCtx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      const tw = uiCtx.measureText(label).width;
      const pw = tw + 18;
      const ph = 24;
      const py = boxY + boxHeight + 16;

      uiCtx.shadowColor = 'rgba(0, 0, 0, 0.4)';
      uiCtx.shadowBlur = 6;
      uiCtx.shadowOffsetY = 2;
      uiCtx.fillStyle = THEME_BADGE_BG;
      uiCtx.beginPath();
      if (uiCtx.roundRect) {
        uiCtx.roundRect(-pw / 2, py, pw, ph, 12);
      } else {
        uiCtx.rect(-pw / 2, py, pw, ph);
      }
      uiCtx.fill();

      uiCtx.strokeStyle = accentOf(uiCtx);
      uiCtx.lineWidth = 1.5;
      uiCtx.stroke();

      uiCtx.fillStyle = accentOf(uiCtx);
      uiCtx.textAlign = 'center';
      uiCtx.textBaseline = 'middle';
      uiCtx.fillText(label, 0, py + ph / 2);
      uiCtx.restore();
    } else if (isDragging.current && dragTarget.current?.id === cap.id && dragTarget.current?.type === 'rotate_caption') {
      uiCtx.save();
      const label = `${Math.round(((rot % 360) + 360) % 360)}°`;
      uiCtx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      const tw = uiCtx.measureText(label).width;
      const pw = tw + 18;
      const ph = 24;
      const py = boxY - 54;

      uiCtx.shadowColor = 'rgba(0, 0, 0, 0.4)';
      uiCtx.shadowBlur = 6;
      uiCtx.shadowOffsetY = 2;
      uiCtx.fillStyle = THEME_BADGE_BG;
      uiCtx.beginPath();
      if (uiCtx.roundRect) {
        uiCtx.roundRect(-pw / 2, py, pw, ph, 12);
      } else {
        uiCtx.rect(-pw / 2, py, pw, ph);
      }
      uiCtx.fill();

      uiCtx.strokeStyle = accentOf(uiCtx);
      uiCtx.lineWidth = 1.5;
      uiCtx.stroke();

      uiCtx.fillStyle = accentOf(uiCtx);
      uiCtx.textAlign = 'center';
      uiCtx.textBaseline = 'middle';
      uiCtx.fillText(label, 0, py + ph / 2);
      uiCtx.restore();
    }
    uiCtx.restore();
  });
}

targetCtx.restore();
}
