import Konva from 'konva';

// How a selected layer's box looks on the preview (every Transformer in the video editor), as the
// image editor's (canvas/render/handles.js): a rounded orange frame (radius 10) with a soft shadow,
// fitted to a text's box and 6px clear of a picture; one resize dot on the bottom-right corner, white
// ringed in orange; slim white bars ringed in orange on the sides (a text's and a sticker's left and
// right, a photo's or video's all four); and a
// dark action pill floating above the top: Copy, Rotate (Konva's rotate knob, dragged) and a red
// Delete, turning with the layer. Turning snaps to straight angles. Sizes are in screen pixels (the Transformer draws
// unscaled).

const FRAME = '#ff5a36';
const DELETE = '#ff6b61';
const PILL_BG = 'rgba(28, 28, 30, 0.94)';
const PILL_RULE = 'rgba(255, 255, 255, 0.22)';
const FRAME_WIDTH = 2;
const RADIUS = 10;
const HANDLE = 14;
const SIDE_LONG = 18;
const SIDE_SHORT = 6;
// The action pill: its buttons this far apart (Rotate in the middle), each reaching halfway to the
// next; the pill this tall.
const PILL_STEP = 38;
const PILL_H = 34;
const PILL_W = PILL_STEP * 2 + 40;
const ROTATER = PILL_STEP;
// Extra touch area round each handle.
const TOUCH = 18;
// A side handle's touch band: this wide, and up to this long.
const SIDE_ZONE = 32;
const SIDE_ZONE_MAX = 64;
const SIDES = ['middle-left', 'middle-right', 'top-center', 'bottom-center'];

// Lucide's copy and trash-2, as one path each (24-unit box).
const COPY_ICON = 'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2';
const TRASH_ICON = 'M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6';

const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const cornerOf = (anchor: Konva.Node) => CORNERS.find((n) => anchor.hasName(n)) || 'bottom-right';
const cornerHeld = (shape: Konva.Node) => (shape.getParent() as Konva.Transformer | null)?.getActiveAnchor?.() === cornerOf(shape);

// A corner resize handle: a white dot ringed in orange; solid orange while held.
function drawCorner(ctx: Konva.Context, shape: Konva.Shape) {
  const r = shape.width() / 2;
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStrokeShape(shape);
}

const isSide = (anchor: Konva.Rect) => ['top-center', 'bottom-center', 'middle-left', 'middle-right'].some((n) => anchor.hasName(n));

// Lucide's rotate-cw (24-unit box): an open circle with an arrowhead at its end.
const ROTATE_ICON = 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5';
let rotateIcon: Path2D | null = null;

const turning = (shape: Konva.Node) => (shape.getParent() as Konva.Transformer | null)?.getActiveAnchor?.() === 'rotater';

// The rotate knob, the pill's middle button: a white turning arrow on the pill (an orange disc under
// it while it turns).
function drawRotater(ctx: Konva.Context, shape: Konva.Shape) {
  const r = shape.width() / 2;
  if (turning(shape)) {
    ctx.beginPath();
    ctx.arc(r, r, PILL_H / 2 - 3, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillShape(shape);
  }
  if (typeof Path2D === 'undefined') return;
  rotateIcon ??= new Path2D(ROTATE_ICON);
  const native = ctx._context;
  const size = 17;
  native.save();
  native.translate(r - size / 2, r - size / 2);
  native.scale(size / 24, size / 24);
  native.shadowColor = 'transparent';
  native.strokeStyle = '#ffffff';
  native.lineWidth = 2.4;
  native.lineCap = 'round';
  native.lineJoin = 'round';
  native.stroke(rotateIcon);
  native.restore();
}

// Its touch area: the disc alone (the arrow is drawn on the picture only).
function hitRotater(ctx: Konva.Context, shape: Konva.Shape) {
  const r = shape.width() / 2;
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStrokeShape(shape);
}

function styleAnchor(anchor: Konva.Rect) {
  const rotater = anchor.hasName('rotater');
  const corner = !rotater && !isSide(anchor);
  let w = HANDLE;
  let h = HANDLE;
  if (corner) {
    w = HANDLE;
    h = HANDLE;
  } else if (rotater) {
    w = ROTATER;
    h = ROTATER;
  } else if (isSide(anchor)) {
    const across = anchor.hasName('top-center') || anchor.hasName('bottom-center');
    w = across ? SIDE_LONG : SIDE_SHORT;
    h = across ? SIDE_SHORT : SIDE_LONG;
  }
  anchor.width(w);
  anchor.height(h);
  // Centred on the frame's line, which sits `padding` outside the layer (as Konva places them; the
  // rotater's padding is in its position instead).
  const tr = anchor.getParent() as Konva.Transformer | null;
  const pad = rotater ? 0 : tr?.padding() || 0;
  const name = anchor.name();
  // A corner handle sits on the frame's corner.
  const inset = 0;
  const dx = name.includes('left') ? pad - inset : name.includes('right') ? inset - pad : 0;
  const dy = name.includes('top') ? pad - inset : name.includes('bottom') ? inset - pad : 0;
  anchor.offsetX(w / 2 + dx);
  anchor.offsetY(h / 2 + dy);
  anchor.cornerRadius(Math.min(w, h) / 2);
  anchor.fill(rotater ? FRAME : corner && cornerHeld(anchor) ? FRAME : '#ffffff');
  anchor.stroke(rotater ? 'transparent' : FRAME);
  anchor.strokeWidth(corner ? 2.5 : 1.5);
  anchor.shadowColor('#000000');
  anchor.shadowBlur(rotater ? 0 : 6);
  anchor.shadowOpacity(rotater ? 0 : 0.35);
  anchor.shadowOffsetY(1);
  // The pill's buttons meet halfway between them, so their touch areas don't overlap.
  anchor.hitStrokeWidth(rotater ? 0 : TOUCH);
  if (rotater) {
    anchor.sceneFunc(drawRotater);
    anchor.hitFunc(hitRotater);
  } else if (corner) {
    anchor.sceneFunc(drawCorner);
    anchor.hitFunc(hitRotater);
  } else if (isSide(anchor)) {
    // Its touch area: a band half the frame's side long (the buttons and corner handles keep the
    // rest), drawn over them, so it's easy to catch even on one line of text.
    const back = tr?.findOne('.back');
    const across = anchor.hasName('top-center') || anchor.hasName('bottom-center');
    const side = Math.abs(((across ? back?.width() : back?.height()) || 0) + (tr?.padding() || 0) * 2);
    const along = Math.max(across ? w : h, Math.min(SIDE_ZONE_MAX, side / 2));
    anchor.hitFunc((ctx, shape) => {
      const bw = across ? along : SIDE_ZONE;
      const bh = across ? SIDE_ZONE : along;
      ctx.beginPath();
      ctx.rect((w - bw) / 2, (h - bh) / 2, bw, bh);
      ctx.closePath();
      ctx.fillShape(shape);
    });
  }
}

// The frame: a rounded rectangle round the layer and its padding.
function drawFrame(ctx: Konva.Context, shape: Konva.Shape) {
  const pad = (shape.getParent() as Konva.Transformer).padding();
  const w = shape.width() + pad * 2;
  const h = shape.height() + pad * 2;
  const r = Math.max(0, Math.min(RADIUS, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.roundRect(-pad, -pad, w, h, r);
  ctx.fillStrokeShape(shape);
}

// The handles a text and a sticker have (as the image editor's): the side bars left and right, and
// the resize dot at the bottom-right.
export const TEXT_ANCHORS = ['middle-left', 'middle-right', 'bottom-right'];
export const STICKER_ANCHORS = TEXT_ANCHORS;

export const SELECTION_PROPS = {
  borderStroke: FRAME,
  borderStrokeWidth: FRAME_WIDTH,
  // A little room between a picture and its frame (a text's frame fits its box: CanvasText).
  padding: 6,
  rotateLineVisible: false,
  // The action pill's middle, this far above the frame, so the pill clears it.
  rotateAnchorOffset: 32,
  rotationSnaps: [0, 90, 180, 270],
  rotationSnapTolerance: 5,
  // Copy and Delete are in the action pill above; a photo's or video's side bars on all four sides and
  // one resize dot.
  enabledAnchors: ['middle-left', 'middle-right', 'top-center', 'bottom-center', 'bottom-right'],
  anchorStyleFunc: styleAnchor,
};

// One of the pill's buttons (Copy, Delete): its icon on the pill, its touch area a disc reaching
// halfway to the next button.
function pillButton(colour: string, icon: string, label: string, run: () => void) {
  const button = new Konva.Group({ name: `vt-sel-btn vt-sel-${label}` });
  button.add(new Konva.Circle({ radius: PILL_STEP / 2, fill: 'rgba(0, 0, 0, 0)', hitStrokeWidth: 0 }));
  button.add(new Konva.Path({
    data: icon, stroke: colour, strokeWidth: 2.2, lineCap: 'round', lineJoin: 'round',
    scaleX: 0.7, scaleY: 0.7, offsetX: 12, offsetY: 12, listening: false,
  }));
  button.on('pointerdown mousedown touchstart', (e) => { e.cancelBubble = true; });
  button.on('click tap', (e) => {
    e.cancelBubble = true;
    run();
  });
  button.on('mouseenter', () => { const s = button.getStage(); if (s) s.container().style.cursor = 'pointer'; });
  button.on('mouseleave', () => { const s = button.getStage(); if (s) s.container().style.cursor = ''; });
  return button;
}

interface SelectionActions { onDuplicate: () => void; onDelete: () => void }

// The pill behind the three buttons: dark, rounded, with hairlines between the buttons.
function pillBack() {
  const w = PILL_W;
  const pill = new Konva.Group({ name: 'vt-sel-pill', listening: false });
  pill.add(new Konva.Rect({
    x: -w / 2, y: -PILL_H / 2, width: w, height: PILL_H, cornerRadius: PILL_H / 2, fill: PILL_BG,
    shadowColor: '#000000', shadowBlur: 10, shadowOpacity: 0.4, shadowOffsetY: 2,
  }));
  for (const dx of [-PILL_STEP / 2, PILL_STEP / 2]) {
    pill.add(new Konva.Line({ points: [dx, -8, dx, 8], stroke: PILL_RULE, strokeWidth: 1 }));
  }
  return pill;
}

// Dresses a Transformer once it has its nodes: the rounded frame with its shadow, and the action
// pill round the rotate knob (its back, Copy on the left, Delete on the right), kept with the knob as
// the box moves, resizes and turns.
export function decorateSelection(tr: Konva.Transformer | null, actions: SelectionActions) {
  if (!tr) return;
  const back = tr.findOne('.back') as Konva.Shape | undefined;
  if (back) {
    back.sceneFunc(drawFrame);
    back.shadowColor('#000000');
    back.shadowBlur(6);
    back.shadowOpacity(0.35);
    back.shadowForStrokeEnabled(true);
  }
  if (tr.findOne('.vt-sel-btn')) return;
  const pill = pillBack();
  const copy = pillButton('#ffffff', COPY_ICON, 'duplicate', actions.onDuplicate);
  const remove = pillButton(DELETE, TRASH_ICON, 'delete', actions.onDelete);
  // Transformer.add refuses outside nodes once it is built; the group's own add takes them (one
  // at a time: with several it calls tr.add again for each).
  Konva.Group.prototype.add.call(tr, pill);
  Konva.Group.prototype.add.call(tr, copy);
  Konva.Group.prototype.add.call(tr, remove);
  const place = () => {
    // The pill sits on the rotate knob (Konva places it, a flipped box included).
    const knob = tr.findOne('.rotater');
    const at = { x: knob?.x() || 0, y: knob?.y() || 0 };
    pill.position(at);
    copy.position({ x: at.x - PILL_STEP, y: at.y });
    remove.position({ x: at.x + PILL_STEP, y: at.y });
    // Under everything but the frame; the knob and buttons over it.
    pill.moveToBottom();
    back?.moveToBottom();
    copy.moveToTop();
    remove.moveToTop();
    // The side handles' bands over the buttons and corners (see styleAnchor).
    SIDES.forEach((name) => tr.findOne(`.${name}`)?.moveToTop());
    angle.moveToTop();
  };
  // While turning: the angle in a small dark pill.
  const angle = new Konva.Label({ name: 'vt-sel-angle', visible: false, listening: false });
  angle.add(new Konva.Tag({ fill: 'rgba(28, 28, 30, 0.88)', cornerRadius: 11, pointerDirection: 'none' }));
  angle.add(new Konva.Text({ text: '0°', fontSize: 13, fontStyle: 'bold', fontFamily: 'system-ui, sans-serif', fill: '#ffffff', padding: 5, align: 'center' }));
  Konva.Group.prototype.add.call(tr, angle);
  const showAngle = () => {
    const on = tr.getActiveAnchor() === 'rotater';
    angle.visible(on);
    if (!on) return;
    const back = tr.findOne('.back');
    const deg = Math.round(((tr.rotation() % 360) + 360) % 360);
    (angle.getText() as Konva.Text).text(`${deg === 360 ? 0 : deg}°`);
    angle.offsetX(angle.width() / 2);
    angle.offsetY(angle.height() / 2);
    // In the middle of the layer (always on the canvas), kept upright on screen.
    angle.position({ x: (back?.width() || 0) / 2, y: (back?.height() || 0) / 2 });
    angle.rotation(-tr.rotation());
  };
  tr.on('transform.vtangle', showAngle);
  tr.on('transformend.vtangle', () => { angle.visible(false); tr.getLayer()?.batchDraw(); });
  // The pill above the box, or, with no room for it above on the stage (a clip filling the canvas,
  // a text at its very top), just inside the box's top edge, so Copy, Rotate and Delete stay in view.
  const roomAbove = () => {
    const node = tr.nodes()[0];
    if (!node) return true;
    return node.getClientRect().y - tr.padding() >= SELECTION_PROPS.rotateAnchorOffset + PILL_H / 2;
  };
  const update = tr.update.bind(tr);
  tr.update = () => {
    if (held.has(tr)) return;
    const offset = roomAbove() ? SELECTION_PROPS.rotateAnchorOffset : -(PILL_H / 2 + 12);
    if (tr.rotateAnchorOffset() !== offset) tr.rotateAnchorOffset(offset);
    update();
    place();
  };
  tr.update();
}

const held = new WeakSet<Konva.Transformer>();

// Runs `change` (several attributes set on the selected node) with the box laid out once at the
// end, not once per attribute: each one would otherwise lay out every handle again.
export function holdSelection(tr: Konva.Transformer | null | undefined, change: () => void) {
  if (!tr) {
    change();
    return;
  }
  held.add(tr);
  try {
    change();
  } finally {
    held.delete(tr);
    tr.update();
  }
}
