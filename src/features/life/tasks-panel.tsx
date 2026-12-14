"use client";

import { useMemo, useRef, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { notice, noticeStorageFailed } from "@/lib/ui/notice";
import { newId, type LifeState, type LifeTask } from "@/lib/life/store";
import { awardXp } from "@/lib/xp/store";
import { arCount, counted, enCount } from "@/lib/i18n/plural";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    placeholder: "أضف مهمة… ثم Enter",
    add: "إضافة",
    all: "الكل",
    open: "مفتوحة",
    done: "منجزة",
    empty: "لا مهام بعد. أضف أول واحدة.",
    emptyDone: "لا شيء منجز بعد.",
    clearDone: "حذف المنجز",
    remaining: "متبقية",
    completed: "منجزة",
    noticeAdded: "أُضيفت المهمة.",
    noticeDone: "أُنجزت المهمة.",
    noticeReopened: "أُعيدت المهمة إلى المفتوحة.",
    noticeRemoved: "حُذفت المهمة.",
    noticeCleared: (count: string) => `حُذفت ${count} منجزة.`,
  },
  en: {
    placeholder: "Add a task… then Enter",
    add: "Add",
    all: "All",
    open: "Open",
    done: "Done",
    empty: "No tasks yet. Add the first one.",
    emptyDone: "Nothing completed yet.",
    clearDone: "Clear done",
    remaining: "left",
    completed: "done",
    noticeAdded: "Task added.",
    noticeDone: "Task marked done.",
    noticeReopened: "Task moved back to open.",
    noticeRemoved: "Task deleted.",
    noticeCleared: (count: string) => `Deleted ${count} done.`,
  },
};

type Filter = "all" | "open" | "done";

export function TasksPanel({
  state,
  update,
  highlightId = null,
}: {
  state: LifeState;
  update: (updater: (current: LifeState) => LifeState) => void;
  /** task to mark when the page was reached from a search result */
  highlightId?: string | null;
}) {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [title, setTitle] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const scrolledToHit = useRef(false);

  const tasks = state.tasks;
  const openCount = tasks.filter((task) => !task.done).length;
  const doneCount = tasks.length - openCount;

  const visible = useMemo(() => {
    if (filter === "open") return tasks.filter((task) => !task.done);
    if (filter === "done") return tasks.filter((task) => task.done);
    return tasks;
  }, [tasks, filter]);

  const add = () => {
    const value = title.trim();
    if (!value) return;
    const task: LifeTask = { id: newId(), title: value.slice(0, 200), done: false, createdAt: Date.now() };
    update((current) => ({ ...current, tasks: [task, ...current.tasks] }));
    setTitle("");
    notice(L.noticeAdded);
  };

  const toggle = (id: string) => {
    const target = state.tasks.find((task) => task.id === id);
    update((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === id ? { ...task, done: !task.done, doneAt: task.done ? undefined : Date.now() } : task,
      ),
    }));
    // XP is for finishing something, not for the tap: only closing a task earns it.
    if (target && !target.done) awardXp("task");
    notice(target && !target.done ? L.noticeDone : L.noticeReopened);
  };

  const remove = (id: string) => {
    update((current) => ({ ...current, tasks: current.tasks.filter((task) => task.id !== id) }));
    notice(L.noticeRemoved);
  };

  const clearDone = () => {
    const count = state.tasks.filter((task) => task.done).length;
    update((current) => ({ ...current, tasks: current.tasks.filter((task) => !task.done) }));
    notice(
      L.noticeCleared(
        lang === "ar"
          ? `${formatNumber(count)} ${arCount(count, counted.tasks)}`
          : `${formatNumber(count)} ${enCount(count, "done task", "done tasks")}`,
      ),
    );
  };

  return (
    <div>
      <div className="flex gap-2">
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
          placeholder={L.placeholder}
          maxLength={200}
          dir="auto"
          className="nx-input flex-1"
          aria-label={L.placeholder}
        />
        <button
          type="button"
          onClick={add}
          disabled={!title.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl nx-primary px-3.5 text-[12.5px] font-semibold transition disabled:opacity-40"
        >
          <Plus className="size-4" />
          {L.add}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {(["all", "open", "done"] as Filter[]).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={cn(
              "rounded-lg border px-2.5 py-1 text-[11px] font-medium transition",
              filter === value
                ? "border-accent/40 bg-accent/15 text-main"
                : "border-line text-muted hover:text-main",
            )}
          >
            {value === "all" ? L.all : value === "open" ? L.open : L.done}
          </button>
        ))}
        <span className="ms-auto tabular text-[11px] text-soft">
          {formatNumber(openCount)} {L.remaining} · {formatNumber(doneCount)} {L.completed}
        </span>
        {doneCount > 0 ? (
          <button
            type="button"
            onClick={clearDone}
            className="rounded-lg border border-line px-2 py-1 text-[10.5px] text-soft transition hover:text-main"
          >
            {L.clearDone}
          </button>
        ) : null}
      </div>

      <ul className="mt-3 flex flex-col gap-1.5">
        {visible.length === 0 ? (
          <li className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-[12px] text-soft">
            {filter === "done" ? L.emptyDone : L.empty}
          </li>
        ) : (
          visible.map((task) => (
            <li
              key={task.id}
              ref={
                task.id === highlightId
                  ? (element) => {
                      if (element && !scrolledToHit.current) {
                        scrolledToHit.current = true;
                        element.scrollIntoView({ block: "center" });
                      }
                    }
                  : undefined
              }
              className={cn(
                "group flex items-center gap-2.5 rounded-xl border bg-main/[0.02] px-3 py-2",
                task.id === highlightId ? "border-accent/60 ring-1 ring-accent/40" : "border-line",
              )}
            >
              <button
                type="button"
                onClick={() => toggle(task.id)}
                aria-pressed={task.done}
                aria-label={task.title}
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-md border transition",
                  task.done ? "border-ok/40 bg-ok/20 text-ok" : "border-line-strong text-transparent hover:text-soft",
                )}
              >
                <Check className="size-3" />
              </button>
              <span
                className={cn(
                  "min-w-0 flex-1 break-words text-[12.5px]",
                  task.done ? "text-soft line-through" : "text-main",
                )}
                dir="auto"
              >
                {task.title}
              </span>
              <button
                type="button"
                onClick={() => remove(task.id)}
                aria-label="delete"
                className="shrink-0 rounded-md p-1 text-soft opacity-0 transition group-hover:opacity-100 hover:text-danger focus:opacity-100"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
