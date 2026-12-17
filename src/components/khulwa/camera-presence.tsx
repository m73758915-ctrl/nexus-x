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
/** every frame owns this much of the finished soundtrack */
const SLOT_SEC = 1 / PLAYBACK_FPS;
/** the overlap that keeps one grain from clicking into the next */
const FADE_SEC = 0.02;
/** the soundtrack is kept at this rate: room sound, not a concert */
const AUDIO_RATE = 16000;
/** how much live sound is kept around to take a grain from */
const RING_SEC = 0.5;

/**
 * The sound, honestly.
 *
 * The picture is 21x faster than the session, so the sound cannot simply come
 * along: the same samples played 21x faster is a chipmunk tape, and the same
 * samples played at the right speed are a track far longer than the video.
 *
 * What is built instead: every frame carries the real room sound from the
 * moment that frame was taken, at its own pitch, for a tenth of a second. One
 * hundred milliseconds of room every couple of seconds, crossfaded into the
 * next, so the result is the room fast-forwarded, not the room sped up.
 */
type Mic = {
  ctx: AudioContext;
  proc: ScriptProcessorNode;
  src: MediaStreamAudioSourceNode;
  sink: GainNode;
  ring: Float32Array;
  at: number;
};

const copy = {
  ar: {
    title: "الحضور بالكاميرا",
    off: "الكاميرا مسكّرة",
    on: "الكاميرا شغالة",
    enable: "شغّل الكاميرا والميكروفون",
    stop: "أوقفها",
    consentTitle: "قبل ما يفتح المتصفح نافذة الإذن، اقرأ هاد",
    consent: [
      "المتصفح رح يسألك إذنين: الكاميرا، والميكروفون.",
      "إذا سمحت للاثنين: الجلسة بتتصوّر، وبيطلع فيديو مسرّع بصوت الغرفة معه.",
      "إذا رفضت الميكروفون بس: الفيديو بيطلع بدون صوت، وكل شي تاني بيمشي زي ما هو.",
      "إذا رفضت الكاميرا: ما في فيديو، بس الجلسة والمؤقت والنقاط بيكملوا عادي.",
      "الصورة والصوت بيضلوا على جهازك أنت: ما في رفع للسيرفر ولا لأي مكان تاني، وما في تعرّف على الوجه ولا تحليل للصوت.",
      "بتوقفها بضغطة وحدة في أي وقت، والجلسة بتكمل عادي بدونها.",
    ],
    studyTitle: "ادرس معي",
    studySub: "بيسجّل جلستك ويطلعلك فيديو مسرّع بصوت الغرفة، بتشوف فيه نفسك بتشتغل. بينزل على جهازك، وما بينرفع على السيرفر.",
    start: "سجّل الجلسة",
    stopRec: "وقّف وسرّع",
    recording: "عم بسجّل",
    soundOn: "مع الصوت",
    soundOff: "بدون صوت",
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
    enable: "Turn on the camera and microphone",
    stop: "Turn it off",
    consentTitle: "Before the browser asks, this is what it asks",
    consent: [
      "The browser asks for two things: the camera, and the microphone.",
      "Allow both: the session is recorded, and you get a sped-up video with the sound of the room.",
      "Refuse the microphone only: the video comes out silent and everything else works the same.",
      "Refuse the camera: there is no video, and the session, the timer and the points carry on.",
      "The picture and the sound stay on your device: nothing is uploaded anywhere, and there is no face recognition or audio analysis.",
      "One tap stops it at any time, and the session carries on without it.",
    ],
    studyTitle: "Study with me",
    studySub: "Records your session and gives you a sped-up video with the sound of the room. It saves to your device, never to the server.",
    start: "Record the session",
    stopRec: "Stop and speed up",
    recording: "Recording",
    soundOn: "with sound",
    soundOff: "silent",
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

function pickMimeType(withSound: boolean): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = withSound
    ? ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
    : ["video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      /* keep trying */
    }
  }
  return null;
}

/** Downsample one grain of live sound to the rate the soundtrack is kept at. */
function grainFrom(ring: Float32Array, at: number, rate: number): Float32Array {
  const want = Math.round((SLOT_SEC + FADE_SEC) * AUDIO_RATE);
  const out = new Float32Array(want);
  const span = Math.round((SLOT_SEC + FADE_SEC) * rate);
  const step = rate / AUDIO_RATE;
  const start = ((at - span) % ring.length + ring.length) % ring.length;
  for (let i = 0; i < want; i += 1) {
    const pos = start + i * step;
    const base = Math.floor(pos) % ring.length;
    const next = (base + 1) % ring.length;
    const frac = pos - Math.floor(pos);
    out[i] = ring[base] * (1 - frac) + ring[next] * frac;
  }
  return out;
}

/** Glue the grains back together: one slot per frame, crossfaded, at real pitch. */
function buildSoundtrack(grains: Float32Array[]): Float32Array | null {
  if (grains.length === 0) return null;
  const slot = Math.round(SLOT_SEC * AUDIO_RATE);
  const fade = Math.round(FADE_SEC * AUDIO_RATE);
  const total = slot * grains.length;
  const out = new Float32Array(total);
  grains.forEach((grain, index) => {
    const at = index * slot - fade;
    for (let i = 0; i < grain.length; i += 1) {
      const target = at + i;
      if (target < 0 || target >= total) continue;
      const head = i < fade ? i / fade : 1;
      const tail = i > grain.length - fade ? (grain.length - i) / fade : 1;
      out[target] += grain[i] * Math.min(head, tail);
    }
  });
  // Room sound is quiet; lift it to something audible without turning hiss into a roar.
  let peak = 0;
  for (let i = 0; i < total; i += 1) peak = Math.max(peak, Math.abs(out[i]));
  if (peak < 0.004) return null;
  const gain = Math.min(8, 0.7 / peak);
  for (let i = 0; i < total; i += 1) out[i] *= gain;
  return out;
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
  const [hasSound, setHasSound] = useState(false);
  /** how long the finished video will be, decided when recording starts */
  const [plannedSec, setPlannedSec] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const shots = useRef<string[]>([]);
  const grains = useRef<Float32Array[]>([]);
  const mic = useRef<Mic | null>(null);
  const grabber = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef<number>(0);

  const stopMic = useCallback(() => {
    const current = mic.current;
    mic.current = null;
    if (!current) return;
    current.proc.onaudioprocess = null;
    try {
      current.src.disconnect();
      current.proc.disconnect();
      current.sink.disconnect();
    } catch {
      /* already gone */
    }
    void current.ctx.close().catch(() => undefined);
    setHasSound(false);
  }, [setHasSound]);

  const stopCamera = useCallback(() => {
    if (grabber.current) {
      clearInterval(grabber.current);
      grabber.current = null;
    }
    setRecording(false);
    stopMic();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  }, [stopMic]);

  useEffect(() => {
    return () => {
      if (grabber.current) clearInterval(grabber.current);
      if (mic.current) {
        const dead = mic.current;
        mic.current = null;
        dead.proc.onaudioprocess = null;
        void dead.ctx.close().catch(() => undefined);
      }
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
    // One ask for both, from his tap: the browser shows its own prompt for the
    // camera and the microphone right after this explanation. If the microphone
    // is what he refuses, the camera still comes up and the video is silent.
    let media: MediaStream | null = null;
    let refused: unknown = null;
    try {
      media = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (error) {
      refused = error;
      try {
        media = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      } catch (second) {
        refused = second;
      }
    }
    if (!media) {
      const name = refused instanceof Error ? refused.name : "UnknownError";
      console.warn("[khulwa] camera refused:", name);
      if (name === "NotAllowedError" || name === "PermissionDeniedError") setFailure(L.errNotAllowed);
      else if (name === "NotFoundError" || name === "DevicesNotFoundError") setFailure(L.errNotFound);
      else if (name === "NotReadableError" || name === "TrackStartError") setFailure(L.errNotReadable);
      else if (name === "SecurityError") setFailure(L.errSecurity);
      else setFailure(L.errUnknown(name));
      return;
    }
    streamRef.current = media;
    setStream(media);
    const audio = media.getAudioTracks()[0];
    if (!audio) return;
    try {
      const ctx = new AudioContext();
      await ctx.resume().catch(() => undefined);
      const src = ctx.createMediaStreamSource(new MediaStream([audio]));
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      const ring = new Float32Array(Math.ceil(ctx.sampleRate * RING_SEC));
      const sink = ctx.createGain();
      sink.gain.value = 0;
      const state: Mic = { ctx, proc, src, sink, ring, at: 0 };
      proc.onaudioprocess = (event) => {
        const input = event.inputBuffer.getChannelData(0);
        for (let i = 0; i < input.length; i += 1) {
          state.ring[state.at] = input[i];
          state.at = (state.at + 1) % state.ring.length;
        }
      };
      src.connect(proc);
      proc.connect(sink);
      sink.connect(ctx.destination);
      mic.current = state;
      setHasSound(true);
    } catch {
      // No sound is a smaller loss than no video: keep the camera, keep going.
      stopMic();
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
    // The same moment of room sound, kept at its own pitch for this frame.
    const live = mic.current;
    if (live) grains.current.push(grainFrom(live.ring, live.at, live.ctx.sampleRate));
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
    if (!pickMimeType(mic.current !== null)) {
      setFailure(L.unsupported);
      return;
    }
    setFailure(null);
    if (clip) {
      URL.revokeObjectURL(clip.url);
      setClip(null);
    }
    shots.current = [];
    grains.current = [];
    setFrames(0);
    startedAt.current = Date.now();
    setRecording(true);
    grabFrame();
    // The gap follows the session length: a 25-minute sitting becomes about a
    // minute and a half, and a 90-minute one does not become a huge file.
    const gap = Math.max(2000, Math.round(sessionMs / 700));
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
    const sound = buildSoundtrack(grains.current.slice());
    const mimeType = pickMimeType(sound !== null);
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
      // The soundtrack plays out at the same speed the frames are drawn, so the
      // sound and the picture line up without either of them being re-pitched.
      let audioSource: AudioBufferSourceNode | null = null;
      const audioCtx = sound ? mic.current?.ctx ?? new AudioContext() : null;
      if (sound && audioCtx) {
        await audioCtx.resume().catch(() => undefined);
        const buffer = audioCtx.createBuffer(1, sound.length, AUDIO_RATE);
        buffer.copyToChannel(new Float32Array(sound), 0);
        const destination = audioCtx.createMediaStreamDestination();
        audioSource = audioCtx.createBufferSource();
        audioSource.buffer = buffer;
        audioSource.connect(destination);
        destination.stream.getAudioTracks().forEach((track) => out.addTrack(track));
      }
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(out, {
        mimeType,
        videoBitsPerSecond: 1_600_000,
        ...(sound ? { audioBitsPerSecond: 64_000 } : {}),
      });
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      const finished = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });
      recorder.start();
      audioSource?.start();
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
      // Let the last grain finish so the sound is not cut off at the end.
      if (audioSource) await new Promise((resolve) => setTimeout(resolve, Math.round(FADE_SEC * 1000) + 120));
      audioSource?.stop();
      recorder.stop();
      const blob = await finished;
      out.getTracks().forEach((track) => track.stop());
      const url = URL.createObjectURL(blob);
      setClip({ url, type: blob.type || mimeType, bytes: blob.size });
      shots.current = [];
      grains.current = [];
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
    grains.current = [];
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
          <div className="rounded-xl border border-line bg-main/[0.02] p-3">
            <p className="nx-label text-soft">{L.consentTitle}</p>
            <ul className="mt-1.5 flex list-disc flex-col gap-1.5 ps-4 text-[12px] leading-relaxed text-muted">
              {L.consent.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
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
                {hasSound ? ` · ${L.soundOn}` : ` · ${L.soundOff}`}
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


          {failure ? <p className="nx-xs leading-relaxed text-danger">{failure}</p> : null}
        </>
      )}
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
    </section>
  );
}
