import {
  Bot,
  GraduationCap,
  Code2,
  Wrench,
  CalendarCheck,
  FolderLock,
  ShieldCheck,
  Workflow,
  LayoutDashboard,
  type LucideIcon,
} from "lucide-react";

export type SectionKey =
  | "home"
  | "ai"
  | "academy"
  | "dev"
  | "tools"
  | "life"
  | "vault"
  | "shield"
  | "flow";

/** live = usable today · partial = a piece of it works · soon = not built yet */
export type SectionStatus = "live" | "partial" | "soon";

export interface SectionDef {
  key: SectionKey;
  code: string;
  href: string;
  nameAr: string;
  nameEn: string;
  tagAr: string;
  tagEn: string;
  status: SectionStatus;
  phaseAr: string;
  phaseEn: string;
  featuresAr: string[];
  featuresEn: string[];
  icon: LucideIcon;
  /** two-stop gradient used for the card accent */
  accent: string;
}

export const sections: SectionDef[] = [
  {
    key: "home",
    code: "00",
    href: "/",
    nameAr: "الرئيسية",
    nameEn: "Home",
    tagAr: "لوحة القيادة",
    tagEn: "Command Center",
    status: "live",
    phaseAr: "المرحلة 1",
    phaseEn: "Phase 1",
    featuresAr: ["ساعة وتاريخ مباشر", "وصول سريع للأدوات", "حالة المنصة"],
    featuresEn: ["Live clock and date", "Quick access to tools", "Platform status"],
    icon: LayoutDashboard,
    accent: "from-violet-500 to-sky-400",
  },
  {
    key: "ai",
    code: "A",
    href: "/ai",
    nameAr: "NEXUS AI",
    nameEn: "NEXUS AI",
    tagAr: "مساعد ذكي حقيقي — يعمل بمفتاح Gemini",
    tagEn: "A real assistant — works with a Gemini key",
    status: "partial",
    phaseAr: "المرحلة 2",
    phaseEn: "Phase 2",
    featuresAr: [
      "محادثة ذكية بثّية (تعمل الآن)",
      "حفظ المحادثات وسجلها (المرحلة 5)",
      "رفع وتحليل ملفات PDF وWord (المرحلة 5)",
      "تلخيص المستندات وشرح الأكواد",
    ],
    featuresEn: [
      "Streaming smart chat (live now)",
      "Saved conversation history (phase 5)",
      "PDF and Word upload and analysis (phase 5)",
      "Document summaries and code explanation",
    ],
    icon: Bot,
    accent: "from-fuchsia-500 to-violet-500",
  },
  {
    key: "academy",
    code: "B",
    href: "/academy",
    nameAr: "الأكاديمية",
    nameEn: "Academy",
    tagAr: "بطاقات مراجعة تعمل الآن",
    tagEn: "Flashcards that work now",
    status: "partial",
    phaseAr: "المرحلة 2",
    phaseEn: "Phase 2",
    featuresAr: [
      "بطاقات تعليمية من مادتك (الآن)",
      "مراجعة بتتبّع ما أتقنته (الآن)",
      "ملخصات واختبارات تفاعلية (المرحلة 6)",
      "رفع ملفات المحاضرات وتحليلها (المرحلة 5)",
    ],
    featuresEn: [
      "Flashcards from your own material (now)",
      "Study mode with mastery tracking (now)",
      "Summaries and interactive quizzes (phase 6)",
      "Lecture file upload and analysis (phase 5)",
    ],
    icon: GraduationCap,
    accent: "from-indigo-500 to-purple-500",
  },
  {
    key: "dev",
    code: "C",
    href: "/dev",
    nameAr: "أدوات المطورين",
    nameEn: "Developer Tools",
    tagAr: "مختبر برمجي يعمل الآن",
    tagEn: "A coding lab that works now",
    status: "partial",
    phaseAr: "المرحلة 2",
    phaseEn: "Phase 2",
    featuresAr: [
      "تشغيل JavaScript في إطار معزول (الآن)",
      "معاينة HTML/CSS مباشرة (الآن)",
      "مختبر تعبيرات نمطية (الآن)",
      "تشغيل Python وتلوين صيغة كامل (المرحلة 7)",
    ],
    featuresEn: [
      "JavaScript in an isolated sandbox (now)",
      "Live HTML/CSS preview (now)",
      "Regex tester (now)",
      "Python runtime and full highlighting (phase 7)",
    ],
    icon: Code2,
    accent: "from-cyan-500 to-blue-500",
  },
  {
    key: "tools",
    code: "D",
    href: "/tools",
    nameAr: "الأدوات",
    nameEn: "Tools",
    tagAr: "مكتبة الأدوات",
    tagEn: "The tool library",
    status: "live",
    phaseAr: "المرحلة 1",
    phaseEn: "Phase 1",
    featuresAr: [
      "أدوات نصوص وتحويل صيغ",
      "حاسبات رياضية ونِسب",
      "محوّلات وحدات",
      "أدوات مطوّرين تعمل داخل متصفحك",
    ],
    featuresEn: [
      "Text and format tools",
      "Math and percentage calculators",
      "Unit converters",
      "Developer tools that run in your browser",
    ],
    icon: Wrench,
    accent: "from-violet-500 to-cyan-400",
  },
  {
    key: "life",
    code: "E",
    href: "/life",
    nameAr: "الحياة اليومية",
    nameEn: "Daily Life",
    tagAr: "مهام وملاحظات وتركيز — تعمل الآن",
    tagEn: "Tasks, notes and focus — live now",
    status: "partial",
    phaseAr: "المرحلة 2",
    phaseEn: "Phase 2",
    featuresAr: [
      "مهام تعمل وتُحفظ محلياً (الآن)",
      "ملاحظات مع بحث (الآن)",
      "مؤقت تركيز مع عدّاد جلسات (الآن)",
      "تقويم ومزامنة بين الأجهزة (المرحلة 5)",
    ],
    featuresEn: [
      "Working tasks, saved locally (now)",
      "Notes with search (now)",
      "Focus timer with session counts (now)",
      "Calendar and cross-device sync (phase 5)",
    ],
    icon: CalendarCheck,
    accent: "from-emerald-500 to-teal-500",
  },
  {
    key: "vault",
    code: "F",
    href: "/vault",
    nameAr: "المكتبة الشخصية",
    nameEn: "Personal Library",
    tagAr: "مكتبة ملفات محلية تعمل الآن",
    tagEn: "A local file library that works now",
    status: "partial",
    phaseAr: "المرحلة 2",
    phaseEn: "Phase 2",
    featuresAr: [
      "إضافة ملفات وتصنيفها وبحث (الآن)",
      "مفضلة وتنزيل وحذف (الآن)",
      "معاينة الصور داخل المكتبة (الآن)",
      "مزامنة سحابية ومجلدات متداخلة (المرحلة 5)",
    ],
    featuresEn: [
      "Add, categorise and search files (now)",
      "Favourites, download and delete (now)",
      "Image previews inside the library (now)",
      "Cloud sync and nested folders (phase 5)",
    ],
    icon: FolderLock,
    accent: "from-amber-500 to-orange-500",
  },
  {
    key: "shield",
    code: "G",
    href: "/shield",
    nameAr: "الأمان والخصوصية",
    nameEn: "Security & Privacy",
    tagAr: "حماية وخصوصية",
    tagEn: "Protection and privacy",
    status: "partial",
    phaseAr: "المرحلة 5",
    phaseEn: "Phase 5",
    featuresAr: [
      "فاحص قوة كلمات المرور (يعمل الآن، محلياً)",
      "فحص الروابط عبر خدمات موثوقة",
      "إدارة الجلسات وسجل الدخول",
      "إعدادات الخصوصية والصلاحيات",
    ],
    featuresEn: [
      "Password strength checker (live, local)",
      "Link scanning through trusted services",
      "Session and sign-in history",
      "Privacy settings and permissions",
    ],
    icon: ShieldCheck,
    accent: "from-rose-500 to-pink-500",
  },
  {
    key: "flow",
    code: "H",
    href: "/flow",
    nameAr: "الربط الذكي",
    nameEn: "Smart Flow",
    tagAr: "اربط الخطوات ببعضها — يعمل الآن",
    tagEn: "Chain steps together — live now",
    status: "partial",
    phaseAr: "المرحلة 2",
    phaseEn: "Phase 2",
    featuresAr: [
      "بناء سير من خطوات متتالية (الآن)",
      "تشغيل فوري على ما تكتبه (الآن)",
      "حفظ السير محلياً وإعادة استخدامه (الآن)",
      "تشغيل مجدول وخطوات ملفات وAI (المرحلة 8)",
    ],
    featuresEn: [
      "Build flows from chained steps (now)",
      "Instant run on your own text (now)",
      "Save and reuse flows locally (now)",
      "Scheduled runs and file/AI steps (phase 8)",
    ],
    icon: Workflow,
    accent: "from-purple-500 to-indigo-500",
  },
];

export const sectionByKey = (key: SectionKey): SectionDef =>
  sections.find((s) => s.key === key) ?? sections[0];

/** the eight platform sections, without the home entry */
export const platformSections = sections.filter((s) => s.key !== "home");

export const sectionLabel = (s: SectionDef, lang: "ar" | "en") =>
  lang === "ar" ? s.nameAr : s.nameEn;
