"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { dictionaries, type Dictionary, type Locale } from "@/lib/i18n/dictionary";

interface I18nContextValue {
  lang: Locale;
  dir: "rtl" | "ltr";
  t: Dictionary;
  setLang: (lang: Locale) => void;
  toggleLang: () => void;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const STORAGE_KEY = "nexus-lang";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Locale>("ar");

  useEffect(() => {
    let stored: Locale = "ar";
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === "ar" || raw === "en") stored = raw;
    } catch {
      /* storage blocked: keep the default */
    }
    setLangState(stored);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
    root.dataset.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Locale) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "ar" ? "en" : "ar");
  }, [lang, setLang]);

  const formatNumber = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) => {
      const locale = lang === "ar" ? "ar-u-nu-latn" : "en-US";
      try {
        return new Intl.NumberFormat(locale, options).format(value);
      } catch {
        return String(value);
      }
    },
    [lang],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      dir: lang === "ar" ? "rtl" : "ltr",
      t: dictionaries[lang],
      setLang,
      toggleLang,
      formatNumber,
    }),
    [lang, setLang, toggleLang, formatNumber],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
