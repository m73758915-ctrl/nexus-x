/**
 * The site's click, synthesised: two short tones, the second a fifth above the
 * first and a little longer, both with a soft attack and a decay that reaches
 * silence instead of stopping dead. No audio file, no request, no bytes.
 *
 * It is always on. The AudioContext is created on the first real interaction,
 * because a browser will not start audio before a gesture anyway, and every
 * call after that is a tap you notice only if you are listening for it.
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
    if (context.state === "suspended") void context.resume().catch(() => {});
    return context;
  } catch {
    return null;
  }
}

function tone(ctx: AudioContext, at: number, hz: number, seconds: number, peak: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.setValueAtTime(2600, at);
  osc.type = "sine";
  osc.frequency.setValueAtTime(hz, at);
  // soft attack, smooth decay, and it is at zero before the oscillator stops
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  osc.connect(low);
  low.connect(gain);
  gain.connect(ctx.destination);
  osc.start(at);
  osc.stop(at + seconds + 0.02);
}

function emit(ctx: AudioContext): void {
  const now = ctx.currentTime;
  tone(ctx, now, 440, 0.075, 0.036);
  tone(ctx, now + 0.085, 660, 0.105, 0.031);
}

/** A short two-tone tap under the interface. */
export function playClick(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state !== "running") {
    // a phone may not enter the running state until after the first tap
    void ctx.resume().then(() => emit(ctx)).catch(() => {});
    return;
  }
  emit(ctx);
}
