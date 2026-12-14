/**
 * A local, honest link check. It looks at the *shape* of a URL — the parts an
 * attacker cannot hide — and never claims to consult a threat database.
 */

export type Severity = "info" | "warn" | "high";

export interface Finding {
  id: string;
  severity: Severity;
}

export interface UrlAnalysis {
  ok: boolean;
  normalized: string;
  host: string;
  protocol: string;
  findings: Finding[];
  score: number;
  verdict: "clean" | "caution" | "danger";
}

const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
  "cutt.ly", "rb.gy", "shorturl.at", "tiny.cc", "rebrand.ly", "s.id",
]);

const RISKY_TLDS = new Set(["tk", "ml", "ga", "cf", "gq", "zip", "mov", "top", "work", "click", "loan"]);

const BAIT_WORDS = [
  "login", "signin", "verify", "secure", "account", "update", "wallet",
  "gift", "free", "bonus", "prize", "support", "confirm", "recovery",
];

const DANGEROUS_EXTENSIONS = [".exe", ".scr", ".bat", ".cmd", ".msi", ".apk", ".jar", ".vbs", ".js"];

function isIpv4(host: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/u.test(host);
}

export function analyzeUrl(raw: string): UrlAnalysis {
  const input = raw.trim();
  if (!input) {
    return { ok: false, normalized: "", host: "", protocol: "", findings: [], score: 0, verdict: "clean" };
  }

  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//iu.test(input) ? input : `https://${input}`;

  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, normalized: input, host: "", protocol: "", findings: [], score: 0, verdict: "clean" };
  }

  const findings: Finding[] = [];
  const host = url.hostname.toLowerCase();
  const labels = host.split(".");
  const tld = labels[labels.length - 1] ?? "";
  const path = url.pathname.toLowerCase();

  if (url.protocol === "http:") findings.push({ id: "no-tls", severity: "high" });
  if (isIpv4(host)) findings.push({ id: "ip-host", severity: "high" });
  if (url.username || url.password) findings.push({ id: "userinfo", severity: "high" });
  if (host.startsWith("xn--") || labels.some((label) => label.startsWith("xn--"))) {
    findings.push({ id: "punycode", severity: "high" });
  } else if (/[^\u0000-\u007F]/u.test(host)) {
    findings.push({ id: "non-ascii-host", severity: "high" });
  }
  if (SHORTENERS.has(host.replace(/^www\./u, ""))) findings.push({ id: "shortener", severity: "warn" });
  if (RISKY_TLDS.has(tld)) findings.push({ id: "risky-tld", severity: "warn" });
  if (labels.length >= 5) findings.push({ id: "many-subdomains", severity: "warn" });
  if (host.includes("-") && labels.length >= 3) findings.push({ id: "hyphenated-host", severity: "info" });
  if (BAIT_WORDS.some((word) => host.includes(word))) findings.push({ id: "bait-host", severity: "warn" });
  if (url.port && url.port !== "80" && url.port !== "443") findings.push({ id: "odd-port", severity: "warn" });
  if (input.length > 120) findings.push({ id: "long-url", severity: "info" });
  if (/%[0-9a-f]{2}%[0-9a-f]{2}%[0-9a-f]{2}/iu.test(url.pathname)) {
    findings.push({ id: "encoded-path", severity: "warn" });
  }
  if (DANGEROUS_EXTENSIONS.some((extension) => path.endsWith(extension))) {
    findings.push({ id: "dangerous-file", severity: "high" });
  }
  if (/\.[a-z0-9]{2,4}\.(exe|scr|bat|cmd)$/iu.test(path)) findings.push({ id: "double-extension", severity: "high" });
  if (url.search.length > 80) findings.push({ id: "long-query", severity: "info" });

  const score = findings.reduce(
    (total, finding) => total + (finding.severity === "high" ? 3 : finding.severity === "warn" ? 2 : 1),
    0,
  );

  const verdict: UrlAnalysis["verdict"] = findings.some((finding) => finding.severity === "high")
    ? "danger"
    : findings.some((finding) => finding.severity === "warn")
      ? "caution"
      : "clean";

  return {
    ok: true,
    normalized: url.href,
    host,
    protocol: url.protocol.replace(":", ""),
    findings,
    score,
    verdict,
  };
}
