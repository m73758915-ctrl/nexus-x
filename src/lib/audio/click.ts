/**
 * One soft click, synthesised. No audio file, no request, no bytes.
 *
 * The AudioContext is created on the first real interaction (browsers refuse
 * to start audio before a gesture), and every call is a 75ms triangle with a
 * fast envelope, so it lands with the tap instead of after it.
 */
let context: AudioContext | null = null;

function ensureContext(): AudioContext | null {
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
 * Sound is off until the person asks for it. The site used to tick on every
 * tap; a site that makes noise before you asked it to is a site you close, so
 * the stored preference has to say "on" explicitly before anything plays.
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
    osc.type = "triangle";
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(430, now + 0.05);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.075, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  } catch {
    /* no audio output: the interface carries on silently */
  }
}
