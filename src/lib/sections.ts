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
    tagAr: "مساعد ذكي حقيقي",
    tagEn: "A real AI assistant",
    status: "soon",
    phaseAr: "المرحلة 6",
    phaseEn: "Phase 6",
    featuresAr: [
      "محادثة ذكية ومحادثات متعددة",
      "رفع وتحليل ملفات PDF وWord",
      "تلخيص المستندات واستخراج المعلومات",
      "شرح الأكواد والمساعدة في البرمجة",
    ],
    featuresEn: [
      "Smart chat and multiple conversations",
      "PDF and Word upload and analysis",
      "Document summaries and extraction",
      "Code explanation and coding help",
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
    tagAr: "تعلّم وامتحانات",
    tagEn: "Study and exams",
    status: "soon",
    phaseAr: "المرحلة 7",
    phaseEn: "Phase 7",
    featuresAr: [
      "مواد دراسية وشباتر ووحدات",
      "ملخصات واختبارات تفاعلية",
      "بطاقات تعليمية Flashcards",
      "تتبع التقدم ومراجعة الأخطاء",
    ],
    featuresEn: [
      "Subjects, chapters and units",
      "Summaries and interactive quizzes",
      "Flashcards",
      "Progress tracking and mistake review",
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
    tagAr: "مختبر برمجي",
    tagEn: "A coding lab",
    status: "partial",
    phaseAr: "المرحلة 7",
    phaseEn: "Phase 7",
    featuresAr: [
      "محرر أكواد مع تلوين الصيغة",
      "تشغيل آمن ومعزول لـ JS و Python",
      "محرر JSON ومكتشف أخطاء",
      "شرح الأخطاء بالذكاء الاصطناعي (لاحقاً)",
    ],
    featuresEn: [
      "Code editor with syntax highlighting",
      "Safe, isolated JS and Python runs",
      "JSON editor and error detection",
      "AI error explanation (later)",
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
    tagAr: "إنتاجية شخصية",
    tagEn: "Personal productivity",
    status: "soon",
    phaseAr: "المرحلة 7",
    phaseEn: "Phase 7",
    featuresAr: [
      "مهام وتقويم وملاحظات",
      "مشاريع وأهداف",
      "مؤقت تركيز",
      "تتبع الإنجاز",
    ],
    featuresEn: [
      "Tasks, calendar and notes",
      "Projects and goals",
      "Focus timer",
      "Progress tracking",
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
    tagAr: "ملفاتك في مكان واحد",
    tagEn: "Your files in one place",
    status: "soon",
    phaseAr: "المرحلة 5",
    phaseEn: "Phase 5",
    featuresAr: [
      "رفع الملفات وتصنيفها في مجلدات",
      "بحث ومفضلة ومعاينة",
      "تنظيم المستندات",
      "مزامنة للحسابات المسجلة",
    ],
    featuresEn: [
      "Upload and organise files in folders",
      "Search, favourites and preview",
      "Document organisation",
      "Sync for signed-in accounts",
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
    tagAr: "اربط الأدوات ببعضها",
    tagEn: "Connect your tools",
    status: "soon",
    phaseAr: "المرحلة 8",
    phaseEn: "Phase 8",
    featuresAr: [
      "بناء سير عمل من خطوات متتالية",
      "ربط الأدوات الموجودة في المنصة",
      "تشغيل تلقائي للمهام المتكررة",
      "قابل للتوسع بعمليات جديدة",
    ],
    featuresEn: [
      "Build workflows from chained steps",
      "Connect the platform's own tools",
      "Automate repeated work",
      "Extensible with new operations",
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
