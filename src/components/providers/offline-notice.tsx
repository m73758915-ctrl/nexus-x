"use client";

import Link from "next/link";
import { CloudOff, RotateCcw } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";

const text = {
  ar: {
    title: "لا اتصال الآن",
    body: "هذه الصفحة لم تُحفظ على جهازك بعد. ما يلي يعمل بلا إنترنت: كل الأدوات، بطاقات الأكاديمية، الملاحظات والمهام، جدول المذاكرة، وعدّاد الاختبارات.",
    retry: "أعد المحاولة",
    home: "الرئيسية",
    tools: "الأدوات",
  },
  en: {
    title: "No connection right now",
    body: "This page was not stored on your device yet. These keep working offline: every tool, your Academy cards, your notes and tasks, the study timetable and the exam countdown.",
    retry: "Try again",
    home: "Home",
    tools: "Tools",
  },
};

export function OfflineNotice() {
  const { lang } = useI18n();
  const L = text[lang];

  return (
    <div className="rounded-2xl border border-line bg-panel p-6 text-center backdrop-blur-xl">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl border border-line bg-accent/10 text-accent">
        <CloudOff className="size-5" />
      </span>
      <h1 className="mt-3 text-lg font-semibold text-main">{L.title}</h1>
      <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-relaxed text-muted">{L.body}</p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-95"
        >
          <RotateCcw className="size-3.5" />
          {L.retry}
        </button>
        <Link
          href="/"
          className="rounded-xl border border-line px-3.5 py-2 text-xs font-medium text-muted transition hover:text-main"
        >
          {L.home}
        </Link>
        <Link
          href="/tools"
          className="rounded-xl border border-line px-3.5 py-2 text-xs font-medium text-muted transition hover:text-main"
        >
          {L.tools}
        </Link>
      </div>
    </div>
  );
}
