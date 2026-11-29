// Nightfall: how the session darkens, and the hush that quiets with it.
//
// One progress value, 0 at dusk and 1 at deep night, drives both the light
// and the sound, so the two always fall together and never in a jump: the
// brightness follows a smoothstep curve, and the pad's volume rides the same
// curve down to a near-whisper.

// The scene's brightness at a given point of the session: from full dusk
// light down to a little over two fifths, eased so the change is slowest at
// the start and at the end.
export function brightnessFor(progress) {
  const eased = progress * progress * (3 - 2 * progress);
  return 1 - 0.58 * eased;
}

// The hush: a soft synthesised pad (three low sines through a low-pass
// filter, swelling very slowly) plus a gentle chime for the moment a ring
// comes to rest. Everything is generated with WebAudio; the game ships no
// sound files. The pad starts only on a player's gesture, as browsers ask.
export class Hush {
  constructor() {
    this.context = null;
    this.master = null;
    this.progress = 0;
  }

  start() {
    if (this.context) {
      void this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    const context = new AudioCtor();
    this.context = context;

    const master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    this.master = master;

    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    filter.connect(master);

    // The pad: a low root, its fifth, and a faint octave, all sine-soft.
    for (const [frequency, level] of [[196.0, 0.5], [293.66, 0.28], [392.0, 0.12]]) {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const voice = context.createGain();
      voice.gain.value = level;
      osc.connect(voice);
      voice.connect(filter);
      osc.start();
    }

    // A swell so slow it is felt rather than heard, breathing under the pad.
    const swell = context.createOscillator();
    swell.frequency.value = 0.07;
    const swellDepth = context.createGain();
    swellDepth.gain.value = 0.012;
    swell.connect(swellDepth);
    swellDepth.connect(master.gain);
    swell.start();

    this.setProgress(this.progress, true);
  }

  // Let the pad follow the session down: the same curve as the light.
  setProgress(progress, instant = false) {
    this.progress = progress;
    if (!this.master || !this.context) return;
    const volume = 0.055 * (1 - 0.72 * progress);
    if (instant) {
      this.master.gain.setValueAtTime(volume, this.context.currentTime);
    } else {
      this.master.gain.setTargetAtTime(volume, this.context.currentTime, 1.5);
    }
  }

  // A single soft note when a ring settles; quieter as the night deepens.
  chime(step = 0) {
    if (!this.context || !this.master) return;
    const notes = [523.25, 587.33, 659.25, 783.99];
    const index = ((step % notes.length) + notes.length) % notes.length;
    const osc = this.context.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = notes[index];
    const envelope = this.context.createGain();
    const now = this.context.currentTime;
    const peak = 0.05 * (1 - 0.6 * this.progress);
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(peak, now + 0.03);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    osc.connect(envelope);
    envelope.connect(this.context.destination);
    osc.start(now);
    osc.stop(now + 2.3);
  }
}
