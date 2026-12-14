"use client";

import { useEffect, useMemo, useState } from "react";
import { FileText, Plus, Share2, Trash2 } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { notice, noticeStorageFailed } from "@/lib/ui/notice";
import { newId, type LifeNote, type LifeState } from "@/lib/life/store";
import { ShareDialog } from "@/components/share/share-dialog";
import type { SharePayload } from "@/lib/share/link";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    newNote: "ملاحظة جديدة",
    titlePlaceholder: "العنوان",
    bodyPlaceholder: "اكتب هنا… يُحفظ تلقائياً في متصفحك",
    empty: "لا ملاحظات بعد.",
    search: "بحث في الملاحظات",
    delete: "حذف",
    saved: "محفوظة",
    updated: "آخر تعديل",
    noticeCreated: "أُنشئت ملاحظة جديدة.",
    noticeRemoved: "حُذفت الملاحظة.",
  },
  en: {
    newNote: "New note",
    titlePlaceholder: "Title",
    bodyPlaceholder: "Write here… saved automatically in your browser",
    empty: "No notes yet.",
    search: "Search notes",
    delete: "Delete",
    saved: "Saved",
    updated: "Updated",
    noticeCreated: "New note created.",
    noticeRemoved: "Note deleted.",
  },
};

export function NotesPanel({
  state,
  update,
  initialId = null,
}: {
  state: LifeState;
  update: (updater: (current: LifeState) => LifeState) => void;
  /** note to open when the page was reached from a search result */
  initialId?: string | null;
}) {
  const { lang, t } = useI18n();
  const L = text[lang];
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (initialId) setSelectedId(initialId);
  }, [initialId]);

  const notes = useMemo(() => {
    const sorted = [...state.notes].sort((a, b) => b.updatedAt - a.updatedAt);
    const needle = query.trim().toLowerCase();
    if (!needle) return sorted;
    return sorted.filter(
      (note) =>
        note.title.toLowerCase().includes(needle) || note.body.toLowerCase().includes(needle),
    );
  }, [state.notes, query]);

  const selected = state.notes.find((note) => note.id === selectedId) ?? notes[0] ?? null;

  const create = () => {
    const note: LifeNote = { id: newId(), title: "", body: "", updatedAt: Date.now() };
    update((current) => ({ ...current, notes: [note, ...current.notes] }));
    setSelectedId(note.id);
    notice(L.noticeCreated);
  };

  const patch = (id: string, changes: Partial<LifeNote>) =>
    update((current) => ({
      ...current,
      notes: current.notes.map((note) =>
        note.id === id ? { ...note, ...changes, updatedAt: Date.now() } : note,
      ),
    }));

  const remove = (id: string) => {
    update((current) => ({ ...current, notes: current.notes.filter((note) => note.id !== id) }));
    setSelectedId(null);
    notice(L.noticeRemoved);
  };

  return (
    <div className="grid gap-3 sm:grid-cols-[210px_1fr]">
      <div className="flex min-w-0 flex-col gap-2">
        <button
          type="button"
          onClick={create}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-main/[0.03] px-3 py-2 text-[12px] font-medium text-main transition hover:border-line-strong"
        >
          <Plus className="size-3.5 text-accent" />
          {L.newNote}
        </button>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={L.search}
          dir="auto"
          className="nx-input py-1.5 text-[11.5px]"
          aria-label={L.search}
        />
        <ul className="flex max-h-[300px] flex-col gap-1 overflow-y-auto">
          {notes.length === 0 ? (
            <li className="rounded-lg border border-dashed border-line px-2 py-4 text-center text-[11px] text-soft">
              {L.empty}
            </li>
          ) : (
            notes.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(note.id)}
                  className={cn(
                    "w-full rounded-lg border px-2.5 py-2 text-start transition",
                    selected?.id === note.id
                      ? "border-accent/40 bg-accent/12"
                      : "border-line bg-main/[0.02] hover:border-line-strong",
                  )}
                >
                  <span className="flex items-center gap-1.5">
                    <FileText className="size-3 shrink-0 text-soft" />
                    <span className="truncate text-[11.5px] font-medium text-main" dir="auto">
                      {note.title.trim() || "—"}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-[10px] text-soft" dir="auto">
                    {note.body.slice(0, 40) || L.bodyPlaceholder.slice(0, 20)}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="min-w-0 rounded-xl border border-line bg-main/[0.02] p-3">
        {selected ? (
          <>
            <div className="flex items-center gap-2">
              <input
                value={selected.title}
                onChange={(event) => patch(selected.id, { title: event.target.value })}
                placeholder={L.titlePlaceholder}
                dir="auto"
                className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold text-main outline-none placeholder:text-soft"
              />
              <span className="shrink-0 rounded-md border border-ok/25 bg-ok/10 px-1.5 py-0.5 text-[9.5px] text-ok">
                {L.saved}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSharePayload({
                    v: 1,
                    kind: "note",
                    title: selected.title,
                    body: selected.body,
                  })
                }
                aria-label={t.share.shareNote}
                title={t.share.shareNote}
                className="shrink-0 rounded-md p-1 text-soft transition hover:text-accent"
              >
                <Share2 className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => remove(selected.id)}
                aria-label={L.delete}
                className="shrink-0 rounded-md p-1 text-soft transition hover:text-danger"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
            <textarea
              value={selected.body}
              onChange={(event) => patch(selected.id, { body: event.target.value })}
              placeholder={L.bodyPlaceholder}
              dir="auto"
              className="mt-2 min-h-[230px] w-full resize-y bg-transparent text-[12.5px] leading-relaxed text-main outline-none placeholder:text-soft"
            />
            <p className="border-t border-line pt-1.5 text-[10px] text-soft">
              {L.updated}:{" "}
              {new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en-US", {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(new Date(selected.updatedAt))}
            </p>
          </>
        ) : (
          <p className="grid min-h-[260px] place-items-center text-center text-[12px] text-soft">{L.empty}</p>
        )}
      </div>
      <ShareDialog payload={sharePayload} onClose={() => setSharePayload(null)} />
    </div>
  );
}
