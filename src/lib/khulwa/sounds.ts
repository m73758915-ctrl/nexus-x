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

export type MoodKey =
  | "silence"
  | "pad"
  | "piano"
  | "rain"
  | "lofi"
  | "wind"
  | "ocean"
  | "bell"
  | "fire"
  | "forest"
  | "file";

export const MOODS: MoodKey[] = ["silence", "pad", "piano", "rain", "lofi", "wind", "ocean", "bell", "fire", "forest", "file"];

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
    if (mood === "silence" || mood === "file") return true;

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
    if (mood === "wind") this.buildWind(context, master);
    if (mood === "ocean") this.buildOcean(context, master);
    if (mood === "bell") this.buildBell(context, master);
    if (mood === "fire") this.buildFire(context, master);
    if (mood === "forest") this.buildForest(context, master);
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

  /* --------------------------------------------------------------- wind ---- */
  private buildWind(context: AudioContext, master: GainNode) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(context, 9, "brown");
    source.loop = true;
    // A band, not a hiss: the air has a body and the top stays out of the way.
    const band = context.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 360;
    band.Q.value = 0.8;
    const body = context.createGain();
    body.gain.value = 0.2;

    // Two slow drifts on periods that never line up, so the gust never repeats
    // on a schedule and never arrives as a surprise.
    const drift = context.createOscillator();
    drift.frequency.value = 0.043;
    const driftDepth = context.createGain();
    driftDepth.gain.value = 150;
    drift.connect(driftDepth).connect(band.frequency);
    const breath = context.createOscillator();
    breath.frequency.value = 0.071;
    const breathDepth = context.createGain();
    breathDepth.gain.value = 0.06;
    breath.connect(breathDepth).connect(body.gain);

    source.connect(band).connect(body).connect(master);
    source.start();
    drift.start();
    breath.start();
    this.cleanups.push(() => {
      try {
        source.stop();
        drift.stop();
        breath.stop();
      } catch {
        /* already stopped */
      }
      source.disconnect();
      band.disconnect();
      body.disconnect();
      drift.disconnect();
      driftDepth.disconnect();
      breath.disconnect();
      breathDepth.disconnect();
    });
  }

  /* -------------------------------------------------------------- ocean ---- */
  private buildOcean(context: AudioContext, master: GainNode) {
    const swell = context.createBufferSource();
    swell.buffer = noiseBuffer(context, 11, "brown");
    swell.loop = true;
    const deep = context.createBiquadFilter();
    deep.type = "lowpass";
    deep.frequency.value = 620;
    const body = context.createGain();
    body.gain.value = 0.22;

    // One slow wave every ~19 seconds, plus a shorter one underneath it: it
    // breathes like water without ever jumping.
    const wave = context.createOscillator();
    wave.frequency.value = 0.053;
    const waveDepth = context.createGain();
    waveDepth.gain.value = 0.1;
    wave.connect(waveDepth).connect(body.gain);

    swell.connect(deep).connect(body).connect(master);

    // The thin foam on top, quiet enough to sit under the swell.
    const foam = context.createBufferSource();
    foam.buffer = noiseBuffer(context, 6, "white");
    foam.loop = true;
    const foamBand = context.createBiquadFilter();
    foamBand.type = "bandpass";
    foamBand.frequency.value = 2400;
    foamBand.Q.value = 0.5;
    const foamGain = context.createGain();
    foamGain.gain.value = 0.035;
    const foamSwell = context.createOscillator();
    foamSwell.frequency.value = 0.053;
    const foamDepth = context.createGain();
    foamDepth.gain.value = 0.028;
    foamSwell.connect(foamDepth).connect(foamGain.gain);
    foam.connect(foamBand).connect(foamGain).connect(master);

    swell.start();
    wave.start();
    foam.start();
    foamSwell.start();
    this.cleanups.push(() => {
      try {
        swell.stop();
        foam.stop();
        wave.stop();
        foamSwell.stop();
      } catch {
        /* already stopped */
      }
      swell.disconnect();
      deep.disconnect();
      body.disconnect();
      wave.disconnect();
      waveDepth.disconnect();
      foam.disconnect();
      foamBand.disconnect();
      foamGain.disconnect();
      foamSwell.disconnect();
      foamDepth.disconnect();
    });
  }

  /* --------------------------------------------------------------- bell ---- */
  private buildBell(context: AudioContext, master: GainNode) {
    // A bowl, not a melody: one strike, a long tail, then a long quiet gap.
    const ratios = [1, 2.76, 5.4];
    const weights = [0.1, 0.035, 0.014];
    const strike = () => {
      if (!this.context) return;
      const at = context.currentTime;
      const root = 196 * (Math.random() < 0.5 ? 1 : 1.125);
      ratios.forEach((ratio, index) => {
        const osc = context.createOscillator();
        osc.type = "sine";
        osc.frequency.value = root * ratio;
        const gain = context.createGain();
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(weights[index], at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 9 - index * 2);
        osc.connect(gain).connect(master);
        osc.start(at);
        osc.stop(at + 9.2);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };
      });
      this.timers.push(setTimeout(strike, 9000 + Math.random() * 11000));
    };
    this.timers.push(setTimeout(strike, 600));
  }

  /* --------------------------------------------------------------- fire ---- */
  private buildFire(context: AudioContext, master: GainNode) {
    // The body of the fire: low, steady, never loud.
    const rumble = context.createBufferSource();
    rumble.buffer = noiseBuffer(context, 8, "brown");
    rumble.loop = true;
    const low = context.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 480;
    const body = context.createGain();
    body.gain.value = 0.16;
    rumble.connect(low).connect(body).connect(master);
    rumble.start();

    // The crackle: short, soft, unevenly spaced, so it reads as a fire and not
    // as a rhythm.
    const pop = () => {
      if (!this.context) return;
      const at = context.currentTime;
      const length = Math.floor(context.sampleRate * 0.03);
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.18));
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      const band = context.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = 1600 + Math.random() * 1400;
      band.Q.value = 1.2;
      const gain = context.createGain();
      gain.gain.value = 0.02 + Math.random() * 0.05;
      source.connect(band).connect(gain).connect(master);
      source.start(at);
      source.onended = () => {
        source.disconnect();
        band.disconnect();
        gain.disconnect();
      };
      this.timers.push(setTimeout(pop, 220 + Math.random() * 1500));
    };
    this.timers.push(setTimeout(pop, 400));

    this.cleanups.push(() => {
      try {
        rumble.stop();
      } catch {
        /* already stopped */
      }
      rumble.disconnect();
      low.disconnect();
      body.disconnect();
    });
  }

  /* ------------------------------------------------------------- forest ---- */
  private buildForest(context: AudioContext, master: GainNode) {
    // Leaves: a very quiet, slowly moving rustle, no hiss on top.
    const leaves = context.createBufferSource();
    leaves.buffer = noiseBuffer(context, 7, "white");
    leaves.loop = true;
    const leafBand = context.createBiquadFilter();
    leafBand.type = "bandpass";
    leafBand.frequency.value = 2200;
    leafBand.Q.value = 0.6;
    const leafGain = context.createGain();
    leafGain.gain.value = 0.045;
    const breeze = context.createOscillator();
    breeze.frequency.value = 0.037;
    const breezeDepth = context.createGain();
    breezeDepth.gain.value = 0.02;
    breeze.connect(breezeDepth).connect(leafGain.gain);
    leaves.connect(leafBand).connect(leafGain).connect(master);
    leaves.start();
    breeze.start();

    // A bird now and then, far off and short: two soft notes, never a pattern.
    const chirp = () => {
      if (!this.context) return;
      const at = context.currentTime;
      const notes = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < notes; i += 1) {
        const start = at + i * 0.13;
        const osc = context.createOscillator();
        osc.type = "sine";
        const base = 2300 + Math.random() * 1500;
        osc.frequency.setValueAtTime(base, start);
        osc.frequency.exponentialRampToValueAtTime(base * (1.15 + Math.random() * 0.2), start + 0.07);
        const gain = context.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.016 + Math.random() * 0.012, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
        osc.connect(gain).connect(master);
        osc.start(start);
        osc.stop(start + 0.13);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };
      }
      this.timers.push(setTimeout(chirp, 7000 + Math.random() * 9000));
    };
    this.timers.push(setTimeout(chirp, 2500));

    this.cleanups.push(() => {
      try {
        leaves.stop();
        breeze.stop();
      } catch {
        /* already stopped */
      }
      leaves.disconnect();
      leafBand.disconnect();
      leafGain.disconnect();
      breeze.disconnect();
      breezeDepth.disconnect();
    });
  }

  /* ---------------------------------------------------------- his file ---- */
  /**
   * His own track, played from the device. It is decoded here and played from
   * memory: nothing leaves the browser, and there is no upload path in this
   * file at all. Looped, and it fades with the same volume control as the rest
   * because it reaches the speakers through the same master gain.
   */
  async playFile(blob: Blob, volume = this.volume): Promise<"ok" | "undecodable" | "failed"> {
    this.volume = volume;
    this.teardown();
    this.mood = "file";
    const rig = this.ensure();
    if (!rig) return "failed";
    const { context, master } = rig;
    try {
      if (context.state === "suspended") await context.resume();
    } catch {
      return "failed";
    }
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.linearRampToValueAtTime(Math.max(0.0001, this.volume), now + 1.4);
    let buffer: AudioBuffer;
    try {
      buffer = await context.decodeAudioData(await blob.arrayBuffer());
    } catch {
      return "undecodable";
    }
    try {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(master);
      source.start();
      this.cleanups.push(() => {
        try {
          source.stop();
        } catch {
          /* already stopped */
        }
        source.disconnect();
      });
    } catch {
      return "failed";
    }
    return "ok";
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
