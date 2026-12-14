import {
  Type,
  CaseSensitive,
  Eraser,
  Braces,
  Binary,
  Link2,
  Percent,
  Calculator,
  Ruler,
  ShieldCheck,
  GraduationCap,
  CalendarClock,
  CalendarDays,
  type LucideIcon,
} from "lucide-react";

export type ToolGroup = "text" | "dev" | "math" | "security";

export interface ToolDef {
  slug: string;
  group: ToolGroup;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  icon: LucideIcon;
  /** extra search terms, both languages */
  keywords: string[];
}

export const tools: ToolDef[] = [
  {
    slug: "word-counter",
    group: "text",
    titleAr: "عدّاد الكلمات والحروف",
    titleEn: "Word & Character Counter",
    descAr: "عدد الكلمات والحروف والأسطر والجمل وزمن القراءة، لحظياً.",
    descEn: "Words, characters, lines, sentences and reading time, live.",
    icon: Type,
    keywords: ["count", "words", "characters", "عد", "كلمات", "حروف", "أسطر"],
  },
  {
    slug: "case-converter",
    group: "text",
    titleAr: "محوّل حالة الأحرف",
    titleEn: "Case Converter",
    descAr: "كبير، صغير، عنوان، camelCase، snake_case وأكثر.",
    descEn: "UPPER, lower, Title, camelCase, snake_case and more.",
    icon: CaseSensitive,
    keywords: ["upper", "lower", "camel", "snake", "kebab", "case", "حالة", "أحرف"],
  },
  {
    slug: "whitespace-cleaner",
    group: "text",
    titleAr: "منظّف المسافات",
    titleEn: "Whitespace Cleaner",
    descAr: "يزيل المسافات الزائدة والأسطر الفارغة والمحارف الخفية.",
    descEn: "Removes extra spaces, blank lines and hidden characters.",
    icon: Eraser,
    keywords: ["trim", "spaces", "clean", "مسافات", "تنظيف", "أسطر"],
  },
  {
    slug: "json-formatter",
    group: "dev",
    titleAr: "منسّق ومحقّق JSON",
    titleEn: "JSON Formatter & Validator",
    descAr: "تنسيق وتصغير وترتيب المفاتيح، مع بيان موضع الخطأ بدقة.",
    descEn: "Format, minify and sort keys, with the exact error position.",
    icon: Braces,
    keywords: ["json", "format", "validate", "minify", "تنسيق", "تحقق"],
  },
  {
    slug: "base64",
    group: "dev",
    titleAr: "ترميز وفك Base64",
    titleEn: "Base64 Encoder & Decoder",
    descAr: "ترميز نصي كامل يدعم العربية والإيموجي، ونسخة آمنة للروابط.",
    descEn: "Full UTF-8 encoding for Arabic and emoji, plus URL-safe output.",
    icon: Binary,
    keywords: ["base64", "encode", "decode", "ترميز", "فك"],
  },
  {
    slug: "url-encoder",
    group: "dev",
    titleAr: "ترميز وفك الروابط",
    titleEn: "URL Encoder & Decoder",
    descAr: "encodeURIComponent أو encodeURI، مع فك آمن للروابط.",
    descEn: "encodeURIComponent or encodeURI, with safe decoding.",
    icon: Link2,
    keywords: ["url", "uri", "percent", "encode", "رابط", "ترميز"],
  },
  {
    slug: "percentage",
    group: "math",
    titleAr: "حاسبة النسب المئوية",
    titleEn: "Percentage Calculator",
    descAr: "كم يساوي 20٪ من 150؟ ونسبة الزيادة والنقصان بين رقمين.",
    descEn: "What is 20% of 150? And the change between two numbers.",
    icon: Percent,
    keywords: ["percent", "percentage", "نسبة", "مئوية", "زيادة", "نقصان"],
  },
  {
    slug: "exam-countdown",
    group: "math",
    titleAr: "عدّاد الاختبارات",
    titleEn: "Exam Countdown",
    descAr: "عدّاد حيّ بالأيام والساعات والدقائق لكل اختبار، مرتّب بالأقرب.",
    descEn: "A live days-hours-minutes countdown for each exam, nearest first.",
    icon: CalendarClock,
    keywords: ["exam", "countdown", "deadline", "timer", "اختبار", "عدّاد", "موعد", "امتحان"],
  },
  {
    slug: "study-timetable",
    group: "math",
    titleAr: "جدول المذاكرة الأسبوعي",
    titleEn: "Weekly Study Timetable",
    descAr: "حصصك على أيام الأسبوع، مع تمييز اليوم وتنبيه التقاطع ومجموع الساعات.",
    descEn: "Your week of study sessions, with today marked, overlap warnings and a weekly total.",
    icon: CalendarDays,
    keywords: ["timetable", "schedule", "week", "study", "جدول", "مذاكرة", "أسبوع", "حصص"],
  },
  {
    slug: "gpa-calculator",
    group: "math",
    titleAr: "حاسبة المعدل التراكمي",
    titleEn: "GPA Calculator",
    descAr: "معدل مرجّح بالساعات على سلّم 4.0 أو 5.0 أو 100، وقيم التقديرات قابلة للتعديل.",
    descEn: "A credit-weighted GPA on a 4.0, 5.0 or 100 scale, with editable grade values.",
    icon: GraduationCap,
    keywords: ["gpa", "grade", "average", "credits", "معدل", "تراكمي", "تقديرات", "ساعات"],
  },
  {
    slug: "scientific-calculator",
    group: "math",
    titleAr: "الحاسبة العلمية",
    titleEn: "Scientific Calculator",
    descAr: "دوال مثلثية ولوغاريتمات وجذور وأسس، بدرجات أو راديان.",
    descEn: "Trig, logs, roots and powers, in degrees or radians.",
    icon: Calculator,
    keywords: ["calculator", "scientific", "sin", "log", "حاسبة", "علمية", "جذر"],
  },
  {
    slug: "unit-converter",
    group: "math",
    titleAr: "محوّل الوحدات",
    titleEn: "Unit Converter",
    descAr: "الطول والوزن والمساحة والحجم ودرجة الحرارة.",
    descEn: "Length, weight, area, volume and temperature.",
    icon: Ruler,
    keywords: ["unit", "convert", "length", "weight", "temperature", "وحدات", "تحويل", "طول", "وزن", "حرارة"],
  },
  {
    slug: "password-strength",
    group: "security",
    titleAr: "فاحص قوة كلمة المرور",
    titleEn: "Password Strength Checker",
    descAr: "تحليل محلي بالكامل: لا تُرسل كلمة المرور إلى أي خادم.",
    descEn: "Fully local analysis: the password never leaves your browser.",
    icon: ShieldCheck,
    keywords: ["password", "strength", "security", "كلمة مرور", "قوة", "أمان"],
  },
];

export const toolBySlug = (slug: string): ToolDef | undefined =>
  tools.find((t) => t.slug === slug);

/**
 * Home quick-access order: the study tools first, because that is what a
 * student opens on a school night, then text, the rest of the maths, the
 * developer tools and security at the end. Base64 and the URL tool sit late in
 * their group on purpose: they are the least used of the set.
 */
const studyFirst = ["exam-countdown", "study-timetable", "gpa-calculator"];
const devLast = ["base64", "url-encoder"];
const groupRank: Record<ToolGroup, number> = { math: 1, text: 2, dev: 3, security: 4 };
const devRank = (slug: string) => (devLast.includes(slug) ? devLast.indexOf(slug) + 10 : 0);

export const quickAccessTools: ToolDef[] = [
  ...studyFirst
    .map((slug) => tools.find((tool) => tool.slug === slug))
    .filter((tool): tool is ToolDef => Boolean(tool)),
  ...tools
    .filter((tool) => !studyFirst.includes(tool.slug))
    .sort((a, b) => groupRank[a.group] - groupRank[b.group] || devRank(a.slug) - devRank(b.slug)),
];

export const toolTitle = (t: ToolDef, lang: "ar" | "en") =>
  lang === "ar" ? t.titleAr : t.titleEn;

export const toolDesc = (t: ToolDef, lang: "ar" | "en") =>
  lang === "ar" ? t.descAr : t.descEn;

export const groupLabels: Record<ToolGroup, { ar: string; en: string }> = {
  text: { ar: "أدوات النصوص", en: "Text tools" },
  dev: { ar: "أدوات المطوّرين", en: "Developer tools" },
  math: { ar: "الحاسبات والتحويل", en: "Calculators & conversion" },
  security: { ar: "الأمان", en: "Security" },
};
