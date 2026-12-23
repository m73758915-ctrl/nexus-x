"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { useAccount } from "@/lib/account/auth-provider";
import { applyImport, downloadExport, parseExport, summarise, type ExportSummary } from "@/lib/account/export";
import { readLocal, SYNC_EVENT, type Snapshot } from "@/lib/account/sync";

type Pending = { summary: ExportSummary; data: Snapshot } | null;

/**
 * The data card: a file out, a file in.
 *
 * It works whether or not someone has an account, because the data is theirs
 * either way. Importing replaces what this browser holds rather than merging
 * two histories into one — a merge would silently invent a life nobody lived.
 */
export function DataPanel() {
  const { t, formatNumber } = useI18n();
  const D = t.account;
  const { user } = useAccount();
  const [summary, setSummary] = useState<ExportSummary | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const input = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const read = () => setSummary(summarise(readLocal()));
    read();
    window.addEventListener(SYNC_EVENT, read);
    return () => window.removeEventListener(SYNC_EVENT, read);
  }, []);

  const pick = async (file: File | undefined) => {
    setError(null);
    setDone(false);
    setPending(null);
    if (!file) return;
    const text = await file.text();
    const result = parseExport(text);
    if (!result.ok) {
      setError(
        result.reason === "notJson"
          ? D.dataErrNotJson
          : result.reason === "notOurs"
            ? D.dataErrNotOurs
            : result.reason === "version"
              ? D.dataErrVersion
              : D.dataErrEmpty,
      );
      return;
    }
    setPending({ summary: result.summary, data: result.data });
  };

  const confirm = () => {
    if (!pending) return;
    setSummary(applyImport(pending.data));
    setPending(null);
    setDone(true);
    if (input.current) input.current.value = "";
  };

  return (
    <div className="nx-glass mt-4 rounded-3xl p-6 sm:p-8">
      <h2 className="nx-h2">{D.dataTitle}</h2>
      <p className="nx-sm mt-2 leading-relaxed text-muted">{D.dataBody}</p>

      {summary ? (
        <p className="nx-xs mt-3 rounded-xl border border-line bg-main/[0.03] p-3 leading-relaxed text-soft">
          {D.dataNow(
            formatNumber(summary.tasks),
            formatNumber(summary.cards),
            formatNumber(summary.exams),
            formatNumber(summary.xp),
          )}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setDone(false);
            downloadExport(user?.email);
          }}
          className="nx-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold"
        >
          <Download className="size-3.5" strokeWidth={2} />
          {D.dataExport}
        </button>
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="nx-ghost inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px]"
        >
          <Upload className="size-3.5" strokeWidth={2} />
          {D.dataImport}
        </button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => void pick(event.target.files?.[0])}
        />
      </div>

      {error ? (
        <p className="nx-xs mt-3 rounded-lg border border-danger/40 px-3 py-2 leading-relaxed text-danger">{error}</p>
      ) : null}

      {pending ? (
        <div className="mt-4 rounded-xl border border-line p-3">
          <p className="nx-xs leading-relaxed text-main">
            {D.dataConfirm(
              formatNumber(pending.summary.tasks),
              formatNumber(pending.summary.cards),
              formatNumber(pending.summary.exams),
              formatNumber(pending.summary.xp),
            )}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={confirm} className="nx-primary rounded-lg px-3.5 py-2 text-[12px] font-semibold">
              {D.dataConfirmYes}
            </button>
            <button
              type="button"
              onClick={() => {
                setPending(null);
                if (input.current) input.current.value = "";
              }}
              className="nx-ghost rounded-lg px-3.5 py-2 text-[12px]"
            >
              {D.dataCancel}
            </button>
          </div>
        </div>
      ) : null}

      {done ? (
        <p className="nx-xs mt-3 rounded-lg border border-line px-3 py-2 leading-relaxed text-soft">{D.dataDone}</p>
      ) : null}
    </div>
  );
}
