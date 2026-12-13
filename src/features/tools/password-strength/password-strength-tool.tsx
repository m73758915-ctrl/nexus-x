"use client";

import { useMemo, useState } from "react";
import { Check, Eye, EyeOff, Lock, X } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { ToolShell } from "@/components/ui/tool-shell";
import { analyzePassword, crackTimeKey, type PasswordCheckId } from "@/lib/tools/password";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    placeholder: "اكتب كلمة مرور لتجربتها…",
    show: "إظهار",
    hide: "إخفاء",
    score: "التقييم",
    levels: ["ضعيفة جداً", "ضعيفة", "متوسطة", "قوية", "قوية جداً"],
    entropy: "الإنتروبيا",
    bits: "بت",
    crack: "زمن التخمين التقديري",
    crackNote: "تقدير على أساس 10 مليار محاولة في الثانية (هجوم تخمين على تجزئة سريعة).",
    checks: "الفحوصات",
    checkLabels: {
      length: "8 محارف على الأقل",
      long: "14 محرفاً أو أكثر",
      lower: "حروف صغيرة",
      upper: "حروف كبيرة",
      digit: "أرقام",
      symbol: "رموز",
      unique: "محارف غير مكررة",
      "no-repeat": "بلا تكرار متتالٍ",
      "no-sequence": "بلا تسلسل معروف (123، abc، qwerty)",
      "not-common": "ليست من كلمات المرور الشائعة",
    } as Record<PasswordCheckId, string>,
    crackTimes: {
      instant: "فوراً",
      seconds: "ثوانٍ",
      minutes: "دقائق",
      hours: "ساعات",
      days: "أيام",
      months: "أشهر",
      years: "سنوات",
      centuries: "قرون",
      ages: "أعمار طويلة جداً",
    },
    privacy: "كل التحليل يجري في هذا المتصفح. كلمة المرور لا تُرسل إلى أي خادم ولا تُخزَّن، وتضيع لحظة إغلاق الصفحة.",
    commonWarning: "هذه من كلمات المرور الشائعة، وتُخمَّن أولاً في أي هجوم.",
    empty: "لا شيء بعد — اكتب كلمة مرور لبدء التحليل.",
  },
  en: {
    placeholder: "Type a password to test it…",
    show: "Show",
    hide: "Hide",
    score: "Score",
    levels: ["Very weak", "Weak", "Fair", "Strong", "Very strong"],
    entropy: "Entropy",
    bits: "bits",
    crack: "Estimated crack time",
    crackNote: "Estimated at 10 billion guesses per second (an offline attack on a fast hash).",
    checks: "Checks",
    checkLabels: {
      length: "At least 8 characters",
      long: "14 characters or more",
      lower: "Lowercase letters",
      upper: "Uppercase letters",
      digit: "Digits",
      symbol: "Symbols",
      unique: "Few repeated characters",
      "no-repeat": "No repeated runs",
      "no-sequence": "No known sequence (123, abc, qwerty)",
      "not-common": "Not a common password",
    } as Record<PasswordCheckId, string>,
    crackTimes: {
      instant: "instantly",
      seconds: "seconds",
      minutes: "minutes",
      hours: "hours",
      days: "days",
      months: "months",
      years: "years",
      centuries: "centuries",
      ages: "longer than civilizations",
    },
    privacy: "All analysis happens in this browser. The password is never sent to a server, never stored, and gone when you close the page.",
    commonWarning: "This is one of the common passwords, and gets guessed first in any attack.",
    empty: "Nothing yet — type a password to start the analysis.",
  },
};

const scoreColors = [
  "bg-danger",
  "bg-danger",
  "bg-warn",
  "bg-accent-2",
  "bg-ok",
];

export function PasswordStrengthTool() {
  const { lang, formatNumber } = useI18n();
  const L = text[lang];
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);

  const analysis = useMemo(() => analyzePassword(password), [password]);
  const hasInput = password.length > 0;

  return (
    <ToolShell slug="password-strength">
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
          <label className="mb-1.5 block text-[11.5px] font-medium text-muted" htmlFor="nx-password">
            {L.score}
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-soft" />
            <input
              id="nx-password"
              type={visible ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={L.placeholder}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              dir="ltr"
              className="nx-input ps-9 pe-10 font-mono"
            />
            <button
              type="button"
              onClick={() => setVisible((current) => !current)}
              aria-label={visible ? L.hide : L.show}
              className="absolute end-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-soft transition hover:text-main"
            >
              {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>

          <div className="mt-4 flex gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((index) => (
              <span
                key={index}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  hasInput && index <= analysis.score ? scoreColors[analysis.score] : "bg-main/[0.08]",
                )}
              />
            ))}
          </div>

          <div className="mt-2 flex items-baseline justify-between">
            <p className="text-sm font-semibold text-main">
              {hasInput ? L.levels[analysis.score] : L.empty}
            </p>
            {hasInput ? (
              <p className="tabular text-[11px] text-soft">
                {formatNumber(analysis.entropyBits)} {L.bits}
              </p>
            ) : null}
          </div>

          {hasInput ? (
            <div className="mt-3 rounded-xl border border-line bg-main/[0.02] p-3">
              <p className="text-[10.5px] text-soft">{L.crack}</p>
              <p className="mt-0.5 text-sm font-semibold text-main">
                {L.crackTimes[crackTimeKey(analysis.crackSeconds) as keyof typeof L.crackTimes]}
              </p>
              <p className="mt-1 text-[10px] leading-relaxed text-soft">{L.crackNote}</p>
            </div>
          ) : null}

          {hasInput && analysis.isCommon ? (
            <p className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[11px] text-danger">
              {L.commonWarning}
            </p>
          ) : null}

          <p className="mt-3 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-soft">
            <Lock className="mt-0.5 size-3 shrink-0 text-ok" />
            {L.privacy}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-soft">{L.checks}</p>
          <ul className="mt-3 flex flex-col gap-2">
            {analysis.checks.map((check) => (
              <li key={check.id} className="flex items-center gap-2 text-[12px]">
                <span
                  className={cn(
                    "grid size-4 shrink-0 place-items-center rounded-full",
                    check.passed ? "bg-ok/15 text-ok" : "bg-main/[0.06] text-soft",
                  )}
                >
                  {check.passed ? <Check className="size-3" /> : <X className="size-3" />}
                </span>
                <span className={check.passed ? "text-muted" : "text-soft"}>{L.checkLabels[check.id]}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </ToolShell>
  );
}
