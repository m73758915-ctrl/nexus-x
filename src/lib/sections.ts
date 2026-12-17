import {
  BookOpen,
  Bot,
  GraduationCap,
  Code2,
  Wrench,
  CalendarCheck,
  FolderLock,
  ShieldCheck,
  Workflow,
  LayoutDashboard,
  Home,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { arNumbered, counted, enNumbered } from "@/lib/i18n/plural";
import { tools } from "@/lib/tools/registry";

export type SectionKey =
  | "home"
  | "progress"
  | "ai"
  | "academy"
  | "khulwa"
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
  href: string;
  nameAr: string;
  nameEn: string;
  tagAr: string;
  tagEn: string;
  status: SectionStatus;
  featuresAr: string[];
  featuresEn: string[];
  icon: LucideIcon;
}

export const sections: SectionDef[] = [
  {
    key: "home",
    href: "/",
    nameAr: "الرئيسية",
    nameEn: "Home",
    tagAr: "ابدأ من هنا",
    tagEn: "Start here",
    status: "live",
    featuresAr: ["عناوين الأقسام", "مدخل لكل قسم", "بلا ازدحام"],
    featuresEn: ["Section headings", "One entry per section", "Nothing crowded"],
    icon: Home,
  },
  {
    key: "progress",
    href: "/progress",
    nameAr: "تقدّمي",
    nameEn: "Progress",
    tagAr: "مستواك ونقاطك وحصيلتك الدراسية",
    tagEn: "Your level, points and study record",
    status: "live",
    featuresAr: ["المستوى والنقاط", "المعدل والبطاقات المتقنة", "دقائق التركيز وساعات الجدول", "الأدوات الأكثر استخداماً"],
    featuresEn: ["Level and points", "GPA and cards mastered", "Focus minutes and timetable hours", "Most-used tools"],
    icon: TrendingUp,
  },
  {
    key: "ai",
    href: "/ai",
    nameAr: "NEXUS AI",
    nameEn: "NEXUS AI",
    tagAr: "مساعد ذكي حقيقي يرد على أسئلتك",
    tagEn: "A real assistant that answers you now",
    status: "live",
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
  },
  {
    key: "academy",
    href: "/academy",
    nameAr: "الأكاديمية",
    nameEn: "Academy",
    tagAr: "بطاقات مراجعة من مادتك",
    tagEn: "Flashcards built from your own material",
    status: "live",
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
  },
  {
    key: "khulwa",
    href: "/khulwa",
    nameAr: "الخلوة",
    nameEn: "Al-Khalwa",
    tagAr: "غرفة دراسة هادئة: مؤقت يجمع نقاطاً، صوت خلفية، وملفاتك محفوظة",
    tagEn: "A quiet study room: a timer that earns points, background sound, your files kept",
    status: "live",
    featuresAr: [
      "مؤقت جلسات يجمع نقاطاً بحد يومي",
      "صوت خلفية يُولَّد داخل المتصفح",
      "ملخصاتك وامتحاناتك محفوظة على السيرفر",
      "رمز غرفة يفتح نفس الملفات من أي جهاز",
    ],
    featuresEn: [
      "A session timer that earns points, with a daily cap",
      "Background sound generated in the browser",
      "Your summaries and exams kept on the server",
      "A room code that opens the same files on any device",
    ],
    icon: BookOpen,
  },
  {
    key: "dev",
    href: "/dev",
    nameAr: "أدوات المطورين",
    nameEn: "Developer Tools",
    tagAr: "مختبر برمجي داخل متصفحك",
    tagEn: "A coding lab inside your browser",
    status: "live",
    featuresAr: [
      "تشغيل JavaScript في إطار معزول (الآن)",
      "معاينة HTML/CSS مباشرة (الآن)",
      "مختبر تعبيرات نمطية (الآن)",
      "تشغيل أساسيات Python 3 داخل المتصفح",
    ],
    featuresEn: [
      "JavaScript in an isolated sandbox (now)",
      "Live HTML/CSS preview (now)",
      "Regex tester (now)",
      "Run Python 3 basics in your browser",
    ],
    icon: Code2,
  },
  {
    key: "tools",
    href: "/tools",
    nameAr: "الأدوات",
    nameEn: "Tools",
    tagAr: "مكتبة الأدوات",
    tagEn: "The tool library",
    status: "live",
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
  },
  {
    key: "life",
    href: "/life",
    nameAr: "الحياة اليومية",
    nameEn: "Daily Life",
    tagAr: "مهام وملاحظات وتركيز",
    tagEn: "Tasks, notes and focus",
    status: "live",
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
  },
  {
    key: "vault",
    href: "/vault",
    nameAr: "المكتبة الشخصية",
    nameEn: "Personal Library",
    tagAr: "مكتبة ملفات على جهازك",
    tagEn: "A file library on your own device",
    status: "live",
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
  },
  {
    key: "shield",
    href: "/shield",
    nameAr: "الأمان والخصوصية",
    nameEn: "Security & Privacy",
    tagAr: "فحص الروابط وكلمات المرور قبل ما تضغط، داخل متصفحك",
    tagEn: "Link and password checks before you click, inside your browser",
    status: "live",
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
  },
  {
    key: "flow",
    href: "/flow",
    nameAr: "الربط الذكي",
    nameEn: "Smart Flow",
    tagAr: "اربط الخطوات ببعضها",
    tagEn: "Chain steps together",
    status: "live",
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
