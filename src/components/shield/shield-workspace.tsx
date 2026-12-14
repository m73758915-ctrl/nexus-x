"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Link2, Lock, MinusCircle, ShieldAlert, ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { analyzeUrl, type Severity } from "@/lib/shield/analyze-url";
import { cn } from "@/lib/utils/cn";

const text = {
  ar: {
    linkTitle: "فاحص الروابط",
    linkSub: "تحليل محلي لشكل الرابط قبل ما تفتحه.",
    placeholder: "الصق رابطاً… مثال: https://example.com/login",
    verdicts: {
      clean: "لا إشارات خطر في شكل هذا الرابط.",
      caution: "إشارات تستحق الحذر — افتحه فقط إذا كنت تتوقع هذا الرابط.",
      danger: "إشارات خطر عالية — لا تُدخل بياناتك في هذا الرابط.",
    },
    empty: "الصق رابطاً ليبدأ التحليل.",
    findingsTitle: "ما وجدناه",
    none: "لا شيء يستحق التنبيه.",
    score: "درجة الخطر",
    disclaimer:
      "هذا تحليل لشكل الرابط فقط، يجري داخل متصفحك. لا يستشير قاعدة بيانات تهديدات، ولا يضمن أن الرابط آمن أو خطير.",
    findings: {
      "no-tls": "الاتصال غير مشفّر (http): ما تكتبه يمكن اعتراضه.",
      "ip-host": "يستخدم عنوان IP بدل اسم نطاق — نادر في المواقع الحقيقية.",
      userinfo: "الرابط يخفي عنواناً حقيقياً قبل علامة @.",
      punycode: "اسم النطاق بصيغة punycode — قد يكون تشابهاً خبيثاً لحروف.",
      "non-ascii-host": "اسم النطاق فيه حروف غير لاتينية — تحقّق من التهجئة حرفاً حرفاً.",
      shortener: "مُقصّر روابط: الوجهة النهائية مخفية.",
      "risky-tld": "امتداد نطاق يُستخدم كثيراً في حملات خبيثة.",
      "many-subdomains": "عدد كبير من النطاقات الفرعية — أسلوب تمويه شائع.",
      "hyphenated-host": "اسم نطاق فيه شرطات — أسلوب تمويه شائع.",
      "bait-host": "اسم النطاق فيه كلمة إغراء (login / verify / free…).",
      "odd-port": "منفذ غير معتاد.",
      "long-url": "الرابط طويل جداً — يُستخدم لإخفاء الوجهة.",
      "encoded-path": "المسار فيه ترميز مزدوج — أسلوب إخفاء.",
      "dangerous-file": "ينتهي بملف تنفيذي — لا تفتحه.",
      "double-extension": "امتداد مزدوج (مثل pdf.exe) — خدعة معروفة.",
      "long-query": "سلسلة استعلام طويلة جداً.",
    } as Record<string, string>,
    passwordCard: "فاحص قوة كلمة المرور",
    passwordBody: "يعمل الآن بالكامل داخل متصفحك: تحليل محلي بلا إرسال ولا تخزين.",
    passwordCta: "افتح الفاحص",
    privacyTitle: "ما لا نجمعه عنك",
    privacy: [
      "لا حساب ولا تسجيل دخول في هذه المرحلة، فلا نخزّن اسماً ولا بريداً.",
      "كل الأدوات تعمل داخل متصفحك: ما تكتبه لا يصل إلى خادم.",
      "لا تتبّع ولا تحليلات ولا إعلانات في هذه النسخة.",
      "مفتاح الذكاء الاصطناعي يبقى على الخادم، ولا يُرسل إلى المتصفح.",
    ],
    missingTitle: "ما ليس موجوداً بعد، ولماذا",
    missing: [
      "فحص الروابط بقاعدة بيانات تهديدات (Google Safe Browsing) — يحتاج مفتاح API وموافقة الخدمة.",
      "إدارة الجلسات وسجل تسجيل الدخول — يحتاج حسابات (المرحلة 5).",
      "إدارة صلاحيات الملفات — يحتاج تخزيناً وملفات (المرحلة 5).",
    ],
  },
  en: {
    linkTitle: "Link checker",
    linkSub: "A local look at a link's shape before you open it.",
    placeholder: "Paste a link… e.g. https://example.com/login",
    verdicts: {
      clean: "No warning signs in this link's shape.",
      caution: "Warning signs — open it only if you expected this link.",
      danger: "High-risk signs — do not enter your details here.",
    },
    empty: "Paste a link to start the analysis.",
    findingsTitle: "What we found",
    none: "Nothing worth flagging.",
    score: "Risk score",
    disclaimer:
      "This only analyses the shape of the link, inside your browser. It does not consult a threat database and cannot guarantee a link is safe or dangerous.",
    findings: {
      "no-tls": "Unencrypted connection (http): what you type can be intercepted.",
      "ip-host": "Uses an IP address instead of a domain — rare on real sites.",
      userinfo: "Hides a real address before the @ sign.",
      punycode: "The domain is punycode — possibly a look-alike of real letters.",
      "non-ascii-host": "The domain has non-Latin letters — check the spelling letter by letter.",
      shortener: "Link shortener: the destination is hidden.",
      "risky-tld": "A domain extension often used in malicious campaigns.",
      "many-subdomains": "Many subdomains — a common disguise.",
      "hyphenated-host": "A hyphenated domain — a common disguise.",
      "bait-host": "The domain contains a bait word (login / verify / free…).",
      "odd-port": "Unusual port.",
      "long-url": "Very long URL — used to hide the destination.",
      "encoded-path": "Double-encoded path — a hiding technique.",
      "dangerous-file": "Ends in an executable file — do not open it.",
      "double-extension": "Double extension (like pdf.exe) — a known trick.",
      "long-query": "Very long query string.",
    } as Record<string, string>,
    passwordCard: "Password strength checker",
    passwordBody: "Works fully inside your browser: local analysis, nothing sent or stored.",
    passwordCta: "Open the checker",
    privacyTitle: "What we do not collect",
    privacy: [
      "No account and no sign-in at this stage, so no name or email is stored.",
      "Every tool runs in your browser: what you type never reaches a server.",
      "No tracking, no analytics, no ads in this build.",
      "The AI key stays on the server and is never sent to the browser.",
    ],
    missingTitle: "What is not built yet, and why",
    missing: [
      "Link checks against a threat database (Google Safe Browsing) — needs an API key and service approval.",
      "Session management and sign-in history — needs accounts (phase 5).",
      "File permission management — needs storage and files (phase 5).",
    ],
  },
};

const severityStyles: Record<Severity, string> = {
  high: "border-danger/30 bg-danger/10 text-danger",
  warn: "border-warn/30 bg-warn/10 text-warn",
  info: "border-line bg-main/[0.03] text-muted",
};

export function ShieldWorkspace() {
  const { lang } = useI18n();
  const L = text[lang];
  const [value, setValue] = useState("");
  const analysis = useMemo(() => analyzeUrl(value), [value]);

  const verdictStyle =
    analysis.verdict === "danger"
      ? "border-danger/30 bg-danger/10 text-danger"
      : analysis.verdict === "caution"
        ? "border-warn/30 bg-warn/10 text-warn"
        : "border-ok/30 bg-ok/10 text-ok";

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl sm:p-5">
        <div className="flex items-center gap-2">
          <Link2 className="size-4 text-accent" />
          <h2 className="text-[13px] font-semibold text-main">{L.linkTitle}</h2>
          <span className="text-[10.5px] text-soft">· {L.linkSub}</span>
        </div>

        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={L.placeholder}
          dir="ltr"
          spellCheck={false}
          className="nx-input mt-3 font-mono text-[12.5px]"
          aria-label={L.linkTitle}
        />

        {!value.trim() ? (
          <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-6 text-center text-[11.5px] text-soft">
            {L.empty}
          </p>
        ) : !analysis.ok ? (
          <p className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[11.5px] text-danger">
            {lang === "ar" ? "هذا ليس رابطاً صالحاً." : "That is not a valid link."}
          </p>
        ) : (
          <>
            <div className={cn("mt-3 flex items-start gap-2 rounded-xl border px-3 py-2.5", verdictStyle)}>
              {analysis.verdict === "clean" ? (
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              ) : analysis.verdict === "caution" ? (
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              ) : (
                <ShieldAlert className="mt-0.5 size-4 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-[12px] font-semibold">{L.verdicts[analysis.verdict]}</p>
                <p className="mt-0.5 break-all font-mono text-[10.5px] opacity-80" dir="ltr">
                  {analysis.host || analysis.normalized}
                </p>
              </div>
              <span className="tabular ms-auto shrink-0 rounded-md border border-current/30 px-1.5 py-0.5 text-[10px]">
                {L.score} {analysis.score}
              </span>
            </div>

            <p className="mt-3 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-soft">{L.findingsTitle}</p>
            {analysis.findings.length === 0 ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-muted">
                <Check className="size-3.5 text-ok" />
                {L.none}
              </p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {analysis.findings.map((finding) => (
                  <li
                    key={finding.id}
                    className={cn("rounded-lg border px-2.5 py-1.5 text-[11.5px] leading-relaxed", severityStyles[finding.severity])}
                  >
                    {L.findings[finding.id] ?? finding.id}
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-3 flex items-start gap-1.5 border-t border-line pt-2.5 text-[10px] leading-relaxed text-soft">
              <Lock className="mt-0.5 size-3 shrink-0" />
              {L.disclaimer}
            </p>
          </>
        )}
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/tools/password-strength"
          className="group rounded-2xl border border-ok/25 bg-ok/[0.06] p-4 transition hover:border-ok/40"
        >
          <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-main">
            <ShieldCheck className="size-4 text-ok" />
            {L.passwordCard}
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{L.passwordBody}</p>
          <p className="mt-2 text-[11px] font-medium text-ok">{L.passwordCta} →</p>
        </Link>

        <div className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
          <p className="text-[12.5px] font-semibold text-main">{L.privacyTitle}</p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {L.privacy.map((item) => (
              <li key={item} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
                <Check className="mt-0.5 size-3 shrink-0 text-ok" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-4 backdrop-blur-xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-soft">{L.missingTitle}</p>
        <ul className="mt-2 flex flex-col gap-1.5">
          {L.missing.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-soft">
              <MinusCircle className="mt-0.5 size-3.5 shrink-0" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
