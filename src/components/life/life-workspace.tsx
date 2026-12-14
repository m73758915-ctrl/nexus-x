"use client";

import { useEffect, useState } from "react";
import { CheckSquare, Info, NotebookPen, Timer } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { notice, noticeStorageFailed } from "@/lib/ui/notice";
import { useLifeState } from "@/lib/life/store";
import { TasksPanel } from "@/features/life/tasks-panel";
import { NotesPanel } from "@/features/life/notes-panel";
import { FocusPanel } from "@/features/life/focus-panel";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    tabs: { tasks: "المهام", notes: "الملاحظات", focus: "التركيز" },
    local: "كل ما هنا محفوظ في هذا المتصفح فقط: لا حساب، ولا خادم، ولا مزامنة بين الأجهزة.",
    loading: "جارٍ تحميل بياناتك المحلية…",
  },
  en: {
    tabs: { tasks: "Tasks", notes: "Notes", focus: "Focus" },
    local: "Everything here is stored in this browser only: no account, no server, no sync between devices.",
    loading: "Loading your local data…",
  },
};

type Tab = "tasks" | "notes" | "focus";

export function LifeWorkspace() {
  const { lang } = useI18n();
  const L = text[lang];
  const { state, loaded, update, saveError } = useLifeState();

  useEffect(() => {
    if (saveError) noticeStorageFailed();
  }, [saveError]);
  const [tab, setTab] = useState<Tab>("tasks");
  // A search result links here as /life?find=<id>: open the tab that holds it.
  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    setFocusId(new URLSearchParams(window.location.search).get("find"));
  }, []);

  useEffect(() => {
    if (!loaded || !focusId) return;
    if (state.notes.some((note) => note.id === focusId)) setTab("notes");
    else if (state.tasks.some((task) => task.id === focusId)) setTab("tasks");
  }, [loaded, focusId, state.notes, state.tasks]);

  const openTasks = state.tasks.filter((task) => !task.done).length;
  const icons = { tasks: CheckSquare, notes: NotebookPen, focus: Timer };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-main/[0.03] p-1">
          {(["tasks", "notes", "focus"] as Tab[]).map((value) => {
            const Icon = icons[value];
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={tab === value}
                onClick={() => setTab(value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition",
                  tab === value
                    ? "bg-gradient-to-r from-accent/25 to-accent-2/20 text-main"
                    : "text-muted hover:text-main",
                )}
              >
                <Icon className="size-3.5" />
                {L.tabs[value]}
                {value === "tasks" && openTasks > 0 ? (
                  <span className="tabular rounded-full bg-main/[0.08] px-1.5 text-[10px] text-muted">{openTasks}</span>
                ) : null}
                {value === "notes" && state.notes.length > 0 ? (
                  <span className="tabular rounded-full bg-main/[0.08] px-1.5 text-[10px] text-muted">
                    {state.notes.length}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="ms-auto flex items-center gap-1.5 text-[10.5px] text-soft">
          <Info className="size-3.5 shrink-0" />
          {L.local}
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl sm:p-4">
        {!loaded ? (
          <p className="py-10 text-center text-[12px] text-soft">{L.loading}</p>
        ) : tab === "tasks" ? (
          <TasksPanel state={state} update={update} highlightId={focusId} />
        ) : tab === "notes" ? (
          <NotesPanel state={state} update={update} initialId={focusId} />
        ) : (
          <FocusPanel state={state} update={update} />
        )}
      </div>
    </div>
  );
}
