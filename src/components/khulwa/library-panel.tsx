"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, Download, ExternalLink, FileText, Image as ImageIcon, Loader2, Search, Trash2, Upload } from "lucide-react";
import { upload } from "@vercel/blob/client";
import { useI18n } from "@/components/providers/i18n-provider";
import { notice } from "@/lib/ui/notice";
import {
  MAX_UPLOAD_BYTES,
  canPreview,
  cleanFileName,
  deleteMaterials,
  formatBytes,
  groupRoom,
  isAccepted,
  khulwaText,
  listMaterials,
  materialUrl,
  readRoom,
  uploadPathname,
  writeRoom,
  type Material,
  type MaterialKind,
} from "@/lib/khulwa/khulwa";
import { cn } from "@/lib/utils/cn";

/**
 * The library half of the room: files that live on the server.
 *
 * The browser sends each file straight to storage and gets a pathname back; the
 * section's own API route signs that upload and lists what is there. Nothing is
 * kept in localStorage, which is the point — clearing the browser, switching
 * phones or opening the site next term must not lose a summary.
 */

const KINDS: MaterialKind[] = ["summary", "exam", "other"];

export function LibraryPanel() {
  const { lang, formatNumber } = useI18n();
  const L = khulwaText[lang];
  const C = L.library;

  const [room, setRoom] = useState("");
  const [files, setFiles] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [kind, setKind] = useState<MaterialKind>("summary");
  const [filter, setFilter] = useState<MaterialKind | "all">("all");
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<{ id: number; name: string }[]>([]);
  const [dragging, setDragging] = useState(false);
  const [codeDraft, setCodeDraft] = useState("");
  const input = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async (code: string) => {
    setLoading(true);
    setError(false);
    try {
      setFiles(await listMaterials(code));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const code = readRoom();
    setRoom(code);
    void load(code);
  }, [load]);

  const send = useCallback(
    async (list: FileList | File[]) => {
      if (!room) return;
      const chosen = Array.from(list);
      for (const file of chosen) {
        if (!isAccepted(file) || file.size > MAX_UPLOAD_BYTES) {
          notice(C.rejected(file.name), "error");
          continue;
        }
        const id = Date.now() + Math.random();
        setPending((current) => [...current, { id, name: file.name }]);
        try {
          await upload(uploadPathname(room, kind, cleanFileName(file.name)), file, {
            access: "private",
            handleUploadUrl: "/api/khulwa?action=upload",
            clientPayload: JSON.stringify({ room, kind }),
            contentType: file.type || undefined,
          });
          notice(C.uploaded(file.name));
        } catch {
          notice(C.failed(file.name), "error");
        } finally {
          setPending((current) => current.filter((item) => item.id !== id));
        }
      }
      await load(room);
    },
    [room, kind, C, load],
  );

  const remove = useCallback(
    async (material: Material) => {
      if (!window.confirm(C.removeAsk(material.name))) return;
      try {
        await deleteMaterials(room, [material.pathname]);
        setFiles((current) => current.filter((item) => item.pathname !== material.pathname));
        notice(C.removed);
      } catch {
        notice(C.error, "error");
      }
    },
    [room, C],
  );

  const copyCode = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(room);
      notice(C.copied);
    } catch {
      notice(C.copyFailed, "error");
    }
  }, [room, C]);

  const openRoom = useCallback(async () => {
    if (!writeRoom(codeDraft)) {
      notice(C.switchBad, "error");
      return;
    }
    const code = readRoom();
    setRoom(code);
    setCodeDraft("");
    notice(C.switchDone);
    await load(code);
  }, [codeDraft, C, load]);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return files.filter((file) => {
      if (filter !== "all" && file.kind !== filter) return false;
      if (!needle) return true;
      return file.name.toLowerCase().includes(needle);
    });
  }, [files, filter, query]);

  const totalBytes = useMemo(() => files.reduce((sum, file) => sum + (file.size || 0), 0), [files]);

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
      {/* ------------------------------- upload ------------------------------ */}
      <section className="nx-panel nx-rule-gold flex flex-col gap-3 p-4 sm:p-5" aria-labelledby="khulwa-files">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 id="khulwa-files" className="nx-h3">
              {C.heading}
            </h2>
            <p className="nx-xs mt-1 max-w-prose leading-relaxed text-soft">{C.sub}</p>
          </div>
          <span className="nx-chip nx-num tabular-nums">
            {formatNumber(files.length)} · {formatBytes(totalBytes)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="nx-label me-1 text-soft">{C.kindPick}</span>
          {KINDS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setKind(value)}
              aria-pressed={kind === value}
              className={cn(
                "rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition",
                kind === value
                  ? "border-accent/50 bg-accent/10 text-accent"
                  : "border-line text-muted hover:border-line-strong hover:text-main",
              )}
            >
              {C.kinds[value]}
            </button>
          ))}
        </div>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (event.dataTransfer?.files?.length) void send(event.dataTransfer.files);
          }}
          className={cn(
            "rounded-xl border border-dashed p-4 text-center transition",
            dragging ? "border-accent/60 bg-accent/[0.06]" : "border-line",
          )}
        >
          <input
            ref={input}
            type="file"
            multiple
            className="sr-only"
            accept=".pdf,.docx,image/jpeg,image/png,image/webp,image/heic,image/heif"
            onChange={(event) => {
              if (event.target.files?.length) void send(event.target.files);
              event.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="nx-primary mx-auto inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold"
          >
            <Upload className="size-4" />
            {C.upload}
          </button>
          <p className="nx-xs mt-2 text-soft">{C.drop}</p>
          <p className="nx-xs mt-0.5 text-soft/80">{C.accepted}</p>
        </div>

        {pending.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {pending.map((item) => (
              <li key={item.id} className="flex items-center gap-2 text-[12.5px] text-muted">
                <Loader2 className="size-3.5 animate-spin text-accent" />
                <span className="truncate">{C.uploading(item.name)}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {/* ------------------------------ filters --------------------------- */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
          {(["all", ...KINDS] as (MaterialKind | "all")[]).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[12px] transition",
                filter === value
                  ? "border-accent/50 bg-accent/10 text-accent"
                  : "border-line text-muted hover:border-line-strong hover:text-main",
              )}
            >
              {value === "all" ? C.all : C.kinds[value]}
            </button>
          ))}
          <label className="relative ms-auto flex items-center">
            <Search className="pointer-events-none absolute start-2.5 size-3.5 text-soft" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={C.search}
              aria-label={C.search}
              className="nx-input w-full min-w-[180px] ps-8 py-1.5 text-[12.5px]"
            />
          </label>
        </div>

        {/* ------------------------------- list ----------------------------- */}
        {loading ? (
          <p className="nx-sm flex items-center gap-2 text-soft">
            <Loader2 className="size-4 animate-spin" />
            {C.loading}
          </p>
        ) : error ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="nx-sm text-danger">{C.error}</p>
            <button type="button" onClick={() => void load(room)} className="nx-ghost rounded-lg px-2.5 py-1 text-[12px] font-medium">
              {C.retry}
            </button>
          </div>
        ) : shown.length === 0 ? (
          <p className="nx-sm text-soft">{files.length === 0 ? C.empty : C.emptyFilter}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-[color:var(--nx-line)]">
            {shown.map((file) => {
              const isImage = /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
              return (
                <li key={file.pathname} className="flex items-center gap-3 py-2">
                  <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-main/[0.03] text-soft">
                    {isImage ? (
                      // eslint-disable-next-line @next/next/no-img-element -- a private file served by the section's own route, sized by CSS
                      <img src={materialUrl(room, file.pathname)} alt="" loading="lazy" className="size-full object-cover" />
                    ) : file.name.toLowerCase().endsWith(".pdf") ? (
                      <FileText className="size-4" strokeWidth={1.8} />
                    ) : (
                      <ImageIcon className="size-4" strokeWidth={1.8} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-main">{file.name}</p>
                    <p className="nx-xs mt-0.5 text-soft">
                      {C.kinds[file.kind]} · {formatBytes(file.size)} ·{" "}
                      {new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en-GB", {
                        day: "2-digit",
                        month: "short",
                      }).format(new Date(file.uploadedAt))}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {canPreview(file) ? (
                      <a
                        href={materialUrl(room, file.pathname)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="nx-ghost inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium"
                      >
                        <ExternalLink className="size-3.5" />
                        <span className="hidden sm:inline">{C.open}</span>
                      </a>
                    ) : (
                      <span className="nx-xs hidden text-soft sm:inline" title={C.noPreview} />
                    )}
                    <a
                      href={materialUrl(room, file.pathname, true)}
                      className="nx-ghost inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium"
                    >
                      <Download className="size-3.5" />
                      <span className="hidden sm:inline">{C.download}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void remove(file)}
                      aria-label={`${C.remove}: ${file.name}`}
                      className="nx-ghost inline-flex items-center rounded-lg px-2 py-1 text-[12px] font-medium hover:!text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <p className="nx-xs mt-auto border-t border-line pt-2 text-soft/80">{C.storageNote}</p>
      </section>

      {/* -------------------------------- room ------------------------------- */}
      <aside className="flex flex-col gap-3">
        <section className="nx-panel p-4" aria-labelledby="khulwa-room">
          <h2 id="khulwa-room" className="nx-h3">
            {C.roomTitle}
          </h2>
          <p className="nx-xs mt-1 leading-relaxed text-soft">{C.roomSub}</p>
          <p className="nx-num mt-2 select-all break-all rounded-lg border border-line bg-main/[0.03] px-2.5 py-2 text-center text-[13px] tracking-wide tabular-nums">
            {groupRoom(room) || "…"}
          </p>
          <button
            type="button"
            onClick={() => void copyCode()}
            className="nx-ghost mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium"
          >
            <Copy className="size-3.5" />
            {C.copy}
          </button>
        </section>

        <section className="nx-panel p-4" aria-labelledby="khulwa-switch">
          <h2 id="khulwa-switch" className="nx-h3">
            {C.switchTitle}
          </h2>
          <div className="mt-2 flex flex-col gap-1.5">
            <input
              value={codeDraft}
              onChange={(event) => setCodeDraft(event.target.value)}
              placeholder={C.switchPlaceholder}
              aria-label={C.switchTitle}
              dir="ltr"
              className="nx-input text-center text-[12.5px] tracking-wide"
            />
            <button
              type="button"
              onClick={() => void openRoom()}
              disabled={codeDraft.trim().length === 0}
              className="nx-primary inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold disabled:opacity-50"
            >
              {C.switchAction}
            </button>
          </div>
        </section>
      </aside>
    </div>
  );
}
