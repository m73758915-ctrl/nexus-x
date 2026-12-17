"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BookOpen,
  CheckCircle2,
  CloudRain,
  Disc3,
  Droplets,
  FileAudio,
  Flame,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Timer,
  TreePine,
  Volume2,
  VolumeX,
  Waves,
  Wind,
} from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { notice } from "@/lib/ui/notice";
import { awardXp, levelInfo, readXp } from "@/lib/xp/store";
import { DEFAULT_VOLUME, MOODS, MoodEngine, type MoodKey } from "@/lib/khulwa/sounds";
import { CameraPresence } from "@/components/khulwa/camera-presence";
import { HistoryChart } from "@/components/khulwa/history-chart";
import { MathLine } from "@/components/khulwa/math-line";
import {
  CHECKIN_EVERY_MIN,
  CHECKIN_GRACE_SEC,
  DAILY_POINTS_CAP,
  DAILY_SESSION_CAP,
  FLOOR_POINTS,
  MOOD_KEY,
  SESSION_LENGTHS,
  VOLUME_KEY,
  clockText,
  clearSession,
  examBonus,
  fetchHistory,
  fetchOutline,
  generateExam,
  idleSession,
  khulwaText,
  listMaterials,
  readChosenMaterial,
  readRoom,
  readSession,
  saveChosenMaterial,
  saveSession as saveRunningSession,
  saveSessionRecord,
  sessionPoints,
  statsForDay,
  type ExamQuestion,
  type Material,
  type OutlineChapter,
  type RunningSession,
  OWN_MUSIC_MAX_BYTES,
  canDecode,
  clearOwnMusic,
  loadOwnMusic,
  saveOwnMusic,
  type SessionRecord,
} from "@/lib/khulwa/khulwa";
import { cn } from "@/lib/utils/cn";

/**
 * The session half of the room.
 *
 * The loop is: pick the material → sit with the timer, which runs only while the
 * person is there → say which part of the file was covered → answer a short exam
 * built from exactly that part → the score pays, once, up to a daily cap.
 *
 * Two rules shape the code. The clock is stored as an end time, so a refresh or
 * a locked phone cannot drift it. And the ledger only ever grows: a weak exam
 * adds nothing, and nothing here can subtract from the total.
 */

const MOOD_ICONS: Record<MoodKey, typeof CloudRain> = {
  silence: VolumeX,
  pad: Waves,
  piano: Music,
  rain: CloudRain,
  lofi: Disc3,
  wind: Wind,
  ocean: Droplets,
  bell: Bell,
  fire: Flame,
  forest: TreePine,
  file: FileAudio,
};

const strip = {
  sessions: { ar: "جلسات", en: "Sessions" },
  minutes: { ar: "دقائق", en: "Minutes" },
  points: { ar: "نقاط", en: "Points" },
};

type Stage = "setup" | "running" | "scope" | "exam" | "result";

export function SessionPanel({ onOpenLibrary }: { onOpenLibrary: () => void }) {
  const { lang, formatNumber } = useI18n();
  const L = khulwaText[lang];
  const S = L.session;

  const [room, setRoom] = useState("");
  const [materials, setMaterials] = useState<Material[]>([]);
  const [chosen, setChosen] = useState<Material | null>(null);
  const [stage, setStage] = useState<Stage>("setup");
  const [session, setSession] = useState<RunningSession | null>(null);
  const [length, setLength] = useState<number>(SESSION_LENGTHS[0]);
  const [remaining, setRemaining] = useState<number>(SESSION_LENGTHS[0] * 60);
  const [history, setHistory] = useState<SessionRecord[]>([]);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [level, setLevel] = useState(() => levelInfo(0));
  const [mood, setMood] = useState<MoodKey>("pad");
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  // His own track: a file from his device, kept in the browser only.
  const [own, setOwn] = useState<{ name: string; blob: Blob } | null>(null);
  const [ownError, setOwnError] = useState<string | null>(null);
  const ownInput = useRef<HTMLInputElement | null>(null);

  // the exam leg
  const [chapters, setChapters] = useState<OutlineChapter[]>([]);
  const [outlineLoading, setOutlineLoading] = useState(false);
  const [outlineFailed, setOutlineFailed] = useState(false);
  const [limited, setLimited] = useState(false);
  const [chapter, setChapter] = useState<OutlineChapter | null>(null);
  const [exam, setExam] = useState<{ title: string; scope: string; questions: ExamQuestion[] } | null>(null);
  const [examLoading, setExamLoading] = useState(false);
  const [examFailed, setExamFailed] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [review, setReview] = useState<{ questions: ExamQuestion[]; answers: number[] } | null>(null);
  const [result, setResult] = useState<{
    correct: number;
    total: number;
    floor: number;
    bonus: number;
    points: number;
    saved: boolean;
  } | null>(null);

  // the "still there?" check-in
  const [checkin, setCheckin] = useState(false);
  const [checkinLeft, setCheckinLeft] = useState(CHECKIN_GRACE_SEC);

  const engine = useRef<MoodEngine | null>(null);
  const finishing = useRef(false);
  const nextCheck = useRef(CHECKIN_EVERY_MIN * 60);
  const pausedByUs = useRef(false);

  /* ---- load what the room already knows ---------------------------------- */
  useEffect(() => {
    const code = readRoom();
    setRoom(code);
    setChosen(readChosenMaterial());
    setLevel(levelInfo(readXp().total));
    void listMaterials(code)
      .then(setMaterials)
      .catch(() => undefined);
    void fetchHistory(code)
      .then(setHistory)
      .catch(() => setHistoryFailed(true));
    try {
      const storedMood = window.localStorage.getItem(MOOD_KEY);
      if (storedMood && MOODS.includes(storedMood as MoodKey)) setMood(storedMood as MoodKey);
      const rawVolume = Number(window.localStorage.getItem(VOLUME_KEY));
      if (Number.isFinite(rawVolume) && rawVolume > 0 && rawVolume <= 1) setVolume(rawVolume);
    } catch {
      /* ignore */
    }
    const stored = readSession();
    if (stored) {
      setSession(stored);
      setLength(stored.durationSec / 60);
      setRemaining(stored.remainingSec);
      if (stored.running) setStage("running");
    }
  }, []);

  const today = useMemo(() => statsForDay(history), [history]);
  const capLeft = Math.max(0, DAILY_SESSION_CAP - today.sessions);
  const pointsLeft = Math.max(0, DAILY_POINTS_CAP - today.points);

  const reloadHistory = useCallback(async (code: string) => {
    try {
      setHistory(await fetchHistory(code));
      setHistoryFailed(false);
    } catch {
      setHistoryFailed(true);
    }
  }, []);

  /* ---- the clock --------------------------------------------------------- */
  const endSession = useCallback(() => {
    if (finishing.current) return;
    finishing.current = true;
    const minutes = session ? Math.round(session.durationSec / 60) : length;
    clearSession();
    engine.current?.stop();
    setCheckin(false);
    setStage("scope");
    setChapters([]);
    setChapter(null);
    setExam(null);
    setResult(null);
    setAnswers([]);
    setRemaining(0);
    notice(S.endSub(minutes));
    finishing.current = false;
  }, [session, length, S]);

  useEffect(() => {
    if (stage !== "running" || !session?.running || !session.endsAt) return;
    const tick = () => {
      const left = (session.endsAt! - Date.now()) / 1000;
      if (left <= 0) {
        setRemaining(0);
        endSession();
        return;
      }
      setRemaining(left);
      const elapsed = session.durationSec - left;
      if (elapsed >= nextCheck.current && !checkin) {
        setCheckin(true);
        setCheckinLeft(CHECKIN_GRACE_SEC);
      }
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [stage, session, endSession, checkin]);

  /* ---- the room only counts while the person is there -------------------- */
  const pause = useCallback(
    (why?: "hidden") => {
      engine.current?.stop();
      setSession((current) => {
        if (!current || !current.running) return current;
        const left = current.endsAt ? Math.max(0, (current.endsAt - Date.now()) / 1000) : current.remainingSec;
        const next: RunningSession = { ...current, running: false, endsAt: null, remainingSec: left };
        saveRunningSession(next);
        setRemaining(left);
        return next;
      });
      setCheckin(false);
      if (why === "hidden" && !pausedByUs.current) {
        pausedByUs.current = true;
        notice(S.pausedHidden, "error");
        window.setTimeout(() => {
          pausedByUs.current = false;
        }, 4000);
      }
    },
    [S.pausedHidden],
  );

  useEffect(() => {
    if (stage !== "running") return;
    // Only a hidden page pauses the session. Window blur is not the same thing:
    // the browser's own camera permission sheet, a notification shade or the
    // address bar all blur the page without the person leaving, and pausing on
    // those made the camera look broken. Being away for real is caught by the
    // page hiding and by the check-in.
    const onHidden = () => {
      if (document.visibilityState === "hidden") pause("hidden");
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [stage, pause]);

  /* ---- the check-in window ---------------------------------------------- */
  useEffect(() => {
    if (!checkin) return;
    const timer = window.setInterval(() => {
      setCheckinLeft((left) => {
        if (left <= 1) {
          window.clearInterval(timer);
          nextCheck.current += CHECKIN_EVERY_MIN * 60;
          setCheckin(false);
          pause();
          notice(S.checkinMissed, "error");
          return 0;
        }
        return left - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [checkin, pause, S.checkinMissed]);

  const answerCheckin = () => {
    nextCheck.current += CHECKIN_EVERY_MIN * 60;
    setCheckin(false);
  };

  /* ---- audio ------------------------------------------------------------ */
  useEffect(() => {
    return () => {
      engine.current?.stop();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    void loadOwnMusic().then((saved) => {
      if (saved) setOwn(saved);
    });
  }, []);

  const playOwn = useCallback(
    async (item: { name: string; blob: Blob }, start: boolean) => {
      if (!engine.current) engine.current = new MoodEngine();
      if (!start) {
        setOwnError(null);
        return;
      }
      const result = await engine.current.playFile(item.blob, volume);
      if (result === "undecodable") setOwnError(L.sounds.ownBadFormat);
      else if (result === "failed") setOwnError(L.sounds.ownFailed);
      else setOwnError(null);
    },
    [L.sounds.ownBadFormat, L.sounds.ownFailed, volume],
  );

  const chooseOwn = useCallback(
    async (file: File) => {
      // The line under the row belongs to the file the row is showing. When a
      // good file is already there, a bad attempt speaks as a passing notice
      // instead, so nothing red ever sits under a file that plays fine.
      const complain = (message: string) => {
        if (own) notice(message, "error");
        else setOwnError(message);
      };
      setOwnError(null);
      if (file.size > OWN_MUSIC_MAX_BYTES) {
        complain(L.sounds.ownTooBig);
        return;
      }
      const readable = await canDecode(file);
      if (!readable) {
        complain(L.sounds.ownBadFormat);
        return;
      }
      setOwnError(null);
      const item = { name: file.name, blob: file };
      setOwn(item);
      await saveOwnMusic(item.name, item.blob);
      setMood("file");
      try {
        window.localStorage.setItem(MOOD_KEY, "file");
      } catch {
        /* ignore */
      }
      await playOwn(item, stage === "running");
      notice(L.sounds.ownSaved);
    },
    [L.sounds.ownBadFormat, L.sounds.ownSaved, L.sounds.ownTooBig, own, playOwn, stage],
  );

  const dropOwn = useCallback(async () => {
    setOwn(null);
    setOwnError(null);
    await clearOwnMusic();
    if (mood === "file") {
      engine.current?.stop();
      engine.current = null;
      setMood("silence");
      try {
        window.localStorage.setItem(MOOD_KEY, "silence");
      } catch {
        /* ignore */
      }
    }
  }, [mood]);

  const pickMood = useCallback(
    async (key: MoodKey) => {
      setMood(key);
      try {
        window.localStorage.setItem(MOOD_KEY, key);
      } catch {
        /* ignore */
      }
      if (key === "silence") {
        engine.current?.stop();
        engine.current = null;
        return;
      }
      // Choosing a mood while the session runs starts it at once; otherwise it
      // waits for the next session, because nothing here plays on a page load.
      if (stage !== "running") return;
      if (!engine.current) engine.current = new MoodEngine();
      const ok = await engine.current.play(key, volume);
      if (!ok) notice(L.sounds.blocked, "error");
    },
    [L.sounds.blocked, volume, stage],
  );

  const changeVolume = useCallback((next: number) => {
    setVolume(next);
    engine.current?.setVolume(next);
    try {
      window.localStorage.setItem(VOLUME_KEY, String(next));
    } catch {
      /* ignore */
    }
  }, []);

  /* ---- starting, pausing, resuming -------------------------------------- */
  const start = () => {
    const fresh: RunningSession = {
      durationSec: length * 60,
      endsAt: Date.now() + length * 60 * 1000,
      remainingSec: length * 60,
      running: true,
      materialPath: chosen?.pathname ?? null,
      materialName: chosen?.name ?? null,
    };
    nextCheck.current = CHECKIN_EVERY_MIN * 60;
    setSession(fresh);
    setRemaining(fresh.durationSec);
    saveRunningSession(fresh);
    setStage("running");
    // The music starts with the session, never on a page load: the click that
    // started the session is the gesture browsers want anyway.
    if (mood === "file") {
      if (own) void playOwn(own, true);
    } else if (mood !== "silence") {
      if (!engine.current) engine.current = new MoodEngine();
      void engine.current.play(mood, volume).then((ok) => {
        if (!ok) notice(L.sounds.blocked, "error");
      });
    }
  };

  const resume = () => {
    if (mood === "file") {
      if (own) void playOwn(own, true);
    } else if (mood !== "silence") {
      if (!engine.current) engine.current = new MoodEngine();
      void engine.current.play(mood, volume);
    }
    setSession((current) => {
      if (!current) return current;
      const next: RunningSession = { ...current, running: true, endsAt: Date.now() + current.remainingSec * 1000 };
      saveRunningSession(next);
      return next;
    });
    setStage("running");
  };

  const reset = () => {
    engine.current?.stop();
    clearSession();
    const fresh = idleSession(length);
    setSession(fresh);
    setRemaining(fresh.remainingSec);
    setStage("setup");
    nextCheck.current = CHECKIN_EVERY_MIN * 60;
  };

  const changeLength = (minutes: number) => {
    setLength(minutes);
    const fresh = idleSession(minutes);
    setSession(fresh);
    setRemaining(fresh.remainingSec);
    clearSession();
  };

  const choose = (material: Material) => {
    setChosen(material);
    saveChosenMaterial(material);
  };

  /* ---- the exam leg ----------------------------------------------------- */
  const loadOutline = useCallback(async () => {
    if (!chosen) return;
    setOutlineLoading(true);
    setOutlineFailed(false);
    setLimited(false);
    try {
      const list = await fetchOutline(room, chosen.pathname, lang);
      setChapters(list);
      if (list.length === 1) setChapter(list[0]);
    } catch (error) {
      if (error instanceof Error && error.message === "rate_limited") setLimited(true);
      else setOutlineFailed(true);
    } finally {
      setOutlineLoading(false);
    }
  }, [chosen, room, lang]);

  useEffect(() => {
    if (stage === "scope" && chosen && chapters.length === 0 && !outlineLoading && !outlineFailed) {
      void loadOutline();
    }
  }, [stage, chosen, chapters.length, outlineLoading, outlineFailed, loadOutline]);

  const buildExam = useCallback(async () => {
    if (!chosen || !chapter) return;
    setStage("exam");
    setExamLoading(true);
    setExamFailed(false);
    setLimited(false);
    try {
      const built = await generateExam(room, chosen.pathname, chapter, lang);
      setExam(built);
      setAnswers(new Array(built.questions.length).fill(-1));
    } catch (error) {
      if (error instanceof Error && error.message === "rate_limited") setLimited(true);
      else setExamFailed(true);
    } finally {
      setExamLoading(false);
    }
  }, [chosen, chapter, room, lang]);

  const submitExam = useCallback(async () => {
    if (!exam) return;
    const correct = exam.questions.reduce((sum, question, index) => (answers[index] === question.correct ? sum + 1 : sum), 0);
    const raw = sessionPoints(correct);
    const points = capLeft === 0 || pointsLeft === 0 ? 0 : Math.min(raw, pointsLeft);
    const floor = points > 0 ? Math.min(FLOOR_POINTS, points) : 0;
    const bonus = Math.max(0, points - floor);
    if (points > 0) setLevel(levelInfo(awardXp("khulwa", points).total));

    const record: SessionRecord = {
      at: Date.now(),
      minutes: session ? Math.round(session.durationSec / 60) : length,
      material: chosen?.name ?? "",
      materialPath: chosen?.pathname ?? "",
      scope: chapter?.label ?? "",
      score: exam.questions.length ? Math.round((correct / exam.questions.length) * 100) : 0,
      correct,
      total: exam.questions.length,
      points,
    };
    let saved = true;
    try {
      await saveSessionRecord(room, record);
      await reloadHistory(room);
    } catch {
      saved = false;
    }
    setReview({ questions: exam.questions, answers: [...answers] });
    setResult({ correct, total: exam.questions.length, floor, bonus, points, saved });
    setStage("result");
  }, [exam, answers, capLeft, pointsLeft, session, length, chosen, chapter, room, reloadHistory]);

  const restart = () => {
    setStage("setup");
    setExam(null);
    setResult(null);
    setAnswers([]);
    setChapters([]);
    setChapter(null);
    reset();
  };

  /* ---- drawing ---------------------------------------------------------- */
  const running = session?.running === true;
  const progress = session ? 1 - remaining / Math.max(1, session.durationSec) : 0;
  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  const examinable = materials.filter((material) => /\.(pdf|jpe?g|png|webp|heic|heif)$/i.test(material.name));

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="nx-panel nx-rule-gold flex flex-col gap-4 p-4 sm:p-5" aria-labelledby="khulwa-timer">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="khulwa-timer" className="nx-h3">
            {stage === "scope" ? S.endTitle : stage === "exam" ? S.examTitle : stage === "result" ? S.resultTitle : S.heading}
          </h2>
          {stage === "running" || stage === "setup" ? (
            <span
              className={cn(
                "nx-chip",
                running ? "border-accent/40 text-accent" : session && session.remainingSec < session.durationSec ? "border-warn/40 text-warn" : "",
              )}
            >
              <span className={cn("size-1.5 rounded-full", running ? "bg-accent" : "bg-soft/60")} aria-hidden="true" />
              {running ? S.running : session && session.remainingSec < session.durationSec ? S.paused : S.idle}
            </span>
          ) : null}
        </div>

        {/* ------------------------------ setup ------------------------------ */}
        {stage === "setup" ? (
          <div className="flex flex-col gap-3">
            <div>
              <p className="nx-label mb-1.5 text-soft">{S.materialTitle}</p>
              {examinable.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line p-3 text-center">
                  <p className="nx-sm text-soft">{S.materialNone}</p>
                  <button type="button" onClick={onOpenLibrary} className="nx-primary mt-2 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold">
                    <BookOpen className="size-4" />
                    {S.materialLink}
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {examinable.map((material) => (
                    <button
                      key={material.pathname}
                      type="button"
                      onClick={() => choose(material)}
                      aria-pressed={chosen?.pathname === material.pathname}
                      className={cn(
                        "max-w-full truncate rounded-lg border px-2.5 py-1.5 text-[12.5px] font-medium transition",
                        chosen?.pathname === material.pathname
                          ? "border-accent/50 bg-accent/10 text-accent"
                          : "border-line text-muted hover:border-line-strong hover:text-main",
                      )}
                    >
                      {material.name}
                    </button>
                  ))}
                </div>
              )}
              <p className="nx-xs mt-1.5 text-soft">{S.materialHint}</p>
            </div>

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
              <button
                type="button"
                onClick={start}
                disabled={!chosen}
                className="nx-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold disabled:opacity-45"
              >
                <Play className="size-4" />
                {S.start}
              </button>
              <p className="nx-xs text-soft">{S.xpNote(6, DAILY_POINTS_CAP, FLOOR_POINTS)}</p>
            </div>
          </div>
        ) : null}

        {/* ----------------------------- running ----------------------------- */}
        {stage === "running" || (session && stage === "setup") ? (
          stage === "running" ? (
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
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
                  <p className="nx-xs mt-1 truncate px-2 text-soft">{session?.materialName ?? S.minutes(length)}</p>
                </div>
              </div>
              <div className="flex w-full flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {running ? (
                    <button type="button" onClick={() => pause()} className="nx-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold">
                      <Pause className="size-4" />
                      {S.pause}
                    </button>
                  ) : (
                    <button type="button" onClick={resume} className="nx-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold">
                      <Play className="size-4" />
                      {S.resume}
                    </button>
                  )}
                  <button type="button" onClick={reset} className="nx-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium">
                    <RotateCcw className="size-3.5" />
                    {S.reset}
                  </button>
                </div>
                <p className="nx-xs leading-relaxed text-soft">{S.xpNote(6, DAILY_POINTS_CAP, FLOOR_POINTS)}</p>
              </div>
            </div>
          ) : null
        ) : null}

        {/* ------------------------------ scope ------------------------------ */}
        {stage === "scope" ? (
          <div className="flex flex-col gap-3">
            <p className="nx-sm text-muted">{S.endSub(session ? Math.round(session.durationSec / 60) : length)}</p>
            {chosen ? <p className="nx-h3">{S.scopeAsk(chosen.name)}</p> : null}
            <p className="nx-xs text-soft">{S.scopeHint}</p>

            {outlineLoading ? (
              <p className="nx-sm flex items-center gap-2 text-soft">
                <Loader2 className="size-4 animate-spin text-accent" />
                {S.scopeLoading}
              </p>
            ) : limited ? (
              <p className="nx-sm text-danger">{S.limitReached}</p>
            ) : outlineFailed ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="nx-sm text-danger">{S.scopeError}</p>
                <button type="button" onClick={() => void loadOutline()} className="nx-ghost rounded-lg px-2.5 py-1 text-[12px] font-medium">
                  {S.scopeContinue}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {chapters.map((item) => (
                  <button
                    key={`${item.label}-${item.from ?? "x"}`}
                    type="button"
                    onClick={() => setChapter(item)}
                    title={item.label}
                    aria-pressed={chapter?.label === item.label}
                    className={cn(
                      "rounded-lg border px-2.5 py-1.5 text-[12.5px] font-medium transition",
                      chapter?.label === item.label
                        ? "border-accent/50 bg-accent/10 text-accent"
                        : "border-line text-muted hover:border-line-strong hover:text-main",
                    )}
                  >
                    {lang === "ar" ? item.labelLocal || item.label : item.label}
                    {item.from && item.to ? (
                      <span className="ms-1.5 text-soft/80">
                        {formatNumber(item.from)}–{formatNumber(item.to)}
                      </span>
                    ) : null}
                  </button>
                ))}
                {chosen ? (
                  <button
                    type="button"
                    onClick={() => setChapter({ label: chosen.name, labelLocal: chosen.name, from: null, to: null })}
                    aria-pressed={chapter?.label === chosen.name}
                    className={cn(
                      "rounded-lg border px-2.5 py-1.5 text-[12.5px] font-medium transition",
                      chapter?.label === chosen.name
                        ? "border-accent/50 bg-accent/10 text-accent"
                        : "border-line text-muted hover:border-line-strong hover:text-main",
                    )}
                  >
                    {S.scopeAll}
                  </button>
                ) : null}
              </div>
            )}

            <div>
              <button
                type="button"
                onClick={() => void buildExam()}
                disabled={!chapter || examLoading}
                className="nx-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold disabled:opacity-45"
              >
                {examLoading ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                {S.scopeContinue}
              </button>
            </div>
          </div>
        ) : null}

        {/* ------------------------------- exam ------------------------------ */}
        {stage === "exam" ? (
          <div className="flex flex-col gap-3">
            {examLoading ? (
              <p className="nx-sm flex items-center gap-2 text-soft">
                <Loader2 className="size-4 animate-spin text-accent" />
                {S.examLoading}
              </p>
            ) : limited ? (
              <p className="nx-sm text-danger">{S.limitReached}</p>
            ) : examFailed ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="nx-sm text-danger">{S.examError}</p>
                <button type="button" onClick={() => void buildExam()} className="nx-ghost rounded-lg px-2.5 py-1 text-[12px] font-medium">
                  {S.scopeContinue}
                </button>
              </div>
            ) : exam ? (
              <>
                <p className="nx-xs text-soft">
                  {S.examSub(lang === "ar" ? chapter?.labelLocal || exam.scope : exam.scope)}
                </p>
                {/* dir=auto: an Arabic exam reads right to left, an English one
                    left to right, and the question number sits at the start of
                    the line either way. */}
                <ol className="flex flex-col gap-3" dir="auto">
                  {exam.questions.map((question, index) => (
                    <li key={index} className="rounded-xl border border-line p-3">
                      <p className="flex gap-1.5 text-[13.5px] font-medium leading-relaxed text-main">
                        <span className="nx-num shrink-0 tabular-nums text-soft">{formatNumber(index + 1)}.</span>
                        <span className="text-start">
                          <MathLine text={question.q} />
                        </span>
                      </p>
                      <div className="mt-2 flex flex-col gap-1">
                        {question.options.map((option, optionIndex) => (
                          <label
                            key={optionIndex}
                            className={cn(
                              "flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-1.5 text-[12.5px] transition",
                              answers[index] === optionIndex
                                ? "border-accent/50 bg-accent/10 text-accent"
                                : "border-line text-muted hover:border-line-strong hover:text-main",
                            )}
                          >
                            <input
                              type="radio"
                              name={`khulwa-q-${index}`}
                              checked={answers[index] === optionIndex}
                              onChange={() =>
                                setAnswers((current) => {
                                  const next = [...current];
                                  next[index] = optionIndex;
                                  return next;
                                })
                              }
                              className="mt-0.5 accent-[var(--nx-accent)]"
                            />
                            <span className="text-start">
                              <MathLine text={option} />
                            </span>
                          </label>
                        ))}
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void submitExam()}
                    disabled={answers.some((answer) => answer < 0)}
                    className="nx-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold disabled:opacity-45"
                  >
                    {S.submit}
                  </button>
                  <span className="nx-xs text-soft">
                    {S.answered(answers.filter((answer) => answer >= 0).length, exam.questions.length)}
                  </span>
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        {/* ------------------------------ result ----------------------------- */}
        {stage === "result" && result ? (
          <div className="flex flex-col gap-3">
            <p className="nx-display nx-num text-[2rem] font-semibold tabular-nums text-main">
              {S.resultScore(result.correct, result.total)}
            </p>
            <ul className="flex flex-col gap-1 text-[13px]">
              <li className="flex items-center justify-between gap-3 rounded-lg bg-main/[0.03] px-2.5 py-1.5">
                <span className="text-muted">{S.resultFloor(result.floor)}</span>
              </li>
              <li className="flex items-center justify-between gap-3 rounded-lg bg-main/[0.03] px-2.5 py-1.5">
                <span className="text-muted">{S.resultBonus(result.bonus)}</span>
              </li>
            </ul>
            <p className="nx-h3 text-accent">{S.resultEarned(result.points)}</p>
            <p className="nx-sm text-muted">{S.resultNoSubtract}</p>
            <p className="nx-xs text-soft">{result.saved ? S.resultSaved : S.resultSaveFailed}</p>
            <div>
              <button type="button" onClick={restart} className="nx-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold">
                {S.again}
              </button>
            </div>

            {review ? (
              <div className="border-t border-line pt-3">
                <p className="nx-label mb-2 text-soft">{S.reviewTitle}</p>
                <ol className="flex flex-col gap-2" dir="auto">
                  {review.questions.map((question, index) => {
                    const right = review.answers[index] === question.correct;
                    return (
                      <li key={index} className="rounded-lg border border-line p-2.5">
                        <p className="flex gap-1.5 text-[12.5px] font-medium leading-relaxed text-main">
                          <span className="nx-num shrink-0 tabular-nums text-soft">{formatNumber(index + 1)}.</span>
                          <span className="text-start">
                            <MathLine text={question.q} />
                          </span>
                        </p>
                        <p className={cn("mt-1 text-[12px]", right ? "text-ok" : "text-danger")}>
                          {right ? S.reviewRight : S.reviewWrong}
                          {!right ? (
                            <>
                              {" · "}
                              {S.reviewCorrect}: <MathLine text={question.options[question.correct] ?? ""} />
                            </>
                          ) : null}
                        </p>
                        {question.why ? (
                          <p className="mt-1 text-[11.5px] leading-relaxed text-soft">
                            <span className="text-muted">{S.reviewWhy} </span>
                            <MathLine text={question.why} />
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : null}
          </div>
        ) : null}

        {stage === "setup" ? (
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
        ) : null}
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
          {MOODS.map((key) => {
            const Icon = MOOD_ICONS[key];
            const active = mood === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key === "file") {
                    if (own) {
                      void pickMood("file");
                      void playOwn(own, stage === "running");
                    } else {
                      ownInput.current?.click();
                    }
                    return;
                  }
                  void pickMood(key);
                }}
                aria-pressed={active}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[12.5px] font-medium transition",
                  active ? "border-accent/50 bg-accent/10 text-accent" : "border-line text-muted hover:border-line-strong hover:text-main",
                )}
              >
                <Icon className="size-4 shrink-0" strokeWidth={1.8} />
                <span className="truncate">{L.sounds.moods[key]}</span>
              </button>
            );
          })}
        </div>

        <input
          ref={ownInput}
          type="file"
          accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void chooseOwn(file);
          }}
        />
        <div className="rounded-lg border border-line bg-main/[0.02] px-2.5 py-2">
          {own ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium">{own.name}</p>
                <p className="nx-xs mt-0.5 text-soft">{L.sounds.ownNote}</p>
              </div>
              <button
                type="button"
                onClick={() => void dropOwn()}
                className="nx-ghost shrink-0 rounded-lg px-2 py-1 text-[11.5px] font-medium"
              >
                {L.sounds.ownClear}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <p className="nx-xs leading-relaxed text-soft">{L.sounds.ownNote}</p>
              <button
                type="button"
                onClick={() => ownInput.current?.click()}
                className="nx-ghost shrink-0 rounded-lg px-2 py-1 text-[11.5px] font-medium"
              >
                {L.sounds.ownPick}
              </button>
            </div>
          )}
          {ownError ? <p className="nx-xs mt-1 leading-relaxed text-danger">{ownError}</p> : null}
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
              {lang === "ar" ? `المستوى ${formatNumber(level.level)}` : `Level ${formatNumber(level.level)}`}
            </span>
          </div>
          {mood !== "silence" ? <Volume2 className="size-4 text-accent" strokeWidth={1.8} /> : <VolumeX className="size-4 text-soft" strokeWidth={1.8} />}
        </div>
      </section>

      <div className="lg:col-start-2">
        <CameraPresence active={stage === "running"} sessionMs={(session?.durationSec ?? length * 60) * 1000} />
      </div>

      {/* ------------------------------ history ----------------------------- */}
      <section className="nx-panel p-4 lg:col-span-2" aria-labelledby="khulwa-log">
        <h2 id="khulwa-log" className="nx-h3 mb-2">
          {S.logTitle}
        </h2>
        <div className="mb-3 border-b border-line pb-3">
          <HistoryChart records={history} />
        </div>
        {historyFailed ? (
          <p className="nx-sm text-danger">{S.historyError}</p>
        ) : history.length === 0 ? (
          <p className="nx-sm text-soft">{S.logEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-[color:var(--nx-line)]">
            {history.slice(0, 20).map((record) => (
              <li key={record.at} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[12.5px]">
                <span className="nx-num tabular-nums text-soft">
                  {new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en-GB", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  }).format(new Date(record.at))}
                </span>
                <span className="min-w-0 flex-1 truncate text-main">{record.material}</span>
                {record.scope ? <span className="truncate text-soft">{record.scope}</span> : null}
                <span className="nx-num tabular-nums text-soft">
                  {formatNumber(record.minutes)} {lang === "ar" ? "د" : "min"}
                </span>
                <span className="nx-num tabular-nums text-muted">
                  {formatNumber(record.correct)}/{formatNumber(record.total)}
                </span>
                <span className={cn("nx-num tabular-nums font-semibold", record.points > 0 ? "text-accent" : "text-soft")}>
                  {record.points > 0 ? `+${formatNumber(record.points)}` : "0"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ----------------------------- check-in ----------------------------- */}
      {checkin ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4" role="dialog" aria-modal="true">
          <div className="nx-panel w-full max-w-sm p-4 text-center">
            <p className="nx-h3">{S.checkinTitle}</p>
            <p className="nx-sm mt-1 text-muted">{S.checkinBody}</p>
            <p className="nx-num mt-2 text-[1.6rem] font-semibold tabular-nums text-accent">{clockText(checkinLeft)}</p>
            <button type="button" onClick={answerCheckin} className="nx-primary mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold">
              <CheckCircle2 className="size-4" />
              {S.checkinOk}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
