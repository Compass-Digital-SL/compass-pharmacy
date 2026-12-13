// Pure maths for the FOLDLINE leaflet story. No DOM, no three.js, so tests can import it.

export const PANELS = 6;
export const CHAPTERS = 6;

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

// s runs 0..CHAPTERS through the pinned story. Chapter k covers [k, k+1).
export function chapterOf(s) {
  const k = Math.min(CHAPTERS - 1, Math.max(0, Math.floor(s)));
  return { k, t: clamp(s - k) };
}

// How open panel i is (0 = folded flat onto the one before it, 1 = open).
// Panel 0 is the cover and is always open. Panel i opens during the first
// 40% of chapter i.
export function unfoldOf(i, s) {
  if (i === 0) return 1;
  return smooth((s - i) / 0.4);
}

// Relative hinge angle between panel i-1 and panel i, in radians.
// Accordion (zigzag) fold: neighbours fold in opposite directions, and a
// fully open leaflet keeps a slight zigzag so it reads as folded paper.
export const OPEN_ZIGZAG = 0.075;
export function hingeAngle(i, f) {
  if (i === 0) return 0;
  const dir = i % 2 === 1 ? 1 : -1;
  const closed = Math.PI * 0.985;
  const open = OPEN_ZIGZAG;
  return dir * lerp(closed, open, f);
}

// How far the camera has pushed into chapter k's photo (0 = framing the
// panel, 1 = inside the photo).
export function pushOf(t) {
  return smooth((t - 0.55) / 0.4);
}

// Whether capsule k has popped out of the blister pack.
export function capsuleOut(k, s) {
  return smooth((s - k - 0.35) / 0.3);
}

// Camera distance from a panel for a given push.
export function cameraDistance(push, aspect) {
  const frame = aspect < 0.8 ? 4.0 : 2.55;
  const inside = 0.62;
  return lerp(frame, inside, push);
}
