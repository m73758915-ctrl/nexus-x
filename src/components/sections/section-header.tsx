"use client";

import { useI18n } from "@/components/providers/i18n-provider";

const copy = {
  vault: {
    ar: { title: "المكتبة الشخصية", sub: "ملفاتك في مكان واحد — على جهازك، بلا رفع ولا حساب." },
    en: { title: "Personal Library", sub: "Your files in one place, on your device. No uploads, no account." },
  },
  dev: {
    ar: { title: "أدوات المطوّرين", sub: "اكتب، شغّل، وشاهد — كله داخل متصفحك وبمعزل عن الموقع." },
    en: { title: "Developer Tools", sub: "Write it, run it, watch it. All inside your browser, isolated from the site." },
  },
  flow: {
    ar: { title: "الربط الذكي", sub: "ركّب خطوات فوق بعضها، وشاهد النتيجة تتغيّر أثناء الكتابة." },
    en: { title: "Smart Flow", sub: "Stack steps on top of each other and watch the result change as you type." },
  },
  academy: {
    ar: { title: "الأكاديمية", sub: "حوّل مادتك إلى بطاقات مراجعة، وذاكرها واحدة واحدة." },
    en: { title: "Academy", sub: "Turn your material into revision cards and study them one at a time." },
  },
  shield: {
    ar: { title: "الأمان والخصوصية", sub: "أدوات تحمي قبل ما تضغط — كلها محلية." },
    en: { title: "Security & Privacy", sub: "Checks that run before you click, all of them local." },
  },
  life: {
    ar: { title: "الحياة اليومية", sub: "مهام، ملاحظات، ومؤقت تركيز — تعمل الآن وتحفظ نفسها." },
    en: { title: "Daily Life", sub: "Tasks, notes and a focus timer that work now and save themselves." },
  },
} as const;

export type HeaderSection = keyof typeof copy;

export function SectionHeader({ section }: { section: HeaderSection }) {
  const { lang } = useI18n();
  const { title, sub } = copy[section][lang];

  return (
    <header className="mb-4">
      <h1 className="text-2xl font-semibold tracking-tight text-main sm:text-3xl">{title}</h1>
      <p className="mt-1 text-[12.5px] text-muted">{sub}</p>
    </header>
  );
}
