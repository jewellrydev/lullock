// Lullock's session: one slow rotating puzzle that dims and quiets, then a
// short breathing cue, then sleep.
//
// The session has four standings — title, play, breathe, goodnight — and no
// score, no timer on show and no way to lose. While the player turns the
// rings toward rest, the session's progress (the rings settled, and the
// evening wearing on) deepens the dimming and the hush together. When the
// last ring settles, the game waits a breath and closes on the breathing cue.
//
// The page also answers ?shot=start|play|end (with ?seed=) by freezing one
// standing of the session, which is how the maker's screenshots are taken.

import { createMoonring, rotateRing, moonringIsSettled, settledShare } from './moonring.js';
import { brightnessFor, Hush } from './nightfall.js';
import { breathingAt } from './breathing.js';
import { createStarfield, drawScene } from './render.js';

const DESIGN_WIDTH = 1280;
const DESIGN_HEIGHT = 720;
// The evening wears on over about four unhurried minutes if the rings are
// left alone; settling them brings the night down sooner.
const EVENING_SECONDS = 240;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');

const hush = new Hush();
const stars = createStarfield();

const session = {
  phase: 'title',
  moonring: createMoonring(seed),
  selected: 1,
  startedAt: null,
  settledAt: null,
  breathingStartedAt: null,
  progress: 0,
};

function fitCanvas() {
  const scale = Math.min(window.innerWidth / DESIGN_WIDTH, window.innerHeight / DESIGN_HEIGHT);
  canvas.width = Math.round(DESIGN_WIDTH * scale * window.devicePixelRatio);
  canvas.height = Math.round(DESIGN_HEIGHT * scale * window.devicePixelRatio);
}
window.addEventListener('resize', () => {
  fitCanvas();
  if (shot) drawFrozen();
});
fitCanvas();

function viewAt(seconds) {
  const dim = 1 - brightnessFor(session.progress);
  const view = {
    width: DESIGN_WIDTH,
    height: DESIGN_HEIGHT,
    phase: session.phase,
    moonring: session.moonring,
    selected: session.phase === 'play' ? session.selected : -1,
    dim,
    seconds,
    stars,
    breath: null,
  };
  if (session.phase === 'breathe' || session.phase === 'goodnight') {
    view.breath = breathingAt((performance.now() - session.breathingStartedAt) / 1000);
  }
  return view;
}

function renderFrame(seconds) {
  ctx.setTransform(canvas.width / DESIGN_WIDTH, 0, 0, canvas.height / DESIGN_HEIGHT, 0, 0);
  drawScene(ctx, viewAt(seconds));
}

// Ease every ring toward the notch it was last turned to: a slow, heavy
// settle of about a second a notch, never a snap.
function easeRings() {
  for (const ring of session.moonring.rings) {
    const gap = ring.steps - ring.angle;
    ring.angle += gap * 0.045;
    if (Math.abs(gap) < 0.001) ring.angle = ring.steps;
  }
}

function tick(now) {
  const seconds = now / 1000;
  easeRings();
  if (session.phase === 'play') {
    const worn = Math.min(1, (now - session.startedAt) / 1000 / EVENING_SECONDS);
    session.progress = Math.max(worn, settledShare(session.moonring) * 0.92);
    hush.setProgress(session.progress);
    if (moonringIsSettled(session.moonring)) {
      if (session.settledAt === null) session.settledAt = now;
      if (now - session.settledAt > 1800) {
        session.phase = 'breathe';
        session.breathingStartedAt = now;
        session.progress = 1;
        hush.setProgress(1);
      }
    }
  }
  if (session.phase === 'breathe') {
    const breath = breathingAt((now - session.breathingStartedAt) / 1000);
    if (breath.finished) session.phase = 'goodnight';
  }
  renderFrame(seconds);
  requestAnimationFrame(tick);
}

// ---- the player's hands -------------------------------------------------

function ringAtPoint(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * DESIGN_WIDTH;
  const y = ((clientY - rect.top) / rect.height) * DESIGN_HEIGHT;
  const distance = Math.hypot(x - DESIGN_WIDTH / 2, y - (DESIGN_HEIGHT / 2 + 12));
  const index = session.moonring.rings.findIndex(
    (ring) => Math.abs(distance - ring.radius) <= ring.band / 2 + 8,
  );
  return index;
}

function turn(index, direction) {
  if (rotateRing(session.moonring, index, direction)) {
    hush.chime(settledShare(session.moonring) * 4);
  }
}

canvas.addEventListener('pointerdown', (event) => {
  if (shot) return;
  const now = performance.now();
  if (session.phase === 'title') {
    session.phase = 'play';
    session.startedAt = now;
    hush.start();
    return;
  }
  if (session.phase === 'goodnight') {
    session.moonring = createMoonring(seed + 1);
    session.phase = 'play';
    session.startedAt = now;
    session.settledAt = null;
    session.progress = 0;
    hush.setProgress(0);
    return;
  }
  if (session.phase !== 'play') return;
  const index = ringAtPoint(event.clientX, event.clientY);
  if (index >= 0) {
    session.selected = index;
    turn(index, event.shiftKey ? -1 : 1);
  }
});

canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  if (shot || session.phase !== 'play') return;
  const index = ringAtPoint(event.clientX, event.clientY);
  if (index >= 0) turn(index, -1);
});

window.addEventListener('keydown', (event) => {
  if (shot || session.phase !== 'play') return;
  const last = session.moonring.rings.length - 1;
  if (event.key === 'ArrowUp') session.selected = Math.max(0, session.selected - 1);
  else if (event.key === 'ArrowDown') session.selected = Math.min(last, session.selected + 1);
  else if (event.key === 'ArrowRight') turn(session.selected, 1);
  else if (event.key === 'ArrowLeft') turn(session.selected, -1);
  else return;
  event.preventDefault();
});

// ---- frozen standings for the screenshots -------------------------------

function drawFrozen() {
  if (shot === 'start') {
    session.phase = 'title';
    session.progress = 0;
  } else if (shot === 'play') {
    session.phase = 'play';
    // An evening half worn: the outer ring turned to rest with its keystone
    // under the marker (and still glowing from the turn), the other two
    // rings wherever the seed dealt them, the light already well down.
    const outer = session.moonring.rings[0];
    outer.steps = -outer.keystone;
    outer.angle = outer.steps;
    outer.glow = 0.8;
    for (const ring of session.moonring.rings.slice(1)) ring.angle = ring.steps;
    session.selected = 1;
    session.progress = 0.55;
  } else if (shot === 'end') {
    session.phase = 'breathe';
    session.progress = 1;
    session.breathingStartedAt = performance.now() - 14_500; // mid second breath, breathing in
  }
  renderFrame(6);
  if (shot === 'end') {
    // breathingAt reads the live clock in viewAt; draw once more with the cue
    // frozen mid-breath so the shot does not depend on when it is taken.
    const view = viewAt(6);
    view.breath = breathingAt(14.5);
    ctx.setTransform(canvas.width / DESIGN_WIDTH, 0, 0, canvas.height / DESIGN_HEIGHT, 0, 0);
    drawScene(ctx, view);
  }
}

if (shot) drawFrozen();
else requestAnimationFrame(tick);
