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
import { arCount, counted, enCount } from "@/lib/i18n/plural";
import { tools } from "@/lib/tools/registry";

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

/** Every section on the site is usable today. */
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
  factAr: string;
  factEn: string;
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
    factAr: "ساعة مباشرة ووصول سريع",
    factEn: "Live clock and quick access",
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
    tagAr: "مساعد ذكي حقيقي يرد على أسئلتك",
    tagEn: "A real assistant that answers you now",
    status: "live",
    factAr: "يرد على أسئلتك الآن",
    factEn: "Answers your questions now",
    featuresAr: [
      "محادثة ذكية بثّية (تعمل الآن)",
      "حفظ المحادثات وسجلها",
      "رفع وتحليل ملفات PDF وWord",
      "تلخيص المستندات وشرح الأكواد",
    ],
    featuresEn: [
      "Streaming smart chat (live now)",
      "Saved conversation history",
      "PDF and Word upload and analysis",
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
    tagAr: "بطاقات مراجعة من مادتك",
    tagEn: "Flashcards built from your own material",
    status: "live",
    factAr: "بطاقات من مادتك",
    factEn: "Cards from your material",
    featuresAr: [
      "بطاقات تعليمية من مادتك (الآن)",
      "مراجعة بتتبّع ما أتقنته (الآن)",
      "ملخصات واختبارات تفاعلية",
      "رفع ملفات المحاضرات وتحليلها",
    ],
    featuresEn: [
      "Flashcards from your own material (now)",
      "Study mode with mastery tracking (now)",
      "Summaries and interactive quizzes",
      "Lecture file upload and analysis",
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
    tagAr: "مختبر برمجي داخل متصفحك",
    tagEn: "A coding lab inside your browser",
    status: "live",
    factAr: "JavaScript وHTML وRegex",
    factEn: "JavaScript, HTML and Regex",
    featuresAr: [
      "تشغيل JavaScript في إطار معزول (الآن)",
      "معاينة HTML/CSS مباشرة (الآن)",
      "مختبر تعبيرات نمطية (الآن)",
      "تشغيل Python وتلوين صيغة كامل",
    ],
    featuresEn: [
      "JavaScript in an isolated sandbox (now)",
      "Live HTML/CSS preview (now)",
      "Regex tester (now)",
      "Python runtime and full highlighting",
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
    factAr: `${tools.length} ${arCount(tools.length, counted.toolsLive)}`,
    factEn: `${tools.length} ${enCount(tools.length, "tool", "tools")} running`,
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
    tagAr: "مهام وملاحظات وتركيز",
    tagEn: "Tasks, notes and focus",
    status: "live",
    factAr: "مهام وملاحظات وتركيز",
    factEn: "Tasks, notes and focus",
    featuresAr: [
      "مهام تعمل وتُحفظ محلياً (الآن)",
      "ملاحظات مع بحث (الآن)",
      "مؤقت تركيز مع عدّاد جلسات (الآن)",
      "تقويم ومزامنة بين الأجهزة",
    ],
    featuresEn: [
      "Working tasks, saved locally (now)",
      "Notes with search (now)",
      "Focus timer with session counts (now)",
      "Calendar and cross-device sync",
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
    tagAr: "مكتبة ملفات على جهازك",
    tagEn: "A file library on your own device",
    status: "live",
    factAr: "ملفاتك على جهازك",
    factEn: "Your files, on your device",
    featuresAr: [
      "إضافة ملفات وتصنيفها وبحث (الآن)",
      "مفضلة وتنزيل وحذف (الآن)",
      "معاينة الصور داخل المكتبة (الآن)",
      "مزامنة سحابية ومجلدات متداخلة",
    ],
    featuresEn: [
      "Add, categorise and search files (now)",
      "Favourites, download and delete (now)",
      "Image previews inside the library (now)",
      "Cloud sync and nested folders",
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
    tagAr: "فحص الروابط وكلمات المرور قبل ما تضغط، داخل متصفحك",
    tagEn: "Link and password checks before you click, inside your browser",
    status: "live",
    factAr: "فحص الروابط وكلمات المرور",
    factEn: "Link and password checks",
    featuresAr: [
      "فاحص قوة كلمات المرور (يعمل الآن، محلياً)",
      "فحص شكل الرابط محلياً قبل فتحه (الآن)",
      "إدارة الجلسات وسجل الدخول",
      "إعدادات الخصوصية والصلاحيات",
    ],
    featuresEn: [
      "Password strength checker (live, local)",
      "Link-shape checks, locally, before you open one (now)",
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
    tagAr: "اربط الخطوات ببعضها",
    tagEn: "Chain steps together",
    status: "live",
    factAr: "خطوات تتركّب فوق بعضها",
    factEn: "Steps that chain together",
    featuresAr: [
      "بناء سير من خطوات متتالية (الآن)",
      "تشغيل فوري على ما تكتبه (الآن)",
      "حفظ السير محلياً وإعادة استخدامه (الآن)",
      "تشغيل مجدول وخطوات ملفات وAI",
    ],
    featuresEn: [
      "Build flows from chained steps (now)",
      "Instant run on your own text (now)",
      "Save and reuse flows locally (now)",
      "Scheduled runs and file/AI steps",
    ],
    icon: Workflow,
    accent: "from-purple-500 to-indigo-500",
  },
];

/** The headline sections the home page shows as pillars. */
export const pillarKeys = ["ai", "academy", "dev", "tools"] as const;

export const pillars = pillarKeys
  .map((key) => sections.find((section) => section.key === key))
  .filter((section): section is SectionDef => Boolean(section));

export const sectionByKey = (key: SectionKey): SectionDef =>
  sections.find((s) => s.key === key) ?? sections[0];

/** the eight platform sections, without the home entry */
export const platformSections = sections.filter((s) => s.key !== "home");

export const sectionLabel = (s: SectionDef, lang: "ar" | "en") =>
  lang === "ar" ? s.nameAr : s.nameEn;
