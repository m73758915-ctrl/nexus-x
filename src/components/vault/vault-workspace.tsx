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
import { notice, noticeStorageFailed } from "@/lib/ui/notice";
import {
  addFiles,
  deleteFile,
  fileKind,
  formatBytes,
  listFiles,
  restoreFiles,
  toggleFavorite,
  type VaultFile,
} from "@/lib/vault/db";
import { arCount, counted, enCount } from "@/lib/i18n/plural";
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
    tooBig: "هذا الملف كبير جداً (الحد 50 ميغا للملف الواحد).",
    failed: "تعذّر حفظ الملف. تأكد أن المتصفح يسمح بالتخزين المحلي.",
    unavailable: "التخزين المحلي غير متاح في هذا المتصفح.",
    preview: "معاينة",
    kinds: { image: "صورة", pdf: "PDF", text: "نص", audio: "صوت", video: "فيديو", other: "ملف" },
    localWarning: "مسح بيانات المتصفح يمسح هذه الملفات. صدّر ما يهمك.",
    export: "تصدير نسخة احتياطية",
    exporting: "جارٍ التصدير…",
    exportNote: "نزّل ملفاً واحداً (JSON) فيه كل ملفات المكتبة، واحفظه خارج المتصفح.",
    noticeAdded: (count: string) => `أُضيف ${count} إلى المكتبة.`,
    noticeRemoved: "حُذف الملف من المكتبة.",
    noticeFavoriteOn: "أُضيف الملف إلى المفضلة.",
    noticeFavoriteOff: "أُزيل الملف من المفضلة.",
    noticeDownloaded: "بدأ تنزيل الملف.",
    noticeExported: (count: string) => `نُزّل ملف النسخة الاحتياطية وفيه ${count}.`,
    noticeRestored: (added: string, skipped: string) => `استُعيدت النسخة: ${added}، وتُخطّي ${skipped} موجودة مسبقاً.`,
    exported: (count: string) => `تم تنزيل النسخة الاحتياطية وفيه ${count}.`,
    restore: "استعادة من نسخة",
    restoring: "جارٍ الاستعادة…",
    restored: (added: string, skipped: string) =>
      skipped === "0"
        ? `تمت استعادة ${added}.`
        : `تمت استعادة ${added}، وتُخطّي ${skipped} موجودة مسبقاً.`,
    restoreBad: "هذا ليس ملف نسخة صالحاً من NEXUS X.",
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
    localWarning: "Clearing browser data deletes these files. Export what matters.",
    export: "Export a backup",
    exporting: "Exporting…",
    exportNote: "Downloads one JSON file holding every file in the library. Keep it outside the browser.",
    noticeAdded: (count: string) => `Added ${count} to the library.`,
    noticeRemoved: "File deleted from the library.",
    noticeFavoriteOn: "File added to favourites.",
    noticeFavoriteOff: "File removed from favourites.",
    noticeDownloaded: "The download started.",
    noticeExported: (count: string) => `Backup downloaded, holding ${count}.`,
    noticeRestored: (added: string, skipped: string) =>
      `Backup restored: ${added}, skipped ${skipped} already there.`,
    exported: (count: string) => `Backup downloaded, holding ${count}.`,
    restore: "Restore a backup",
    restoring: "Restoring…",
    restored: (added: string, skipped: string) =>
      skipped === "0" ? `Restored ${added}.` : `Restored ${added}, skipped ${skipped} already there.`,
    restoreBad: "That is not a valid NEXUS X backup file.",
  },
};

type Filter = "all" | "favorite" | "image" | "text" | "other";
type Sort = "newest" | "size" | "name";

const MAX_BYTES = 50 * 1024 * 1024;

/** Reads a stored blob back as base64 so one JSON file can carry the bytes. */
function base64ToBlob(data: string, type: string): Blob {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: type || "application/octet-stream" });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("read"));
    reader.readAsDataURL(blob);
  });
}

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
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);
  // A search result links here as /vault?find=<file id>: mark that file.
  const [highlight, setHighlight] = useState<string | null>(null);
  const scrolledToHit = useRef(false);

  useEffect(() => {
    const find = new URLSearchParams(window.location.search).get("find");
    if (find) setHighlight(find);
  }, []);
  const inputRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLInputElement>(null);
  const [restoring, setRestoring] = useState(false);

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
      notice(L.noticeAdded(filesPhrase(chosen.length)));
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

  const filesPhrase = (count: number) =>
    lang === "ar"
      ? `${formatNumber(count)} ${arCount(count, counted.files)}`
      : `${formatNumber(count)} ${enCount(count, "file", "files")}`;

  /** One file holding every stored file, so the library survives a cleared browser. */
  const exportBackup = async () => {
    setExporting(true);
    setExportNote(null);
    setError(null);
    try {
      const stored = await listFiles();
      if (stored.length === 0) {
        setExportNote(L.exportNote);
        return;
      }
      const payload = {
        app: "NEXUS X",
        kind: "library-backup",
        version: 1,
        exportedAt: new Date().toISOString(),
        files: await Promise.all(
          stored.map(async (file) => ({
            name: file.name,
            type: file.type,
            size: file.size,
            addedAt: file.addedAt,
            favorite: file.favorite,
            data: await blobToBase64(file.blob),
          })),
        ),
      };
      const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `nexus-library-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setExportNote(L.exported(filesPhrase(stored.length)));
      notice(L.noticeExported(filesPhrase(stored.length)));
    } catch {
      setError(L.failed);
    } finally {
      setExporting(false);
    }
  };

  /** Puts a backup file back: names, kinds, dates and favourites included. */
  const restoreBackup = async (incoming: File | undefined) => {
    if (!incoming) return;
    setError(null);
    setExportNote(null);
    setRestoring(true);
    try {
      const parsed = JSON.parse(await incoming.text()) as {
        kind?: string;
        files?: { name?: string; type?: string; size?: number; addedAt?: number; favorite?: boolean; data?: string }[];
      };
      if (parsed.kind !== "library-backup" || !Array.isArray(parsed.files)) {
        setError(L.restoreBad);
        notice(L.restoreBad, "error");
        return;
      }
      const entries = parsed.files
        .filter((row) => row && typeof row.name === "string" && typeof row.data === "string")
        .map((row) => ({
          name: row.name as string,
          type: typeof row.type === "string" ? row.type : "application/octet-stream",
          size: typeof row.size === "number" ? row.size : 0,
          addedAt: typeof row.addedAt === "number" ? row.addedAt : Date.now(),
          favorite: row.favorite === true,
          blob: base64ToBlob(row.data as string, typeof row.type === "string" ? row.type : ""),
        }));
      const result = await restoreFiles(entries);
      await refresh();
      setExportNote(L.restored(filesPhrase(result.added), filesPhrase(result.skipped)));
      notice(L.noticeRestored(filesPhrase(result.added), filesPhrase(result.skipped)));
    } catch {
      setError(L.restoreBad);
      notice(L.restoreBad, "error");
    } finally {
      setRestoring(false);
      if (restoreRef.current) restoreRef.current.value = "";
    }
  };

  const download = (file: VaultFile) => {
    const url = URL.createObjectURL(file.blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    notice(L.noticeDownloaded);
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
        <button
          type="button"
          onClick={() => void exportBackup()}
          disabled={exporting}
          title={L.exportNote}
          className="ms-auto inline-flex items-center gap-1.5 rounded-xl border border-accent/45 bg-accent/[0.12] px-3 py-2 text-[11.5px] font-semibold text-accent transition hover:bg-accent/[0.18] disabled:opacity-40"
        >
          <Download className="size-3.5" />
          {exporting ? L.exporting : L.export}
        </button>
        <button
          type="button"
          onClick={() => restoreRef.current?.click()}
          disabled={restoring}
          className="nx-ghost inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-semibold disabled:opacity-40"
        >
          <Upload className="size-3.5" />
          {restoring ? L.restoring : L.restore}
        </button>
        <input
          ref={restoreRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={(event) => void restoreBackup(event.target.files?.[0])}
        />
        <span className="tabular text-[11px] text-soft">
          {filesPhrase(files.length)} · {L.total} {formatBytes(totalSize)}
        </span>
      </div>

      {exportNote ? (
        <p className="rounded-xl border border-ok/30 bg-ok/10 px-3 py-2 text-[11px] text-ok">{exportNote}</p>
      ) : null}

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
                  ref={
                    file.id === highlight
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
                    file.id === highlight ? "border-accent/60 ring-1 ring-accent/40" : "border-line",
                  )}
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
                      const wasFavorite = file.favorite;
                      await toggleFavorite(file);
                      await refresh();
                      notice(wasFavorite ? L.noticeFavoriteOff : L.noticeFavoriteOn);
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
                      notice(L.noticeRemoved);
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
    </div>
  );
}
