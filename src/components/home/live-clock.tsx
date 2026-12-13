"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";

export function LiveClock({ compact = false }: { compact?: boolean }) {
  const { lang, t } = useI18n();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const locale = lang === "ar" ? "ar-u-nu-latn-ca-gregory" : "en-US";

  const time = now
    ? new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(now)
    : "--:--:--";

  const date = now
    ? new Intl.DateTimeFormat(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(now)
    : "";

  let zone = "";
  if (now) {
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      zone = "";
    }
  }

  return (
    <div className={compact ? "" : "flex flex-col"}>
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-soft">{t.home.clockTitle}</p>
      <p
        className={`tabular mt-1 font-semibold text-main ${compact ? "text-2xl" : "text-[2rem] leading-none sm:text-[2.4rem]"}`}
        dir="ltr"
      >
        {time}
      </p>
      <p className="mt-1.5 text-[12.5px] text-muted">{date || "\u00A0"}</p>
      {zone ? <p className="mt-0.5 text-[11px] text-soft">{zone}</p> : null}
    </div>
  );
}
