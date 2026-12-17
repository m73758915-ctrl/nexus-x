"use client";

/**
 * The room's background sound, built from noise instead of files.
 *
 * A study room that ships three ambient tracks means three audio files to
 * download, three licences to honour and three things that break offline. Noise
 * through a filter is a few hundred bytes of code, starts instantly, works with
 * no network, and is quiet enough to sit under reading for an hour. The engine
 * is created on the first press (browsers refuse audio before a gesture) and
 * torn down when the room is left, so nothing keeps playing behind another page.
 */

export type SoundKey = "silence" | "rain" | "waves" | "fire";

export const SOUND_KEYS: SoundKey[] = ["silence", "rain", "waves", "fire"];

type Cleanup = () => void;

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
      // A leaky integrator turns white noise into the deeper brown noise that
      // reads as water or wind rather than as hiss.
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
  }
  return buffer;
}

function loopSource(context: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

export class AmbientEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private teardown: Cleanup | null = null;
  private key: SoundKey = "silence";
  private volume = 0.35;

  get current(): SoundKey {
    return this.key;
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
    master.gain.value = 0;
    master.connect(context.destination);
    this.context = context;
    this.master = master;
    return { context, master };
  }

  /** Plays one soundscape, replacing whatever was playing. Returns false when audio is unavailable. */
  async play(key: SoundKey, volume = this.volume): Promise<boolean> {
    this.volume = volume;
    this.stopVoices();
    this.key = key;
    if (key === "silence") return true;

    const rig = this.ensure();
    if (!rig) return false;
    const { context, master } = rig;

    try {
      if (context.state === "suspended") await context.resume();
    } catch {
      return false;
    }

    const voices: Cleanup[] = [];
    const start = (source: AudioBufferSourceNode) => {
      source.start();
      voices.push(() => {
        try {
          source.stop();
        } catch {
          /* already stopped */
        }
        source.disconnect();
      });
    };

    if (key === "rain") {
      const source = loopSource(context, noiseBuffer(context, 4, "white"));
      const high = context.createBiquadFilter();
      high.type = "highpass";
      high.frequency.value = 500;
      const low = context.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 5200;
      const body = context.createGain();
      body.gain.value = 0.5;
      source.connect(high).connect(low).connect(body).connect(master);
      start(source);
      voices.push(() => {
        high.disconnect();
        low.disconnect();
        body.disconnect();
      });
    }

    if (key === "waves") {
      const source = loopSource(context, noiseBuffer(context, 6, "brown"));
      const low = context.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 600;
      const body = context.createGain();
      body.gain.value = 0.55;
      source.connect(low).connect(body).connect(master);
      // Two slow cycles: the filter breathes the hiss, the gain swells it.
      const sweep = context.createOscillator();
      sweep.frequency.value = 0.045;
      const sweepDepth = context.createGain();
      sweepDepth.gain.value = 320;
      sweep.connect(sweepDepth).connect(low.frequency);
      const swell = context.createOscillator();
      swell.frequency.value = 0.06;
      const swellDepth = context.createGain();
      swellDepth.gain.value = 0.22;
      swell.connect(swellDepth).connect(body.gain);
      start(source);
      sweep.start();
      swell.start();
      voices.push(() => {
        try {
          sweep.stop();
          swell.stop();
        } catch {
          /* already stopped */
        }
        sweep.disconnect();
        swell.disconnect();
        sweepDepth.disconnect();
        swellDepth.disconnect();
        low.disconnect();
        body.disconnect();
      });
    }

    if (key === "fire") {
      const source = loopSource(context, noiseBuffer(context, 5, "brown"));
      const low = context.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 1100;
      const body = context.createGain();
      body.gain.value = 0.4;
      source.connect(low).connect(body).connect(master);
      start(source);
      voices.push(() => {
        low.disconnect();
        body.disconnect();
      });

      // Crackles: short band-passed bursts at irregular gaps. Irregular is the
      // point — an even rhythm reads as a machine, not a fire.
      let timer: ReturnType<typeof setTimeout> | null = null;
      let alive = true;
      const crackle = () => {
        if (!alive || !this.context || !this.master) return;
        const context2 = this.context;
        const burst = context2.createBufferSource();
        const length = Math.floor(context2.sampleRate * 0.07);
        const buffer = context2.createBuffer(1, length, context2.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) {
          const decay = 1 - i / length;
          data[i] = (Math.random() * 2 - 1) * decay * decay;
        }
        burst.buffer = buffer;
        const band = context2.createBiquadFilter();
        band.type = "bandpass";
        band.frequency.value = 1400 + Math.random() * 1800;
        band.Q.value = 0.9;
        const gain = context2.createGain();
        gain.gain.value = 0.16 + Math.random() * 0.2;
        burst.connect(band).connect(gain).connect(this.master);
        burst.start();
        burst.onended = () => {
          burst.disconnect();
          band.disconnect();
          gain.disconnect();
        };
        timer = setTimeout(crackle, 90 + Math.random() * 700);
      };
      timer = setTimeout(crackle, 200);
      voices.push(() => {
        alive = false;
        if (timer) clearTimeout(timer);
      });
    }

    const teardown = () => {
      voices.forEach((fn) => fn());
    };
    this.teardown = teardown;

    // Fade in: a hard start on a silent room is a click in the ear.
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(Math.max(0.0001, this.volume), now + 0.6);
    return true;
  }

  setVolume(volume: number) {
    this.volume = Math.min(1, Math.max(0, volume));
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(this.key === "silence" ? 0 : this.volume, now + 0.2);
  }

  private stopVoices() {
    if (this.teardown) {
      this.teardown();
      this.teardown = null;
    }
  }

  /** Fades out, then releases the audio graph. */
  stop() {
    this.key = "silence";
    this.stopVoices();
    const context = this.context;
    const master = this.master;
    this.context = null;
    this.master = null;
    if (!context || !master) return;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + 0.25);
    setTimeout(() => {
      master.disconnect();
      void context.close().catch(() => undefined);
    }, 400);
  }
}
