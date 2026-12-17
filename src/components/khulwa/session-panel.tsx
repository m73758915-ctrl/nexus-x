"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CloudRain, Flame, Pause, Play, RotateCcw, Timer, Volume2, VolumeX, Waves } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { notice } from "@/lib/ui/notice";
import { awardXp, levelInfo, readXp } from "@/lib/xp/store";
import { AmbientEngine, type SoundKey } from "@/lib/khulwa/sounds";
import {
  DAILY_SESSION_CAP,
  SESSION_LENGTHS,
  SESSION_POINTS,
  SOUND_KEY,
  clockText,
  idleSession,
  khulwaText,
  readAwardedToday,
  readLog,
  readSession,
  recordAward,
  saveSession,
  appendLog,
  clearSession,
  statsForDay,
  type RunningSession,
  type SessionEntry,
} from "@/lib/khulwa/khulwa";
import { cn } from "@/lib/utils/cn";

/**
 * The session half of the room: one timer that pays for a finished sitting, and
 * one soundscape under it.
 *
 * The clock is stored as an end time rather than as a countdown, so a refresh, a
 * backgrounded tab or a locked phone cannot make it drift or lose the session.
 * It pays once, at the end, and only up to the daily cap — the rule lives in
 * `lib/khulwa/khulwa.ts` so the component cannot disagree with it.
 */

const SOUND_ICONS: Record<SoundKey, typeof CloudRain> = {
  silence: VolumeX,
  rain: CloudRain,
  waves: Waves,
  fire: Flame,
};

/** A session that ended while the page was closed this recently still counts. */
const GRACE_MS = 2 * 60 * 1000;

const strip = {
  sessions: { ar: "جلسات", en: "Sessions" },
  minutes: { ar: "دقائق", en: "Minutes" },
  points: { ar: "نقاط", en: "Points" },
};

export function SessionPanel() {
  const { lang, formatNumber } = useI18n();
  const L = khulwaText[lang];
  const S = L.session;

  const [session, setSession] = useState<RunningSession | null>(null);
  const [length, setLength] = useState<number>(SESSION_LENGTHS[0]);
  const [remaining, setRemaining] = useState<number>(SESSION_LENGTHS[0] * 60);
  const [log, setLog] = useState<SessionEntry[]>([]);
  const [awarded, setAwarded] = useState(0);
  const [level, setLevel] = useState(() => levelInfo(0));
  const [sound, setSound] = useState<SoundKey>("silence");
  const [volume, setVolume] = useState(0.35);
  const engine = useRef<AmbientEngine | null>(null);
  const finishing = useRef(false);

  /* ---- load what this browser kept ---------------------------------------- */
  useEffect(() => {
    const stored = readSession();
    setLog(readLog());
    setAwarded(readAwardedToday());
    setLevel(levelInfo(readXp().total));
    try {
      const rawVolume = Number(window.localStorage.getItem(SOUND_KEY));
      if (Number.isFinite(rawVolume) && rawVolume > 0 && rawVolume <= 1) setVolume(rawVolume);
    } catch {
      /* ignore */
    }
    if (!stored) return;

    if (stored.running && stored.endsAt) {
      const left = (stored.endsAt - Date.now()) / 1000;
      if (left > 0) {
        setSession(stored);
        setLength(stored.durationSec / 60);
        setRemaining(left);
        return;
      }
      // The end passed while the page was closed. A short overrun is a sleeping
      // phone; a long one is a closed tab, and paying for that would be a lie.
      if (Date.now() - stored.endsAt <= GRACE_MS) {
        setSession({ ...stored, running: false, endsAt: null, remainingSec: 0 });
        setRemaining(0);
        return;
      }
      clearSession();
      notice(S.interrupted, "error");
      return;
    }
    setSession(stored);
    setLength(stored.durationSec / 60);
    setRemaining(stored.remainingSec);
  }, [S.interrupted]);

  const finish = useCallback(
    (minutes: number) => {
      if (finishing.current) return;
      finishing.current = true;
      const paid = awarded < DAILY_SESSION_CAP;
      const points = paid ? SESSION_POINTS : 0;
      setLog(appendLog({ at: Date.now(), minutes, points }));
      if (paid) {
        const nextAwarded = recordAward();
        setAwarded(nextAwarded);
        setLevel(levelInfo(awardXp("khulwa", SESSION_POINTS).total));
      }
      clearSession();
      const fresh = idleSession(minutes);
      setSession(fresh);
      setRemaining(fresh.remainingSec);
      notice(paid ? S.finished(SESSION_POINTS) : S.capReached(DAILY_SESSION_CAP), paid ? "ok" : "error");
      finishing.current = false;
    },
    [awarded, S],
  );

  /* ---- the tick ----------------------------------------------------------- */
  useEffect(() => {
    if (!session?.running || !session.endsAt) return;
    const tick = () => {
      const left = (session.endsAt! - Date.now()) / 1000;
      if (left <= 0) {
        setRemaining(0);
        finish(session.durationSec / 60);
        return;
      }
      setRemaining(left);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [session, finish]);

  /* ---- audio follows the room's life -------------------------------------- */
  useEffect(() => {
    return () => {
      engine.current?.stop();
      engine.current = null;
    };
  }, []);

  const pickSound = useCallback(
    async (key: SoundKey) => {
      if (key === "silence") {
        engine.current?.stop();
        engine.current = null;
        setSound("silence");
        return;
      }
      if (!engine.current) engine.current = new AmbientEngine();
      const ok = await engine.current.play(key, volume);
      if (!ok) {
        notice(L.sounds.blocked, "error");
        return;
      }
      setSound(key);
    },
    [L.sounds.blocked, volume],
  );

  const changeVolume = useCallback((next: number) => {
    setVolume(next);
    engine.current?.setVolume(next);
    try {
      window.localStorage.setItem(SOUND_KEY, String(next));
    } catch {
      /* ignore */
    }
  }, []);

  const start = () => {
    const fresh: RunningSession = {
      durationSec: length * 60,
      endsAt: Date.now() + length * 60 * 1000,
      remainingSec: length * 60,
      running: true,
    };
    setSession(fresh);
    setRemaining(fresh.durationSec);
    saveSession(fresh);
  };

  const pause = () => {
    if (!session) return;
    const left = session.endsAt ? Math.max(0, (session.endsAt - Date.now()) / 1000) : session.remainingSec;
    const next: RunningSession = { ...session, running: false, endsAt: null, remainingSec: left };
    setSession(next);
    setRemaining(left);
    saveSession(next);
  };

  const resume = () => {
    if (!session) return;
    const next: RunningSession = {
      ...session,
      running: true,
      endsAt: Date.now() + session.remainingSec * 1000,
    };
    setSession(next);
    saveSession(next);
  };

  const reset = () => {
    clearSession();
    const fresh = idleSession(length);
    setSession(fresh);
    setRemaining(fresh.remainingSec);
  };

  const changeLength = (minutes: number) => {
    setLength(minutes);
    const fresh = idleSession(minutes);
    setSession(fresh);
    setRemaining(fresh.remainingSec);
    clearSession();
  };

  const running = session?.running === true;
  const today = useMemo(() => statsForDay(log), [log]);
  const progress = session ? 1 - remaining / Math.max(1, session.durationSec) : 0;
  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  const capLeft = Math.max(0, DAILY_SESSION_CAP - awarded);

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
      {/* ------------------------------- timer ------------------------------- */}
      <section className="nx-panel nx-rule-gold flex flex-col gap-4 p-4 sm:p-5" aria-labelledby="khulwa-timer">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="khulwa-timer" className="nx-h3">
            {S.heading}
          </h2>
          <span
            className={cn(
              "nx-chip",
              running && "border-accent/40 text-accent",
              !running && session && session.remainingSec > 0 && session.remainingSec < session.durationSec && "border-warn/40 text-warn",
            )}
          >
            <span className={cn("size-1.5 rounded-full", running ? "bg-accent" : "bg-soft/60")} aria-hidden="true" />
            {running ? S.running : session && session.remainingSec < session.durationSec ? S.paused : S.idle}
          </span>
        </div>

        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
          <div className="relative grid size-[196px] shrink-0 place-items-center">
            <svg viewBox="0 0 200 200" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
              <circle cx="100" cy="100" r={radius} fill="none" stroke="var(--nx-line)" strokeWidth="6" />
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="var(--nx-accent)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - progress)}
                style={{ transition: "stroke-dashoffset 400ms linear" }}
              />
            </svg>
            <div className="text-center">
              <p className="nx-num text-[2.4rem] font-semibold leading-none tabular-nums">{clockText(remaining)}</p>
              <p className="nx-xs mt-1 text-soft">{S.minutes(length)}</p>
            </div>
          </div>

          <div className="flex w-full flex-col gap-3">
            <div>
              <p className="nx-label mb-1.5 text-soft">{S.lengthLabel}</p>
              <div className="flex flex-wrap gap-1.5">
                {SESSION_LENGTHS.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() => changeLength(minutes)}
                    aria-pressed={length === minutes}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition",
                      length === minutes
                        ? "border-accent/50 bg-accent/10 text-accent"
                        : "border-line text-muted hover:border-line-strong hover:text-main",
                    )}
                  >
                    {S.minutes(minutes)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!running ? (
                <button
                  type="button"
                  onClick={session && session.remainingSec > 0 && session.remainingSec < session.durationSec ? resume : start}
                  className="nx-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold"
                >
                  <Play className="size-4" />
                  {session && session.remainingSec > 0 && session.remainingSec < session.durationSec ? S.resume : S.start}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={pause}
                  className="nx-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold"
                >
                  <Pause className="size-4" />
                  {S.pause}
                </button>
              )}
              <button
                type="button"
                onClick={reset}
                className="nx-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium"
              >
                <RotateCcw className="size-3.5" />
                {S.reset}
              </button>
            </div>

            <p className="nx-xs leading-relaxed text-soft">{S.xpNote(SESSION_POINTS, DAILY_SESSION_CAP)}</p>
            {capLeft === 0 ? <p className="nx-xs text-warn">{S.capReached(DAILY_SESSION_CAP)}</p> : null}
          </div>
        </div>

        <div className="mt-auto border-t border-line pt-3">
          <p className="nx-label mb-1.5 text-soft">{S.todayTitle}</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: "sessions", value: today.sessions, label: strip.sessions[lang] },
              { key: "minutes", value: today.minutes, label: strip.minutes[lang] },
              { key: "points", value: today.points, label: strip.points[lang] },
            ].map((item) => (
              <div key={item.key} className="rounded-lg bg-main/[0.03] px-2.5 py-2 text-center">
                <p className="nx-num text-[15px] font-semibold tabular-nums">{formatNumber(item.value)}</p>
                <p className="nx-xs mt-0.5 text-soft">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------- sound ------------------------------- */}
      <section className="nx-panel flex flex-col gap-3 p-4" aria-labelledby="khulwa-sound">
        <div>
          <h2 id="khulwa-sound" className="nx-h3">
            {L.sounds.heading}
          </h2>
          <p className="nx-xs mt-1 leading-relaxed text-soft">{L.sounds.sub}</p>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {(["silence", "rain", "waves", "fire"] as SoundKey[]).map((key) => {
            const Icon = SOUND_ICONS[key];
            const active = sound === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => void pickSound(key)}
                aria-pressed={active}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[12.5px] font-medium transition",
                  active
                    ? "border-accent/50 bg-accent/10 text-accent"
                    : "border-line text-muted hover:border-line-strong hover:text-main",
                )}
              >
                <Icon className="size-4 shrink-0" strokeWidth={1.8} />
                <span className="truncate">{L.sounds[key]}</span>
              </button>
            );
          })}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="nx-label flex items-center justify-between text-soft">
            <span>{L.sounds.volume}</span>
            <span className="nx-num tabular-nums">{formatNumber(Math.round(volume * 100))}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(volume * 100)}
            onChange={(event) => changeVolume(Number(event.target.value) / 100)}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-[var(--nx-accent)]"
            aria-label={L.sounds.volume}
          />
        </label>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
          <div className="flex items-center gap-1.5 text-soft">
            <Timer className="size-3.5" strokeWidth={1.8} />
            <span className="nx-xs">
              {L.session.todayPoints(today.points)} · {lang === "ar" ? `المستوى ${formatNumber(level.level)}` : `Level ${formatNumber(level.level)}`}
            </span>
          </div>
          {sound !== "silence" ? <Volume2 className="size-4 text-accent" strokeWidth={1.8} /> : <VolumeX className="size-4 text-soft" strokeWidth={1.8} />}
        </div>
      </section>

      {/* ------------------------------- log -------------------------------- */}
      <section className="nx-panel p-4 lg:col-span-2" aria-labelledby="khulwa-log">
        <h2 id="khulwa-log" className="nx-h3 mb-2">
          {S.logTitle}
        </h2>
        {log.length === 0 ? (
          <p className="nx-sm text-soft">{S.logEmpty}</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {log.slice(0, 12).map((entry) => (
              <li key={entry.at} className="nx-chip nx-num tabular-nums">
                {new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                }).format(new Date(entry.at))}
                {" · "}
                {S.minutes(entry.minutes)}
                {entry.points > 0 ? ` · +${entry.points}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
