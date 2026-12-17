/**
 * The landing page's own air: a slow pad, synthesised, never a file.
 *
 * Three low sines a fifth apart, detuned by a few cents so they drift against
 * each other, through a lowpass whose corner breathes once every twenty
 * seconds. No melody, no rhythm, nothing to learn and nothing to get tired of:
 * it is the sound of a room, not a tune.
 *
 * Rules it keeps:
 * - nothing is created until someone presses the control (a browser will not
 *   start audio before a gesture anyway, and nobody should be surprised by it);
 * - it never runs on a device that asked for reduced motion, and it stops the
 *   moment the tab is hidden;
 * - it costs no bytes: the whole bed is arithmetic.
 */
import { ensureContext, soundEnabled } from "@/lib/audio/click";

type Bed = { stop: () => void };

let bed: Bed | null = null;

function reducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function ambientPlaying(): boolean {
  return bed !== null;
}

export function startAmbient(): void {
  if (bed || !soundEnabled() || reducedMotion() || document.hidden) return;
  const ctx = ensureContext();
  if (!ctx) return;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.connect(ctx.destination);

  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.setValueAtTime(380, ctx.currentTime);
  tone.Q.setValueAtTime(0.6, ctx.currentTime);
  tone.connect(master);

  const voices = [55, 82.41, 110].map((hz, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = i === 2 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(hz, ctx.currentTime);
    osc.detune.setValueAtTime(i % 2 ? 7 : -6, ctx.currentTime);
    gain.gain.setValueAtTime(i === 2 ? 0.18 : 0.32, ctx.currentTime);
    osc.connect(gain);
    gain.connect(tone);
    osc.start();
    return osc;
  });

  // one slow breath on the filter, and one on the level: 20s and 26s, so the
  // two never line up the same way twice
  const breath = ctx.createOscillator();
  const breathDepth = ctx.createGain();
  breath.frequency.setValueAtTime(0.05, ctx.currentTime);
  breathDepth.gain.setValueAtTime(110, ctx.currentTime);
  breath.connect(breathDepth);
  breathDepth.connect(tone.frequency);
  breath.start();

  const swell = ctx.createOscillator();
  const swellDepth = ctx.createGain();
  swell.frequency.setValueAtTime(0.038, ctx.currentTime);
  swellDepth.gain.setValueAtTime(0.012, ctx.currentTime);
  swell.connect(swellDepth);
  swellDepth.connect(master.gain);
  swell.start();

  master.gain.exponentialRampToValueAtTime(0.055, ctx.currentTime + 2.5);
  if (ctx.state !== "running") void ctx.resume().catch(() => {});

  bed = {
    stop: () => {
      try {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
        [...voices, breath, swell].forEach((osc) => osc.stop(now + 1.3));
      } catch {
        /* already stopped */
      }
      bed = null;
    },
  };
}

export function stopAmbient(): void {
  bed?.stop();
}
