"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Download, Loader2, Video } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { notice } from "@/lib/ui/notice";
import { cn } from "@/lib/utils/cn";

/**
 * The camera, only when the person turns it on.
 *
 * He asked for it as a presence deterrent, not as surveillance: it exists so
 * that sitting down in front of the room feels like sitting down in front of a
 * class. So the panel says everything that happens before the browser even asks
 * for permission — what opens, when, where the pictures go (nowhere), and how to
 * stop it — because a hidden camera is the only version of this that is worth
 * being afraid of.
 *
 * Nothing leaves the device. The preview is a local video element, the optional
 * «ادرس معي» time-lapse is frames kept in memory, encoded in this browser, and
 * handed back as a download. No upload path exists in this file at all.
 */

const CAPTURE_EVERY_MS = 3000;
const FRAME_W = 320;
const FRAME_H = 240;
const PLAYBACK_FPS = 8;

const copy = {
  ar: {
    title: "الحضور بالكاميرا",
    off: "الكاميرا مسكّرة",
    on: "الكاميرا شغالة",
    enable: "شغّل الكاميرا",
    stop: "أوقفها",
    consentTitle: "شو بصير بالضبط قبل ما توافق",
    consent: [
      "الكاميرا بتفتح بس لما تضغط «شغّل الكاميرا»، وبتنطلب من المتصفح أول مرة.",
      "بتشتغل طول الجلسة بس، وبتنطفي لحالها لما الجلسة تخلص أو توقفها.",
      "الصورة بتنعرض على شاشتك أنت بس: ما في رفع للسيرفر ولا لأي مكان تاني، وما في تعرّف على الوجه ولا تحليل.",
      "الصوت ما بينسجّل أبداً، الكاميرا بس.",
      "بتوقفها بضغطة وحدة في أي وقت، والجلسة بتكمل عادي بدونها.",
    ],
    timelapseTitle: "ادرس معي",
    timelapseSub: "تسجيل سريع للجلسة يخلّيك تشوف نفسك بتدرس، بينزل على جهازك.",
    timelapseOn: "سجّل الجلسة",
    timelapseOff: "إيقاف التسجيل",
    recording: "عم بسجّل",
    saving: "عم بجهّز الفيديو…",
    download: "نزّل الفيديو",
    saved: "الفيديو جاهز على جهازك.",
    empty: "ما انسجّل شي بعد.",
    denied: "المتصفح رفض فتح الكاميرا. بتقدر تسمح لها من إعدادات الموقع وتجرّب مرة ثانية.",
    unsupported: "هذا المتصفح ما بيدعم التسجيل. الكاميرا بتشتغل، بس الفيديو ما بينحفظ.",
    needSession: "الكاميرا بتفتح مع بداية الجلسة. ابدأ جلسة وبعدها اضغط.",
    errNotAllowed: "ما أعطيت إذن الكاميرا للموقع. من أيقونة القفل جنب العنوان في المتصفح: الأذونات ← الكاميرا ← السماح، وبعدها جرّب مرة ثانية.",
    errNotFound: "المتصفح ما لاقى كاميرا على هذا الجهاز. إذا الكاميرا شغالة في تطبيق تاني، سكّره وجرّب.",
    errNotReadable: "الكاميرا مشغولة بتطبيق تاني. سكّر التطبيق التاني وجرّب مرة ثانية.",
    errSecurity: "المتصفح منع الكاميرا لأسباب أمان: الصفحة لازم تكون HTTPS، وإذا كنت بتفتح الموقع داخل متصفح تطبيق (فيسبوك أو انستغرام) افتحه في كروم أو سفاري.",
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
    timelapseTitle: "Study with me",
    timelapseSub: "A fast time-lapse of the session, so you can watch yourself work. It saves to your device.",
    timelapseOn: "Record the session",
    timelapseOff: "Stop recording",
    recording: "Recording",
    saving: "Building the video…",
    download: "Download the video",
    saved: "The video is ready on your device.",
    empty: "Nothing recorded yet.",
    denied: "The browser refused the camera. Allow it in the site settings and try again.",
    unsupported: "This browser cannot record video. The camera works, but the clip cannot be saved.",
    needSession: "The camera opens with the session. Start a session, then press.",
    errNotAllowed: "The site has no camera permission. In the browser's lock icon next to the address: Permissions, Camera, Allow, then try again.",
    errNotFound: "The browser found no camera on this device. If another app is using it, close that app and try again.",
    errNotReadable: "The camera is busy in another app. Close that app and try again.",
    errSecurity: "The browser blocked the camera for security: the page must be HTTPS, and an in-app browser (Facebook, Instagram) has to be opened in Chrome or Safari.",
    errNoApi: "This browser does not give web pages a camera. Try Chrome or Safari, or update the browser.",
    errUnknown: (name: string) => `Could not open the camera (${name}). Try again, and send me that name if it repeats.`,
  },
} as const;

export function CameraPresence({ active }: { active: boolean }) {
  const { lang } = useI18n();
  const L = copy[lang];

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [frames, setFrames] = useState(0);
  const [showConsent, setShowConsent] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const shots = useRef<string[]>([]);
  const grabber = useRef<ReturnType<typeof setInterval> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

  // The camera never outlives the session: leaving the room turns it off.
  useEffect(() => {
    return () => {
      if (grabber.current) clearInterval(grabber.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!active && streamRef.current) stopCamera();
  }, [active, stopCamera]);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [stream]);

  /**
   * Every way this can fail gets its own sentence, and the raw error name is
   * kept for the person to send back. A single "it did not work" would leave him
   * guessing, which is exactly what happened the first time.
   */
  const enable = async () => {
    setFailure(null);
    if (!active) {
      // The button stays pressable so the tap is never swallowed in silence.
      setFailure(L.needSession);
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
    const canvas = canvasRef.current ?? document.createElement("canvas");
    canvasRef.current = canvas;
    canvas.width = FRAME_W;
    canvas.height = FRAME_H;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0, FRAME_W, FRAME_H);
    shots.current.push(canvas.toDataURL("image/jpeg", 0.6));
    setFrames(shots.current.length);
  }, []);

  const startRecording = () => {
    if (shots.current.length === 0) shots.current = [];
    setVideoUrl(null);
    setRecording(true);
    grabFrame();
    grabber.current = setInterval(grabFrame, CAPTURE_EVERY_MS);
  };

  const stopRecording = useCallback(async () => {
    if (grabber.current) {
      clearInterval(grabber.current);
      grabber.current = null;
    }
    setRecording(false);
    const captured: string[] = shots.current.slice();
    if (captured.length === 0) return;
    if (typeof MediaRecorder === "undefined") {
      notice(L.unsupported, "error");
      return;
    }
    setSaving(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = FRAME_W;
      canvas.height = FRAME_H;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no-context");
      const streamOut = canvas.captureStream(PLAYBACK_FPS);
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(streamOut, { mimeType: "video/webm" });
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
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
      // Draw the frames back at playback speed: that is the time-lapse.
      for (const image of images) {
        context.drawImage(image, 0, 0, FRAME_W, FRAME_H);
        await new Promise((resolve) => setTimeout(resolve, 1000 / PLAYBACK_FPS));
      }
      recorder.stop();
      const blob = await done;
      streamOut.getTracks().forEach((track) => track.stop());
      const url = URL.createObjectURL(blob);
      setVideoUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return url;
      });
      notice(L.saved);
    } catch {
      notice(L.unsupported, "error");
    } finally {
      setSaving(false);
    }
  }, [L.unsupported, L.saved]);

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
          {!active ? <p className="nx-xs text-soft">{lang === "ar" ? "بتنفتح مع بداية الجلسة." : "It opens when a session starts."}</p> : null}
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
                {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Video className="size-3.5" />}
                {saving ? L.saving : L.timelapseOff}
              </button>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                className="nx-ghost inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium"
              >
                <Video className="size-3.5" />
                {L.timelapseOn}
              </button>
            )}
            {recording ? (
              <span className="nx-chip nx-num tabular-nums">
                <span className="size-1.5 animate-pulse rounded-full bg-danger" aria-hidden="true" />
                {L.recording} · {frames}
              </span>
            ) : null}
          </div>

          <div>
            <p className="nx-label text-soft">{L.timelapseTitle}</p>
            <p className="nx-xs mt-0.5 leading-relaxed text-soft">{L.timelapseSub}</p>
            {videoUrl ? (
              <a
                href={videoUrl}
                download={`khalwa-${new Date().toISOString().slice(0, 10)}.webm`}
                className="nx-primary mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold"
              >
                <Download className="size-3.5" />
                {L.download}
              </a>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
