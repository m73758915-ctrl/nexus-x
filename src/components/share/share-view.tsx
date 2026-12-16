"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Layers, Lock, Trophy } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { CopyButton } from "@/components/ui/copy-button";
import { decodeShare, shareText, type SharePayload } from "@/lib/share/link";

type State = { status: "loading" } | { status: "broken" } | { status: "ok"; payload: SharePayload };

/** Arabic or Hebrew text in the first characters: lay that block out right to left. */
const isRtl = (value: string) => /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/u.test(value.slice(0, 60));

export function ShareView() {
  const { t, lang, formatNumber } = useI18n();
  const L = t.share;
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(() => {
    const fragment = window.location.hash.replace(/^#/u, "");
    const encoded = new URLSearchParams(fragment).get("d");
    if (!encoded) {
      setState({ status: "broken" });
      return;
    }
    decodeShare(encoded)
      .then((payload) => {
        setState(payload ? { status: "ok", payload } : { status: "broken" });
      })
      .catch(() => {
        setState({ status: "broken" });
      });
  }, []);

  useEffect(() => {
    load();
    // A second shared link pasted into the same tab only changes the fragment.
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, [load]);

  if (state.status === "loading") {
    return <p className="py-16 text-center text-[12px] text-soft">…</p>;
  }

  if (state.status === "broken") {
    return (
      <div className="rounded-2xl border border-line bg-panel p-6 text-center backdrop-blur-xl">
        <p className="text-[13px] font-semibold text-main">{L.broken}</p>
        <Link prefetch={false}
          href="/"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl nx-primary px-3.5 py-2 text-xs font-semibold"
        >
          <ArrowLeft className="size-3.5 rtl:rotate-180" />
          {L.open}
        </Link>
      </div>
    );
  }

  const payload = state.payload;
  const isDeck = payload.kind === "deck";
  const isExam = payload.kind === "exam";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
        <div className="flex items-start gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-accent/10 text-accent">
            {isDeck ? <Layers className="size-4" /> : isExam ? <Trophy className="size-4" /> : <FileText className="size-4" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="break-words text-[14px] font-semibold leading-snug text-main" dir="auto">
              {payload.title || (isDeck ? L.sharedDeck : isExam ? L.sharedExam : L.sharedNote)}
            </p>
            <p className="mt-0.5 text-[12px] text-soft">
              {L.from}
              {isDeck ? ` · ${L.cardCount(formatNumber(payload.cards.length))}` : isExam ? ` · ${L.examScore}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-2 py-1 text-[12px] text-soft">
            <Lock className="size-3" />
            {L.readOnly}
          </span>
          <CopyButton value={shareText(payload)} label={L.copyText} className="shrink-0 px-2.5 py-1 text-[12px]" />
        </div>
      </div>

      {payload.kind === "exam" ? (
        <article className="overflow-hidden rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-soft">{L.examScore}</p>
              <p className="break-words text-[15px] font-semibold leading-snug text-main" dir="auto">
                {payload.title || L.sharedExam}
              </p>
            </div>
            <p dir="ltr" className="tabular text-3xl font-bold leading-none text-main">
              {formatNumber(payload.correct)} / {formatNumber(payload.total)}
            </p>
          </div>

          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-main/[0.08]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent-3 to-accent-2"
              style={{ width: `${Math.max(2, payload.percent)}%` }}
            />
          </div>
          <p dir="ltr" className="tabular mt-1.5 text-[12px] text-muted">
            {formatNumber(payload.percent)}%
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <span dir="ltr" className="tabular rounded-full border border-ok/40 bg-ok/[0.08] px-2 py-0.5 text-[12px] text-main">
              +{formatNumber(payload.points)} XP
            </span>
            <span className="rounded-full border border-accent/40 bg-accent/[0.08] px-2 py-0.5 text-[12px] text-main">
              {L.examLevel(formatNumber(payload.level))}
              {payload.rank ? ` · ${payload.rank}` : ""}
            </span>
            {payload.streak > 1 ? (
              <span className="tabular rounded-full border border-line bg-main/[0.03] px-2 py-0.5 text-[12px] text-main">
                {L.examStreak(formatNumber(payload.streak))}
              </span>
            ) : null}
          </div>
        </article>
      ) : payload.kind === "note" ? (
        <article
          className="rounded-2xl border border-line bg-panel p-4 text-start backdrop-blur-xl"
          dir={isRtl(`${payload.title} ${payload.body}`) ? "rtl" : "ltr"}
        >
          {payload.title ? (
            <h1 className="text-[15px] font-semibold text-main" dir="auto">
              {payload.title}
            </h1>
          ) : null}
          <p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-muted" dir="auto">
            {payload.body}
          </p>
        </article>
      ) : (
        <ol className="flex flex-col gap-2">
          {payload.cards.map((card, index) => (
            <li
              key={`${index}-${card.f.length}`}
              className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl"
            >
              <div className="flex items-start gap-2">
                <span className="tabular mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border border-line text-[12px] text-soft">
                  {formatNumber(index + 1)}
                </span>
                <div
                  className="min-w-0 flex-1 text-start"
                  dir={isRtl(`${card.f} ${card.b}`) ? "rtl" : "ltr"}
                >
                  <p className="text-[12px] uppercase tracking-wide text-soft">{L.question}</p>
                  <p className="mt-0.5 break-words text-[13px] font-medium text-main" dir="auto">
                    {card.f}
                  </p>
                  <p className="mt-2 text-[12px] uppercase tracking-wide text-soft">{L.answer}</p>
                  <p className="mt-0.5 break-words text-[12.5px] leading-relaxed text-muted" dir="auto">
                    {card.b}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <p className="rounded-xl border border-line bg-main/[0.02] px-3 py-2 text-[12px] leading-relaxed text-soft">
        {lang === "ar"
          ? "هذه الصفحة تعرض ما في الرابط فقط، ولا تحفظ شيئاً."
          : "This page shows only what is inside the link. It saves nothing."}
      </p>
    </div>
  );
}
