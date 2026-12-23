"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { useAccount } from "@/lib/account/auth-provider";
import { adminEmailsConfigured, isAdminEmail, readSiteStats, type SiteStats } from "@/lib/account/admin";
import { languageCount, sectionCount, toolCount } from "@/lib/site/counts";

/**
 * What the owner sees: the site's own figures, and every account counted from
 * its own document. Nothing here is a sample, an estimate or a placeholder —
 * if a number cannot be read, the panel says why instead of showing one.
 */
export function AdminDashboard() {
  const { t, formatNumber, lang } = useI18n();
  const A = t.admin;
  const { configured, ready, user } = useAccount();
  const [stats, setStats] = useState<SiteStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setStats(await readSiteStats());
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const allowed = Boolean(user && isAdminEmail(user.email));

  useEffect(() => {
    if (configured && allowed) void load();
  }, [configured, allowed, load]);

  const shell = (children: React.ReactNode) => (
    <div className="nx-glass rounded-3xl p-6 sm:p-8">{children}</div>
  );

  if (!configured) {
    return shell(
      <>
        <h1 className="nx-h2">{A.title}</h1>
        <p className="nx-sm mt-3 leading-relaxed text-muted">{A.setup}</p>
      </>,
    );
  }

  if (!ready) {
    return shell(
      <p className="nx-sm flex items-center gap-2 text-muted">
        <Loader2 className="size-4 animate-spin text-accent" />
        {A.loading}
      </p>,
    );
  }

  if (!adminEmailsConfigured) {
    return shell(
      <>
        <h1 className="nx-h2">{A.title}</h1>
        <p className="nx-sm mt-3 leading-relaxed text-muted">{A.notConfigured}</p>
      </>,
    );
  }

  if (!user) {
    return shell(
      <>
        <h1 className="nx-h2">{A.title}</h1>
        <p className="nx-sm mt-3 leading-relaxed text-muted">{A.signIn}</p>
        <Link prefetch={false} href="/account" className="nx-primary mt-4 inline-block rounded-xl px-4 py-2.5 text-[13px] font-semibold">
          {A.signInButton}
        </Link>
      </>,
    );
  }

  if (!allowed) {
    return shell(
      <>
        <h1 className="nx-h2">{A.title}</h1>
        <p className="nx-sm mt-3 leading-relaxed text-muted">{A.notAdmin}</p>
      </>,
    );
  }

  const cells = stats
    ? [
        { label: A.accounts, value: formatNumber(stats.accounts) },
        { label: A.active, value: formatNumber(stats.activeLast7Days) },
        { label: A.totalXp, value: formatNumber(stats.totalXp) },
        { label: A.averageLevel, value: formatNumber(stats.averageLevel) },
        { label: A.exams, value: formatNumber(stats.totalExams) },
        { label: A.cards, value: formatNumber(stats.totalCards) },
      ]
    : [];

  const site = [
    { label: A.tools, value: formatNumber(toolCount) },
    { label: A.sections, value: formatNumber(sectionCount) },
    { label: A.languages, value: formatNumber(languageCount) },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="nx-glass rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="nx-h2">{A.title}</h1>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="nx-ghost inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[12px]"
          >
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            {A.refresh}
          </button>
        </div>
        <p className="nx-sm mt-2 leading-relaxed text-muted">{A.sub}</p>

        {failed ? <p className="nx-xs mt-3 rounded-lg border border-danger/40 px-3 py-2 text-danger">{A.error}</p> : null}

        {stats ? (
          <dl className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {cells.map((cell) => (
              <div key={cell.label} className="flex flex-col-reverse rounded-2xl border border-line bg-main/[0.02] px-3 py-2.5">
                <dt className="nx-xs mt-0.5 text-soft">{cell.label}</dt>
                <dd className="text-[20px] font-semibold leading-tight text-main">{cell.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="mt-5 border-t border-line pt-4">
          <p className="nx-label text-soft">{A.siteTitle}</p>
          <dl className="mt-2 grid grid-cols-3 gap-2.5">
            {site.map((cell) => (
              <div key={cell.label} className="flex flex-col-reverse">
                <dt className="nx-xs text-soft">{cell.label}</dt>
                <dd className="text-[15px] font-semibold leading-tight text-main">{cell.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {stats ? (
        <div className="nx-glass overflow-x-auto rounded-3xl p-4 sm:p-6">
          {stats.rows.length === 0 ? (
            <p className="nx-sm text-muted">{A.empty}</p>
          ) : (
            <table className="w-full min-w-[620px] text-start text-[12px]">
              <thead>
                <tr className="text-soft">
                  <th className="px-2 py-2 text-start font-medium">{A.colEmail}</th>
                  <th className="px-2 py-2 text-start font-medium">{A.colLevel}</th>
                  <th className="px-2 py-2 text-start font-medium">{A.colXp}</th>
                  <th className="px-2 py-2 text-start font-medium">{A.colExams}</th>
                  <th className="px-2 py-2 text-start font-medium">{A.colCards}</th>
                  <th className="px-2 py-2 text-start font-medium">{A.colUpdated}</th>
                </tr>
              </thead>
              <tbody>
                {stats.rows.map((row) => (
                  <tr key={row.uid} className="border-t border-line">
                    <td className="max-w-[220px] truncate px-2 py-2 text-main" dir="ltr">
                      {row.email || "—"}
                    </td>
                    <td className="px-2 py-2 text-muted">{formatNumber(row.level)}</td>
                    <td className="px-2 py-2 text-muted">{formatNumber(row.xp)}</td>
                    <td className="px-2 py-2 text-muted">{formatNumber(row.exams)}</td>
                    <td className="px-2 py-2 text-muted">{formatNumber(row.cards)}</td>
                    <td className="px-2 py-2 text-muted" dir="ltr">
                      {row.updatedAt ? new Date(row.updatedAt).toLocaleDateString(lang === "ar" ? "ar-u-nu-latn" : "en-GB") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : null}

      <p className="nx-xs px-1 leading-relaxed text-soft">{A.note}</p>
    </div>
  );
}
