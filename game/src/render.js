// The drawing of Lullock: a deepening night sky, the moonring at its centre,
// and words that stay soft enough to fall asleep to.
//
// Everything is drawn on one canvas from the session's state, so what the
// player sees and what the screenshots show is exactly the game's own code
// rendering itself. Colours are mixed between their dusk and deep-night
// versions by the session's brightness, so the whole scene dims as one.

const FONT = 'Georgia, "Times New Roman", serif';

// The palette, dusk first and deep night second; the scene lives between.
const SKY_TOP = ['#2c3560', '#070a1a'];
const SKY_BOTTOM = ['#57497a', '#101126'];
const BAND_SHADE = ['#4d4472', '#232038'];
const BAND_SHADE_ALT = ['#443c66', '#1c1930'];
const KEYSTONE_SHADE = ['#6b5a7d', '#2e2742'];
const MOON_FACE = ['#f2e3bb', '#cbb98d'];
const MOON_CUT = ['#57497a', '#101126'];
const STARLIGHT = ['#efe8d2', '#b9b096'];
const WORDS = ['#efe9da', '#a49e90'];
const FAINT_WORDS = ['#b7aece', '#5f5b74'];

function mixColour([r1, g1, b1], [r2, g2, b2], t) {
  const c = (a, b) => Math.round(a + (b - a) * t);
  return `rgb(${c(r1, r2)}, ${c(g1, g2)}, ${c(b1, b2)})`;
}

function hexPair(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function shade([dusk, night], dim) {
  return mixColour(hexPair(dusk), hexPair(night), dim);
}

// A fixed field of stars, dealt once from a seed so every evening — and
// every screenshot — has the same sky.
export function createStarfield(seed = 11) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: 110 }, () => ({
    x: next(),
    y: next() * 0.92,
    r: 0.6 + next() * 1.3,
    twinkle: next() * Math.PI * 2,
  }));
}

// Draw the whole scene. `view` carries the session: its phase ('title',
// 'play', 'breathe' or 'goodnight'), the moonring, how deep the dimming has
// gone (dim, 0 to 1), the seconds on its clock, which ring the keyboard has
// selected, the starfield, and — while breathing — the cue's standing.
export function drawScene(ctx, view) {
  const { width, height, dim } = view;
  drawSky(ctx, view);

  if (view.phase === 'breathe' || view.phase === 'goodnight') {
    drawBreathingCue(ctx, view);
    return;
  }

  drawMoonring(ctx, view);
  drawCentreMoon(ctx, view);

  ctx.textAlign = 'center';
  if (view.phase === 'title') {
    ctx.fillStyle = shade(WORDS, dim);
    ctx.font = `64px ${FONT}`;
    ctx.fillText('Lullock', width / 2, height * 0.16);
    ctx.font = `italic 24px ${FONT}`;
    ctx.fillStyle = shade(FAINT_WORDS, dim);
    ctx.fillText('the bedtime puzzle that dims you to sleep', width / 2, height * 0.16 + 42);
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = shade(WORDS, dim);
    ctx.fillText('click to begin', width / 2, height * 0.9);
  } else {
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = shade(FAINT_WORDS, dim);
    ctx.fillText(
      'bring each starred tile to the top · click a ring to turn it · ↑ ↓ choose a ring, ← → turn it',
      width / 2,
      height * 0.94,
    );
  }
}

function drawSky(ctx, view) {
  const { width, height, dim, seconds, stars } = view;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, shade(SKY_TOP, dim));
  gradient.addColorStop(1, shade(SKY_BOTTOM, dim));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  for (const star of stars) {
    const shimmer = 0.55 + 0.45 * Math.sin(seconds * 0.4 + star.twinkle);
    ctx.globalAlpha = (0.25 + 0.55 * dim) * shimmer;
    ctx.fillStyle = shade(STARLIGHT, dim);
    ctx.beginPath();
    ctx.arc(star.x * width, star.y * height, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMoonring(ctx, view) {
  const { width, height, dim, moonring, selected } = view;
  const cx = width / 2;
  const cy = height / 2 + 12;

  // The night marker at the top: the notch every keystone is travelling to.
  ctx.fillStyle = shade(STARLIGHT, dim);
  ctx.beginPath();
  ctx.moveTo(cx, cy - 322);
  ctx.lineTo(cx - 9, cy - 340);
  ctx.lineTo(cx + 9, cy - 340);
  ctx.closePath();
  ctx.fill();

  moonring.rings.forEach((ring, ringIndex) => {
    const step = (Math.PI * 2) / ring.segments;
    for (let i = 0; i < ring.segments; i++) {
      const centre = -Math.PI / 2 + (i + ring.angle) * step;
      const from = centre - step / 2 + 0.035;
      const to = centre + step / 2 - 0.035;
      const isKeystone = i === ring.keystone;
      ctx.beginPath();
      ctx.arc(cx, cy, ring.radius + ring.band / 2, from, to);
      ctx.arc(cx, cy, ring.radius - ring.band / 2, to, from, true);
      ctx.closePath();
      ctx.fillStyle = isKeystone
        ? shade(KEYSTONE_SHADE, dim)
        : shade(i % 2 === 0 ? BAND_SHADE : BAND_SHADE_ALT, dim);
      ctx.fill();
      if (ringIndex === selected) {
        ctx.strokeStyle = shade(STARLIGHT, dim);
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const x = cx + Math.cos(centre) * ring.radius;
      const y = cy + Math.sin(centre) * ring.radius;
      if (isKeystone) drawStarTile(ctx, x, y, dim, ring.glow);
      else drawMoonTile(ctx, x, y, centre, dim);
    }
    ring.glow = Math.max(0, ring.glow - 0.008);
  });
}

// A moon tile: a pale crescent whose lit side leans toward the centre, the
// way the tiles settle as their ring comes round.
function drawMoonTile(ctx, x, y, angle, dim) {
  ctx.fillStyle = shade(MOON_FACE, dim);
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(MOON_CUT, dim);
  ctx.beginPath();
  ctx.arc(x + Math.cos(angle) * 6.5, y + Math.sin(angle) * 6.5, 10, 0, Math.PI * 2);
  ctx.fill();
}

// The keystone tile: a small four-point star, glowing softly just after its
// ring comes to rest.
function drawStarTile(ctx, x, y, dim, glow) {
  if (glow > 0) {
    const halo = ctx.createRadialGradient(x, y, 2, x, y, 30);
    halo.addColorStop(0, `rgba(242, 227, 187, ${0.5 * glow})`);
    halo.addColorStop(1, 'rgba(242, 227, 187, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = shade(STARLIGHT, dim);
  ctx.beginPath();
  const points = [[0, -13], [3.2, -3.2], [13, 0], [3.2, 3.2], [0, 13], [-3.2, 3.2], [-13, 0], [-3.2, -3.2]];
  points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(x + px, y + py) : ctx.lineTo(x + px, y + py)));
  ctx.closePath();
  ctx.fill();
}

// The sleeping moon at the centre of the rings: a crescent with a closed
// eye, breathing almost imperceptibly with the session's clock.
function drawCentreMoon(ctx, view) {
  const { width, height, dim, seconds } = view;
  const cx = width / 2;
  const cy = height / 2 + 12;
  const sway = Math.sin(seconds * 0.25) * 2;
  ctx.fillStyle = shade(MOON_FACE, dim);
  ctx.beginPath();
  ctx.arc(cx + sway, cy, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(SKY_BOTTOM, dim);
  ctx.beginPath();
  ctx.arc(cx + sway + 20, cy - 12, 38, 0, Math.PI * 2);
  ctx.fill();
  // The closed eye: one calm arc on what is left of the face.
  ctx.strokeStyle = shade(KEYSTONE_SHADE, dim);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx + sway - 16, cy + 2, 9, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
}

// The end of the session: the breathing circle and its words, and — once the
// breaths are done — a plain good night.
function drawBreathingCue(ctx, view) {
  const { width, height, dim, breath } = view;
  const cx = width / 2;
  const cy = height / 2 - 10;
  const radius = 46 + 74 * breath.scale;

  const halo = ctx.createRadialGradient(cx, cy, radius * 0.3, cx, cy, radius * 1.9);
  halo.addColorStop(0, 'rgba(242, 227, 187, 0.20)');
  halo.addColorStop(1, 'rgba(242, 227, 187, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = shade(MOON_FACE, dim);
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.fillStyle = shade(WORDS, dim);
  ctx.font = `italic 34px ${FONT}`;
  if (view.phase === 'goodnight') {
    ctx.fillText('good night', cx, cy + radius + 84);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = shade(FAINT_WORDS, dim);
    ctx.fillText('click to drift again', cx, cy + radius + 122);
  } else {
    ctx.fillText(breath.label, cx, cy + radius + 84);
    ctx.font = `19px ${FONT}`;
    ctx.fillStyle = shade(FAINT_WORDS, dim);
    ctx.fillText(`breath ${breath.breath} of 4`, cx, cy + radius + 118);
  }
}
