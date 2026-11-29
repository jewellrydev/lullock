// The moonring: three concentric rings of moon tiles around a sleeping moon.
//
// Each ring carries one keystone tile, marked with a tiny star instead of a
// moon. The puzzle is settled when every keystone has come to rest at the top
// of the circle, under the night marker. There is no way to fail and nothing
// to beat: the rings turn for as long as you like, one slow notch at a time.

// The rings from the outside in: how many tiles each holds, the radius its
// tiles ride on, and the width of its band.
export const RING_LAYOUT = [
  { segments: 12, radius: 246, band: 56 },
  { segments: 10, radius: 180, band: 56 },
  { segments: 8, radius: 114, band: 56 },
];

// A small seeded random source, so a given seed always deals the same
// evening's puzzle (the screenshots are taken with a fixed seed).
function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deal a fresh moonring: each ring's keystone starts somewhere unremarkable
// and the ring starts turned away from settled by a few notches, so no ring
// begins the evening already at rest.
export function createMoonring(seed = 7) {
  const random = mulberry32(seed);
  const rings = RING_LAYOUT.map((layout) => {
    const keystone = Math.floor(random() * layout.segments);
    let steps = 1 + Math.floor(random() * (layout.segments - 1));
    while ((keystone + steps) % layout.segments === 0) {
      steps = (steps % (layout.segments - 1)) + 1;
    }
    return { ...layout, keystone, steps, angle: steps, glow: 0 };
  });
  return { rings };
}

// A ring is settled when its keystone tile sits in the top slot.
export function ringIsSettled(ring) {
  const turned = ((ring.steps % ring.segments) + ring.segments) % ring.segments;
  return (ring.keystone + turned) % ring.segments === 0;
}

// Turn one ring by a single notch (direction +1 clockwise, -1 back). Returns
// true when the turn brings the ring to rest on its keystone.
export function rotateRing(moonring, index, direction) {
  const ring = moonring.rings[index];
  const wasSettled = ringIsSettled(ring);
  ring.steps += direction;
  const nowSettled = ringIsSettled(ring);
  if (nowSettled && !wasSettled) ring.glow = 1;
  return nowSettled && !wasSettled;
}

export function settledCount(moonring) {
  return moonring.rings.filter(ringIsSettled).length;
}

export function moonringIsSettled(moonring) {
  return moonring.rings.every(ringIsSettled);
}

// How far the whole puzzle has come, 0 to 1: the share of rings at rest.
export function settledShare(moonring) {
  return settledCount(moonring) / moonring.rings.length;
}
