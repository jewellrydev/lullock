// The closing breathing cue: four slow breaths, then good night.
//
// When the moonring settles, the session ends not with a fanfare but with a
// short guided breath: a soft circle that swells as you breathe in, rests as
// you hold, and sinks as you breathe out — four times, at a sleeper's pace.
// The cue is a pure function of the seconds since it began, so a screenshot
// can freeze it mid-breath.

export const BREATH_COUNT = 4;

// One breath: in for four counts, a short hold, out for six.
export const BREATH_PHASES = [
  { label: 'breathe in', seconds: 4 },
  { label: 'hold', seconds: 2 },
  { label: 'breathe out', seconds: 6 },
];

const BREATH_SECONDS = BREATH_PHASES.reduce((sum, phase) => sum + phase.seconds, 0);

// Where the cue stands `elapsed` seconds in: which breath, which phase, the
// words to show, and how wide the circle stands (0 at rest, 1 fully drawn).
export function breathingAt(elapsed) {
  if (elapsed >= BREATH_COUNT * BREATH_SECONDS) {
    return { finished: true, breath: BREATH_COUNT, label: 'good night', scale: 0.35 };
  }
  const breath = Math.floor(elapsed / BREATH_SECONDS);
  let rest = elapsed - breath * BREATH_SECONDS;
  for (const phase of BREATH_PHASES) {
    if (rest < phase.seconds) {
      const through = rest / phase.seconds;
      let scale;
      if (phase.label === 'breathe in') scale = 0.35 + 0.65 * easeInOut(through);
      else if (phase.label === 'hold') scale = 1;
      else scale = 1 - 0.65 * easeInOut(through);
      return { finished: false, breath: breath + 1, label: phase.label, scale };
    }
    rest -= phase.seconds;
  }
  return { finished: true, breath: BREATH_COUNT, label: 'good night', scale: 0.35 };
}

function easeInOut(t) {
  return t * t * (3 - 2 * t);
}
