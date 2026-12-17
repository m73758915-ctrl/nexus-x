"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Download, Loader2, Square, Trash2, Video } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { notice } from "@/lib/ui/notice";
import { cn } from "@/lib/utils/cn";

/**
 * «ادرس معي» — a session recorded and sped up, kept by him.
 *
 * How it actually works, because the honest version matters: a browser cannot
 * take a real-time recording and re-encode it faster without a video pipeline
 * and a muxer, and the format it can write is not the same everywhere (WebM on
 * Chrome and Android, MP4 on Safari when it allows it). What every browser here
 * can do is keep still frames while the session runs and then write those frames
 * into a new video at a chosen frame rate — a real timelapse file, sped up by
 * construction, and small.
 *
 * So: one frame every few seconds (the gap is chosen so a 25-minute session
 * becomes about a minute and a half), then those frames are drawn back at 10 a
 * second and recorded off a canvas. The result is previewed before he keeps it,
 * saved to his own device, and deletable. Nothing is uploaded; there is no
 * upload path in this file at all.
 */

const FRAME_W = 480;
const FRAME_H = 360;
const PLAYBACK_FPS = 10;
const MAX_FRAMES = 900;
const JPEG_QUALITY = 0.6;

const copy = {
  ar: {
    title: "الحضور بالكاميرا",
    off: "الكاميرا مسكّرة",
    on: "الكاميرا شغالة",
    enable: "شغّل الكاميرا",
    stop: "أوقفها",
    consentTitle: "شو بصير بالضبط قبل ما توافق",
    consent: [
      "الكاميرا بتفتح بس لما تضغط «شغّل الكاميرا»، والمتصفح بيسألك أول مرة.",
      "بتشتغل طول الجلسة بس، وبتنطفي لحالها لما الجلسة تخلص أو توقفها.",
      "الصورة بتنعرض على شاشتك أنت بس: ما في رفع للسيرفر ولا لأي مكان تاني، وما في تعرّف على الوجه ولا تحليل.",
      "الصوت ما بينسجّل أبداً، الكاميرا بس.",
      "بتوقفها بضغطة وحدة في أي وقت، والجلسة بتكمل عادي بدونها.",
    ],
    studyTitle: "ادرس معي",
    studySub: "بيسجّل جلستك ويطلعلك فيديو مسرّع تشوف فيه نفسك بتشتغل. بينزل على جهازك، وما بينرفع على السيرفر.",
    start: "سجّل الجلسة",
    stopRec: "وقّف وسرّع",
    recording: "عم بسجّل",
    frames: (n: number) => `${n} صورة`,
    estimate: (seconds: number) => `الناتج حوالي ${seconds} ثانية`,
    saving: "عم بجهّز الفيديو…",
    preview: "هيك بيطلع الفيديو",
    download: "نزّل الفيديو",
    discard: "احذف",
    discarded: "انحذف. ما بقي شي على جهازك.",
    saved: "الفيديو جاهز، نزّله قبل ما تسكّر الصفحة.",
    empty: "ما في شي مسجّل بعد.",
    denied: "المتصفح رفض فتح الكاميرا. بتقدر تسمح لها من إعدادات الموقع وتجرّب مرة ثانية.",
    unsupported: "هذا المتصفح ما بيدعم تسجيل الفيديو، فما بينفع نطلّع الملف. الكاميرا بتشتغل عادي.",
    needCamera: "شغّل الكاميرا أول، وبعدها بيشتغل التسجيل.",
    needSession: "التسجيل بيشتغل مع الجلسة. ابدأ جلسة أول.",
    slow: "الفيديو عم ياخد وقت لأنه بيعيد بناء الصور. خلّي الصفحة مفتوحة.",
    needSessionCam: "الكاميرا بتفتح مع بداية الجلسة. ابدأ جلسة وبعدها اضغط.",
    errNotAllowed:
      "ما أعطيت إذن الكاميرا للموقع. من أيقونة القفل جنب العنوان في المتصفح: الأذونات ← الكاميرا ← السماح، وبعدها جرّب مرة ثانية.",
    errNotFound: "المتصفح ما لاقى كاميرا على هذا الجهاز. إذا الكاميرا شغالة في تطبيق تاني، سكّره وجرّب.",
    errNotReadable: "الكاميرا مشغولة بتطبيق تاني. سكّر التطبيق التاني وجرّب مرة ثانية.",
    errSecurity:
      "المتصفح منع الكاميرا لأسباب أمان: الصفحة لازم تكون HTTPS، وإذا كنت بتفتح الموقع داخل متصفح تطبيق (فيسبوك أو انستغرام) افتحه في كروم أو سفاري.",
    errNoApi: "هذا المتصفح ما بيعرض الكاميرا لصفحات الويب. جرّب كروم أو سفاري، أو حدّث المتصفح.",
    errUnknown: (name: string) => `تعذّر فتح الكاميرا (${name}). جرّب مرة ثانية، وإذا تكرر ابعتلي هذا الاسم.`,
  },
  en: {
    title: "Camera presence",
    off: "Camera off",
    on: "Camera on",
    enable: "Turn the camera on",
    stop: "Turn it off",
    consentTitle: "Exactly what happens, before you agree",
    consent: [
      "The camera opens only when you press “Turn the camera on”, and the browser asks once.",
      "It runs only during the session, and stops by itself when the session ends or you stop it.",
      "The picture is shown on your screen only: nothing is uploaded anywhere, and there is no face recognition or analysis.",
      "Sound is never recorded. Video only.",
      "One tap stops it at any time, and the session carries on without it.",
    ],
    studyTitle: "Study with me",
    studySub: "Records your session and gives you a sped-up video of yourself working. It saves to your device, never to the server.",
    start: "Record the session",
    stopRec: "Stop and speed up",
    recording: "Recording",
    frames: (n: number) => `${n} frames`,
    estimate: (seconds: number) => `About ${seconds}s of video`,
    saving: "Building the video…",
    preview: "This is the result",
    download: "Download the video",
    discard: "Delete",
    discarded: "Deleted. Nothing is left on your device.",
    saved: "The video is ready — download it before closing the page.",
    empty: "Nothing recorded yet.",
    denied: "The browser refused the camera. Allow it in the site settings and try again.",
    unsupported: "This browser cannot record video, so the file cannot be built. The camera itself works.",
    needCamera: "Turn the camera on first; recording works on top of it.",
    needSession: "Recording runs with a session. Start one first.",
    slow: "Rebuilding the frames takes a moment. Keep the page open.",
    needSessionCam: "The camera opens with the session. Start a session, then press.",
    errNotAllowed:
      "The site has no camera permission. In the browser's lock icon next to the address: Permissions, Camera, Allow, then try again.",
    errNotFound: "The browser found no camera on this device. If another app is using it, close that app and try again.",
    errNotReadable: "The camera is busy in another app. Close that app and try again.",
    errSecurity:
      "The browser blocked the camera for security: the page must be HTTPS, and an in-app browser (Facebook, Instagram) has to be opened in Chrome or Safari.",
    errNoApi: "This browser does not give web pages a camera. Try Chrome or Safari, or update the browser.",
    errUnknown: (name: string) => `Could not open the camera (${name}). Try again, and send me that name if it repeats.`,
  },
} as const;

function pickMimeType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = ["video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      /* keep trying */
    }
  }
  return null;
}

export function CameraPresence({
  active,
  sessionMs,
}: {
  /** a session is running right now */
  active: boolean;
  /** how long that session is, so the frame gap can be chosen to fit */
  sessionMs: number;
}) {
  const { lang } = useI18n();
  const L = copy[lang];

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [frames, setFrames] = useState(0);
  const [clip, setClip] = useState<{ url: string; type: string; bytes: number } | null>(null);
  const [showConsent, setShowConsent] = useState(false);
  /** how long the finished video will be, decided when recording starts */
  const [plannedSec, setPlannedSec] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const shots = useRef<string[]>([]);
  const grabber = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef<number>(0);
  const gapRef = useRef<number>(2000);

  const stopCamera = useCallback(() => {
    if (grabber.current) {
      clearInterval(grabber.current);
      grabber.current = null;
    }
    setRecording(false);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  useEffect(() => {
    return () => {
      if (grabber.current) clearInterval(grabber.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [stream]);

  const enable = async () => {
    setFailure(null);
    if (!active) {
      setFailure(L.needSessionCam);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setFailure(L.errNoApi);
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
      streamRef.current = media;
      setStream(media);
    } catch (error) {
      const name = error instanceof Error ? error.name : "UnknownError";
      console.warn("[khulwa] camera refused:", name);
      if (name === "NotAllowedError" || name === "PermissionDeniedError") setFailure(L.errNotAllowed);
      else if (name === "NotFoundError" || name === "DevicesNotFoundError") setFailure(L.errNotFound);
      else if (name === "NotReadableError" || name === "TrackStartError") setFailure(L.errNotReadable);
      else if (name === "SecurityError") setFailure(L.errSecurity);
      else setFailure(L.errUnknown(name));
    }
  };

  const grabFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    if (shots.current.length >= MAX_FRAMES) return;
    const canvas = document.createElement("canvas");
    canvas.width = FRAME_W;
    canvas.height = FRAME_H;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0, FRAME_W, FRAME_H);
    shots.current.push(canvas.toDataURL("image/jpeg", JPEG_QUALITY));
    setFrames(shots.current.length);
  }, []);

  const startRecording = () => {
    if (!stream) {
      setFailure(L.needCamera);
      return;
    }
    if (!active) {
      setFailure(L.needSession);
      return;
    }
    if (!pickMimeType()) {
      setFailure(L.unsupported);
      return;
    }
    setFailure(null);
    if (clip) {
      URL.revokeObjectURL(clip.url);
      setClip(null);
    }
    shots.current = [];
    setFrames(0);
    startedAt.current = Date.now();
    setRecording(true);
    grabFrame();
    // The gap follows the session length: a 25-minute sitting becomes about a
    // minute and a half, and a 90-minute one does not become a huge file.
    const gap = Math.max(2000, Math.round(sessionMs / 700));
    gapRef.current = gap;
    setPlannedSec(Math.round(Math.min(MAX_FRAMES, Math.ceil(sessionMs / gap)) / PLAYBACK_FPS));
    grabber.current = setInterval(grabFrame, gap);
  };

  const stopRecording = useCallback(async () => {
    if (grabber.current) {
      clearInterval(grabber.current);
      grabber.current = null;
    }
    setRecording(false);
    const captured: string[] = shots.current.slice();
    const mimeType = pickMimeType();
    if (captured.length === 0 || !mimeType) {
      setFailure(L.unsupported);
      return;
    }
    setSaving(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = FRAME_W;
      canvas.height = FRAME_H;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no-context");
      const out = canvas.captureStream(PLAYBACK_FPS);
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(out, { mimeType, videoBitsPerSecond: 1_600_000 });
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      const finished = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });
      recorder.start();
      const images = await Promise.all(
        captured.map(
          (source) =>
            new Promise<HTMLImageElement>((resolve, reject) => {
              const image = new Image();
              image.onload = () => resolve(image);
              image.onerror = () => reject(new Error("frame"));
              image.src = source;
            }),
        ),
      );
      // Draw them back at playback speed: this is the speed-up.
      for (const image of images) {
        context.drawImage(image, 0, 0, FRAME_W, FRAME_H);
        await new Promise((resolve) => setTimeout(resolve, 1000 / PLAYBACK_FPS));
      }
      recorder.stop();
      const blob = await finished;
      out.getTracks().forEach((track) => track.stop());
      const url = URL.createObjectURL(blob);
      setClip({ url, type: blob.type || mimeType, bytes: blob.size });
      shots.current = [];
      setFrames(0);
      notice(L.saved);
    } catch {
      setFailure(L.unsupported);
    } finally {
      setSaving(false);
    }
  }, [L.unsupported, L.saved]);

  // The camera never outlives the session, and a recording in progress is not
  // thrown away when the session ends: it becomes the video he asked for.
  useEffect(() => {
    if (active) return;
    if (recording) {
      void stopRecording();
      return;
    }
    if (streamRef.current) stopCamera();
  }, [active, recording, stopCamera, stopRecording]);

  const discard = () => {
    if (clip) URL.revokeObjectURL(clip.url);
    setClip(null);
    shots.current = [];
    setFrames(0);
    notice(L.discarded);
  };

  const extension = clip?.type.includes("mp4") ? "mp4" : "webm";
  const estimateSeconds = plannedSec > 0 ? plannedSec : Math.max(1, Math.round(frames / PLAYBACK_FPS));

  return (
    <section className="nx-panel flex flex-col gap-3 p-4" aria-labelledby="khulwa-camera">
      <div className="flex items-center justify-between gap-2">
        <h2 id="khulwa-camera" className="nx-h3">
          {L.title}
        </h2>
        <span className={cn("nx-chip", stream ? "border-accent/40 text-accent" : "")}>
          <span className={cn("size-1.5 rounded-full", stream ? "bg-accent" : "bg-soft/60")} aria-hidden="true" />
          {stream ? L.on : L.off}
        </span>
      </div>

      {!stream ? (
        <>
          <button
            type="button"
            onClick={() => setShowConsent((open) => !open)}
            aria-expanded={showConsent}
            className="nx-ghost inline-flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium"
          >
            <span>{L.consentTitle}</span>
            <span aria-hidden="true">{showConsent ? "−" : "+"}</span>
          </button>
          {showConsent ? (
            <ul className="flex list-disc flex-col gap-1 ps-4 text-[12px] leading-relaxed text-muted">
              {L.consent.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
          <button
            type="button"
            onClick={() => void enable()}
            aria-disabled={!active}
            className={cn(
              "nx-primary inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[12.5px] font-semibold",
              !active && "opacity-60",
            )}
          >
            <Camera className="size-4" />
            {L.enable}
          </button>
          {!active ? <p className="nx-xs text-soft">{L.needSessionCam}</p> : null}
          {failure ? <p className="nx-xs leading-relaxed text-danger">{failure}</p> : null}
        </>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-xl border border-line bg-black/40">
            <video ref={videoRef} muted playsInline className="h-auto w-full scale-x-[-1]" />
            <span className="absolute start-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
              <span className="size-1.5 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
              {L.on}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                if (recording) void stopRecording();
              }}
              className="nx-ghost inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium"
            >
              <CameraOff className="size-3.5" />
              {L.stop}
            </button>
            {recording ? (
              <button
                type="button"
                onClick={() => void stopRecording()}
                className="nx-ghost inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium"
              >
                <Square className="size-3.5" />
                {L.stopRec}
              </button>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                className="nx-ghost inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium"
              >
                <Video className="size-3.5" />
                {L.start}
              </button>
            )}
            {recording ? (
              <span className="nx-chip nx-num tabular-nums">
                <span className="size-1.5 animate-pulse rounded-full bg-danger" aria-hidden="true" />
                {L.recording} · {L.frames(frames)}
              </span>
            ) : null}
            {saving ? (
              <span className="nx-chip">
                <Loader2 className="size-3 animate-spin" />
                {L.saving}
              </span>
            ) : null}
          </div>

          <div>
            <p className="nx-label text-soft">{L.studyTitle}</p>
            <p className="nx-xs mt-0.5 leading-relaxed text-soft">{L.studySub}</p>
            {recording && frames > 0 ? <p className="nx-xs mt-1 text-accent">{L.estimate(estimateSeconds)}</p> : null}
            {saving ? <p className="nx-xs mt-1 text-soft">{L.slow}</p> : null}
          </div>

          {clip ? (
            <div className="flex flex-col gap-2 border-t border-line pt-2">
              <p className="nx-label text-soft">{L.preview}</p>
              <video src={clip.url} controls playsInline className="w-full rounded-lg border border-line" />
              <div className="flex flex-wrap items-center gap-1.5">
                <a
                  href={clip.url}
                  download={`khalwa-${new Date().toISOString().slice(0, 10)}.${extension}`}
                  className="nx-primary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold"
                >
                  <Download className="size-3.5" />
                  {L.download}
                </a>
                <button
                  type="button"
                  onClick={discard}
                  className="nx-ghost inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium"
                >
                  <Trash2 className="size-3.5" />
                  {L.discard}
                </button>
                <span dir="ltr" className="nx-xs text-soft">
                  {Math.round(clip.bytes / 1024)} KB · {extension.toUpperCase()}
                </span>
              </div>
            </div>
          ) : null}

          {failure ? <p className="nx-xs leading-relaxed text-danger">{failure}</p> : null}
        </>
      )}
    </section>
  );
}
