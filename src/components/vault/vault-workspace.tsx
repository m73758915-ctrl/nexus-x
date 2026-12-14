"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Info,
  Music,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import {
  addFiles,
  deleteFile,
  fileKind,
  formatBytes,
  listFiles,
  toggleFavorite,
  type VaultFile,
} from "@/lib/vault/db";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    drop: "اسحب الملفات هنا أو اضغط للاختيار",
    dropHint: "تُحفظ داخل متصفحك فقط — لا تُرفع إلى أي خادم.",
    add: "إضافة ملفات",
    search: "بحث بالاسم",
    filters: { all: "الكل", favorite: "المفضلة", image: "صور", text: "نصوص", other: "أخرى" },
    sort: { newest: "الأحدث", size: "الحجم", name: "الاسم" },
    empty: "المكتبة فارغة. أضف أول ملف.",
    count: "ملف",
    total: "الحجم الكلي",
    download: "تنزيل",
    remove: "حذف",
    favorite: "مفضلة",
    tooBig: "هذا الملف كبير جداً (الحد ٥٠ ميغا للملف الواحد).",
    failed: "تعذّر حفظ الملف. تأكد أن المتصفح يسمح بالتخزين المحلي.",
    unavailable: "التخزين المحلي غير متاح في هذا المتصفح.",
    preview: "معاينة",
    kinds: { image: "صورة", pdf: "PDF", text: "نص", audio: "صوت", video: "فيديو", other: "ملف" },
    missingTitle: "ما ليس موجوداً بعد، ولماذا",
    missing: [
      "المزامنة بين الأجهزة والنسخ الاحتياطي — تحتاج حسابات وتخزيناً سحابياً (المرحلة 5).",
      "المجلدات المتداخلة ونقل الملفات بينها — تُضاف مع الحسابات لأنها تحتاج بنية تخزين.",
      "معاينة PDF داخل الصفحة — الآن يمكن تنزيله وفتحه بالمتصفح.",
    ],
    localWarning: "مسح بيانات المتصفح يمسح هذه الملفات. صدّر ما يهمك.",
  },
  en: {
    drop: "Drop files here or click to choose",
    dropHint: "Stored inside your browser only — never uploaded to a server.",
    add: "Add files",
    search: "Search by name",
    filters: { all: "All", favorite: "Favourites", image: "Images", text: "Text", other: "Other" },
    sort: { newest: "Newest", size: "Size", name: "Name" },
    empty: "The library is empty. Add your first file.",
    count: "files",
    total: "Total size",
    download: "Download",
    remove: "Delete",
    favorite: "Favourite",
    tooBig: "That file is too large (50 MB per file limit).",
    failed: "Could not save the file. Check that the browser allows local storage.",
    unavailable: "Local storage is not available in this browser.",
    preview: "Preview",
    kinds: { image: "Image", pdf: "PDF", text: "Text", audio: "Audio", video: "Video", other: "File" },
    missingTitle: "What is not built yet, and why",
    missing: [
      "Cross-device sync and backup — needs accounts and cloud storage (phase 5).",
      "Nested folders and moving files — added with accounts, since they need a storage model.",
      "In-page PDF preview — for now you can download and open it.",
    ],
    localWarning: "Clearing browser data deletes these files. Export what matters.",
  },
};

type Filter = "all" | "favorite" | "image" | "text" | "other";
type Sort = "newest" | "size" | "name";

const MAX_BYTES = 50 * 1024 * 1024;

const kindIcon = {
  image: ImageIcon,
  pdf: FileText,
  text: FileText,
  audio: Music,
  video: Film,
  other: FileText,
};

export function VaultWorkspace() {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [files, setFiles] = useState<VaultFile[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const stored = await listFiles();
      setFiles(stored);
    } catch {
      setError(L.unavailable);
    } finally {
      setLoaded(true);
    }
  }, [L.unavailable]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleFiles = async (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    setError(null);
    const chosen = Array.from(incoming);
    const tooBig = chosen.filter((file) => file.size > MAX_BYTES);
    if (tooBig.length > 0) {
      setError(L.tooBig);
      return;
    }
    setBusy(true);
    try {
      await addFiles(chosen);
      await refresh();
    } catch {
      setError(L.failed);
    } finally {
      setBusy(false);
    }
  };

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let list = files;
    if (needle) list = list.filter((file) => file.name.toLowerCase().includes(needle));
    if (filter === "favorite") list = list.filter((file) => file.favorite);
    else if (filter === "image") list = list.filter((file) => fileKind(file.type, file.name) === "image");
    else if (filter === "text") list = list.filter((file) => fileKind(file.type, file.name) === "text");
    else if (filter === "other")
      list = list.filter((file) => !["image", "text"].includes(fileKind(file.type, file.name)));

    return [...list].sort((a, b) => {
      if (sort === "size") return b.size - a.size;
      if (sort === "name") return a.name.localeCompare(b.name);
      return b.addedAt - a.addedAt;
    });
  }, [files, query, filter, sort]);

  const totalSize = files.reduce((sum, file) => sum + file.size, 0);

  const download = (file: VaultFile) => {
    const url = URL.createObjectURL(file.blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void handleFiles(event.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
        }}
        className="cursor-pointer rounded-2xl border border-dashed border-line-strong bg-panel/60 p-6 text-center backdrop-blur-xl transition hover:border-accent/50"
      >
        <span className="mx-auto grid size-11 place-items-center rounded-2xl border border-line bg-accent/10 text-accent">
          <Upload className="size-5" />
        </span>
        <p className="mt-2.5 text-[13px] font-semibold text-main">{L.drop}</p>
        <p className="mt-0.5 text-[11px] text-soft">{L.dropHint}</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(event) => {
            void handleFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      {error ? (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[11.5px] text-danger">{error}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={L.search}
          dir="auto"
          className="nx-input w-full max-w-[220px] py-1.5 text-[11.5px]"
          aria-label={L.search}
        />
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-main/[0.03] p-1">
          {(["all", "favorite", "image", "text", "other"] as Filter[]).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={cn(
                "rounded-lg px-2 py-1 text-[10.5px] font-medium transition",
                filter === value ? "bg-accent/20 text-main" : "text-muted hover:text-main",
              )}
            >
              {L.filters[value]}
            </button>
          ))}
        </div>
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as Sort)}
          className="nx-input nx-select w-auto py-1.5 text-[11px]"
          aria-label="sort"
        >
          <option value="newest">{L.sort.newest}</option>
          <option value="size">{L.sort.size}</option>
          <option value="name">{L.sort.name}</option>
        </select>
        <span className="tabular ms-auto text-[11px] text-soft">
          {formatNumber(files.length)} {L.count} · {L.total} {formatBytes(totalSize)}
        </span>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-3 backdrop-blur-xl">
        {!loaded ? (
          <p className="py-8 text-center text-[12px] text-soft">…</p>
        ) : visible.length === 0 ? (
          <p className="py-8 text-center text-[12px] text-soft">{L.empty}</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {visible.map((file) => {
              const kind = fileKind(file.type, file.name);
              const Icon = kindIcon[kind];
              return (
                <li
                  key={file.id}
                  className="group flex items-center gap-2.5 rounded-xl border border-line bg-main/[0.02] px-3 py-2"
                >
                  {kind === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={URL.createObjectURL(file.blob)}
                      alt={file.name}
                      className="size-9 shrink-0 rounded-lg border border-line object-cover"
                      onLoad={(event) => URL.revokeObjectURL((event.target as HTMLImageElement).src)}
                    />
                  ) : (
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-main/[0.03] text-accent">
                      <Icon className="size-4" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium text-main" dir="auto">
                      {file.name}
                    </span>
                    <span className="tabular block text-[10px] text-soft">
                      {L.kinds[kind]} · {formatBytes(file.size)} ·{" "}
                      {new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en-US", {
                        dateStyle: "short",
                      }).format(new Date(file.addedAt))}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await toggleFavorite(file);
                      await refresh();
                    }}
                    aria-label={L.favorite}
                    aria-pressed={file.favorite}
                    className={cn(
                      "shrink-0 rounded-md p-1.5 transition",
                      file.favorite ? "text-warn" : "text-soft hover:text-warn",
                    )}
                  >
                    <Star className={cn("size-3.5", file.favorite && "fill-current")} />
                  </button>
                  <button
                    type="button"
                    onClick={() => download(file)}
                    aria-label={L.download}
                    className="shrink-0 rounded-md p-1.5 text-soft transition hover:text-accent"
                  >
                    <Download className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteFile(file.id);
                      await refresh();
                    }}
                    aria-label={L.remove}
                    className="shrink-0 rounded-md p-1.5 text-soft transition hover:text-danger"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="flex items-start gap-1.5 rounded-xl border border-warn/25 bg-warn/[0.07] px-3 py-2 text-[10.5px] leading-relaxed text-warn">
        <Info className="mt-0.5 size-3 shrink-0" />
        {L.localWarning}
      </p>

      <div className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-soft">{L.missingTitle}</p>
        <ul className="mt-2 flex flex-col gap-1.5">
          {L.missing.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-soft">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-soft" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
