"use client";

import { CloudOff, Languages, Lock, Sparkles } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Reveal } from "@/components/ui/reveal";

export function Traits() {
  const { t, lang } = useI18n();

  const items = [
    {
      icon: Lock,
      titleAr: "خصوصية أولاً",
      titleEn: "Privacy first",
      bodyAr:
        "الأدوات تعمل داخل متصفحك ولا تغادر جهازك. استثناءان صريحان: NEXUS AI يرسل ما تكتبه، والأكاديمية ترسل الملف الذي ترفعه، وكلاهما يذهب إلى Gemini من Google عبر خادم الموقع، ولا يُخزَّن أي منهما.",
      bodyEn:
        "The tools run inside your browser and never leave your device. Two clear exceptions: NEXUS AI sends what you type, and the Academy sends the file you upload. Both go to Google's Gemini through this site's server, and neither is stored.",
    },
    {
      icon: Languages,
      titleAr: "ثنائي اللغة بالكامل",
      titleEn: "Fully bilingual",
      bodyAr: "عربي وإنجليزي بواجهة كاملة، مع اتجاه صحيح للنص وتبديل فوري.",
      bodyEn: "Arabic and English across the whole interface, with correct text direction.",
    },
    {
      icon: CloudOff,
      titleAr: "يعمل بلا إنترنت",
      titleEn: "Works offline",
      bodyAr: "ثبّت الموقع كتطبيق، وستفتح الأدوات حتى بدون اتصال.",
      bodyEn: "Install the site as an app and the tools open even without a connection.",
    },
    {
      icon: Sparkles,
      titleAr: "مجاني عند الإطلاق",
      titleEn: "Free at launch",
      bodyAr: "كل ما تراه الآن مجاني وبلا حساب. لا وعود بلا سقف لخدمات مكلفة.",
      bodyEn: "Everything you see is free and needs no account. No unlimited promises on paid services.",
    },
  ];

  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 pb-4 sm:px-6 lg:px-8">
      <Reveal>
        <div className="rounded-xl border border-line bg-panel p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="nx-h3 text-main">{t.home.traitsTitle}</h2>
            <p className="nx-xs text-soft">{t.home.traitsSub}</p>
          </div>

          <div className="mt-3.5 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.titleEn} className="flex gap-2.5">
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border border-line text-accent">
                    <Icon className="size-3.5" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <p className="nx-sm font-semibold text-main">
                      {lang === "ar" ? item.titleAr : item.titleEn}
                    </p>
                    <p className="nx-xs mt-0.5 leading-relaxed text-soft">
                      {lang === "ar" ? item.bodyAr : item.bodyEn}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Reveal>
    </section>
  );
}
