/**
 * One soft click, synthesised. No audio file, no request, no bytes.
 *
 * The AudioContext is created on the first real interaction (browsers refuse
 * to start audio before a gesture). The sound is low and short on purpose: a
 * 190Hz sine that falls to 120Hz in 40ms, lowpassed, at a gain you notice only
 * when you are listening for it. It sits under the interface, never over it.
 */
let context: AudioContext | null = null;

export function ensureContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!context) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    return context;
  } catch {
    return null;
  }
}

/**
 * Sound is opt-in: the site shipped a click everyone heard and it was taken
 * away for being noise, so the default is silence until someone asks for it.
 */
export function soundEnabled(): boolean {
  try {
    return window.localStorage.getItem("nexus-sound") === "on";
  } catch {
    return false;
  }
}

/** A short tick. Silent when the person has switched sound off. */
export function playClick(): void {
  if (!soundEnabled()) return;
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state !== "running") {
    // A phone may not enter the running state until after the first tap.
    // Schedule that tap after the audio clock starts; swallow a blocked resume.
    void ctx.resume().then(() => { if (soundEnabled()) emitClick(ctx); }).catch(() => {});
    return;
  }
  emitClick(ctx);
}

function emitClick(ctx: AudioContext): void {
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.setValueAtTime(900, now);
    osc.type = "sine";
    osc.frequency.setValueAtTime(196, now);
    osc.frequency.exponentialRampToValueAtTime(124, now + 0.04);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.032, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(low);
    low.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  } catch {
    /* no audio output: the interface carries on silently */
  }
}
