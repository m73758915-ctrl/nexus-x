"use client";

/**
 * The room's sound: four moods, all synthesised here.
 *
 * Every mood is built from oscillators and filtered noise, so there is no track
 * to license, nothing to download, nothing to stream, and no loop point to hear:
 * the sound simply keeps going until the room stops it. That also keeps the
 * section light — the whole library is a few hundred lines of code rather than
 * four audio files.
 *
 * The moods are deliberately unrhythmic. A pad breathes on slow, unequal
 * periods; the piano plays single notes with long tails and irregular gaps; the
 * lo-fi chord changes every few seconds over a quiet tape hiss. Nothing here
 * counts time for the person, because the timer is already doing that.
 */

export type MoodKey = "silence" | "pad" | "piano" | "rain" | "lofi";

export const MOODS: MoodKey[] = ["silence", "pad", "piano", "rain", "lofi"];

/** Low by default: it sits under reading, not over it. */
export const DEFAULT_VOLUME = 0.22;

function noiseBuffer(context: AudioContext, seconds: number, kind: "white" | "brown"): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    if (kind === "white") {
      data[i] = white * 0.6;
    } else {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
  }
  return buffer;
}

export class MoodEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private cleanups: (() => void)[] = [];
  private timers: ReturnType<typeof setTimeout>[] = [];
  private mood: MoodKey = "silence";
  private volume = DEFAULT_VOLUME;

  get current(): MoodKey {
    return this.mood;
  }

  private ensure(): { context: AudioContext; master: GainNode } | null {
    if (this.context && this.master) return { context: this.context, master: this.master };
    const Ctor =
      typeof window === "undefined"
        ? undefined
        : window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const context = new Ctor();
    const master = context.createGain();
    master.gain.value = 0.0001;
    master.connect(context.destination);
    this.context = context;
    this.master = master;
    return { context, master };
  }

  async play(mood: MoodKey, volume = this.volume): Promise<boolean> {
    this.volume = volume;
    this.teardown();
    this.mood = mood;
    if (mood === "silence") return true;

    const rig = this.ensure();
    if (!rig) return false;
    const { context, master } = rig;
    try {
      if (context.state === "suspended") await context.resume();
    } catch {
      return false;
    }

    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.linearRampToValueAtTime(Math.max(0.0001, this.volume), now + 1.4);

    if (mood === "pad") this.buildPad(context, master);
    if (mood === "rain") this.buildRain(context, master);
    if (mood === "piano") this.buildPiano(context, master);
    if (mood === "lofi") this.buildLofi(context, master);
    return true;
  }

  /* ---------------------------------------------------------------- pad ---- */
  private buildPad(context: AudioContext, master: GainNode) {
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    filter.Q.value = 0.4;
    filter.connect(master);
    const notes = [220, 261.63, 329.63, 164.81];
    notes.forEach((frequency, index) => {
      const osc = context.createOscillator();
      osc.type = "sine";
      osc.frequency.value = frequency;
      osc.detune.value = index % 2 === 0 ? -4 : 5;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.12 / notes.length, context.currentTime);
      // Each note breathes on its own period, so they never line up into a beat.
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.035 + index * 0.011;
      const depth = context.createGain();
      depth.gain.value = 0.09 / notes.length;
      lfo.connect(depth).connect(gain.gain);
      osc.connect(gain).connect(filter);
      osc.start();
      lfo.start();
      this.cleanups.push(() => {
        try {
          osc.stop();
          lfo.stop();
        } catch {
          /* already stopped */
        }
        osc.disconnect();
        lfo.disconnect();
        gain.disconnect();
        depth.disconnect();
      });
    });
    this.cleanups.push(() => filter.disconnect());
  }

  /* --------------------------------------------------------------- rain ---- */
  private buildRain(context: AudioContext, master: GainNode) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(context, 4, "white");
    source.loop = true;
    const high = context.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = 500;
    const low = context.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 5200;
    const body = context.createGain();
    body.gain.value = 0.5;
    source.connect(high).connect(low).connect(body).connect(master);
    source.start();
    this.cleanups.push(() => {
      try {
        source.stop();
      } catch {
        /* already stopped */
      }
      source.disconnect();
      high.disconnect();
      low.disconnect();
      body.disconnect();
    });
  }

  /* -------------------------------------------------------------- piano ---- */
  private buildPiano(context: AudioContext, master: GainNode) {
    const tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2200;
    tone.connect(master);

    // A minor pentatonic: no interval in it can sound wrong next to another.
    const scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
    let previous = 3;

    const note = () => {
      if (!this.context) return;
      // A small step from the last note rather than a random jump: it reads as
      // a line of music instead of a scatter of tones.
      const step = Math.random() < 0.5 ? -1 : 1;
      const index = Math.min(scale.length - 1, Math.max(0, previous + step * (Math.random() < 0.7 ? 1 : 2)));
      previous = index;
      const frequency = scale[index];
      const at = context.currentTime;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.22, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 2.6);
      const fundamental = context.createOscillator();
      fundamental.type = "triangle";
      fundamental.frequency.value = frequency;
      const shimmer = context.createOscillator();
      shimmer.type = "sine";
      shimmer.frequency.value = frequency * 2.002;
      const shimmerGain = context.createGain();
      shimmerGain.gain.value = 0.25;
      fundamental.connect(gain);
      shimmer.connect(shimmerGain).connect(gain);
      gain.connect(tone);
      fundamental.start(at);
      shimmer.start(at);
      fundamental.stop(at + 2.8);
      shimmer.stop(at + 2.8);
      fundamental.onended = () => {
        fundamental.disconnect();
        shimmer.disconnect();
        shimmerGain.disconnect();
        gain.disconnect();
      };
      // Irregular gaps: the ear stops predicting, and stops counting.
      const next = 1400 + Math.random() * 2200;
      this.timers.push(setTimeout(note, next));
    };

    this.timers.push(setTimeout(note, 400));
    this.cleanups.push(() => tone.disconnect());
  }

  /* --------------------------------------------------------------- lofi ---- */
  private buildLofi(context: AudioContext, master: GainNode) {
    const warm = context.createBiquadFilter();
    warm.type = "lowpass";
    warm.frequency.value = 1200;
    warm.Q.value = 0.6;
    warm.connect(master);

    // Tape hiss, very low, so the silence between chords has a floor.
    const hiss = context.createBufferSource();
    hiss.buffer = noiseBuffer(context, 3, "white");
    hiss.loop = true;
    const hissFilter = context.createBiquadFilter();
    hissFilter.type = "bandpass";
    hissFilter.frequency.value = 3200;
    hissFilter.Q.value = 0.7;
    const hissGain = context.createGain();
    hissGain.gain.value = 0.012;
    hiss.connect(hissFilter).connect(hissGain).connect(master);
    hiss.start();

    // Four chords, a bar each, played soft and left to bleed into the next.
    const chords = [
      [220, 261.63, 329.63],
      [196, 246.94, 293.66],
      [174.61, 220, 261.63],
      [196, 246.94, 329.63],
    ];
    let chordIndex = 0;

    const chord = () => {
      if (!this.context) return;
      const notes = chords[chordIndex % chords.length];
      chordIndex += 1;
      const at = context.currentTime;
      notes.forEach((frequency, index) => {
        const osc = context.createOscillator();
        osc.type = index === 0 ? "triangle" : "sine";
        osc.frequency.value = frequency;
        const gain = context.createGain();
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.linearRampToValueAtTime(0.07, at + 0.9);
        gain.gain.linearRampToValueAtTime(0.0001, at + 7.4);
        osc.connect(gain).connect(warm);
        osc.start(at);
        osc.stop(at + 7.6);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };
      });
      this.timers.push(setTimeout(chord, 7400));
    };

    this.timers.push(setTimeout(chord, 200));
    this.cleanups.push(() => {
      try {
        hiss.stop();
      } catch {
        /* already stopped */
      }
      hiss.disconnect();
      hissFilter.disconnect();
      hissGain.disconnect();
      warm.disconnect();
    });
  }

  setVolume(volume: number) {
    this.volume = Math.min(1, Math.max(0, volume));
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.linearRampToValueAtTime(Math.max(0.0001, this.volume), now + 0.25);
  }

  private teardown() {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers = [];
    this.cleanups.forEach((cleanup) => cleanup());
    this.cleanups = [];
  }

  /** Fades out, then releases the audio graph. */
  stop() {
    this.mood = "silence";
    this.teardown();
    const context = this.context;
    const master = this.master;
    this.context = null;
    this.master = null;
    if (!context || !master) return;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.linearRampToValueAtTime(0.0001, now + 0.9);
    setTimeout(() => {
      master.disconnect();
      void context.close().catch(() => undefined);
    }, 1100);
  }
}
