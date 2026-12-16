/**
 * Math-aware text normalization for NEXUS AI replies.
 *
 * Every provider writes math its own way: Gemini and gpt-oss mostly emit
 * `\( \)` and `\[ \]`, some models use `$$` or `\begin{equation}`, and a few
 * write math as plain text with unicode symbols (√, ², ½, ×). This module
 * turns all of that into one shape — `$...$` inline and `$$...$$` display —
 * and hands the renderer segments it can pass straight to KaTeX.
 *
 * Nothing here produces HTML. The renderer is the only place that does.
 */

export type Segment =
  | { kind: "text"; value: string }
  | { kind: "math"; tex: string; display: boolean }
  /** Bold, italic or inline code. `value` is the text inside the markers. */
  | { kind: "markup"; style: "bold" | "italic" | "code"; value: string };

export type Block =
  | { kind: "math"; tex: string }
  | { kind: "code"; lang: string; code: string }
  | { kind: "heading"; text: string }
  | { kind: "rule" }
  | { kind: "gap" }
  | { kind: "list"; ordered: boolean; items: string[]; start?: number }
  | { kind: "para"; text: string };

/* ------------------------------------------------------------------ */
/* unicode math → LaTeX                                                */
/* ------------------------------------------------------------------ */

const SUPERSCRIPTS: Record<string, string> = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-", "⁺": "+",
};
const SUBSCRIPTS: Record<string, string> = {
  "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9",
  "₋": "-", "₊": "+", "ₙ": "n", "ₓ": "x", "ₐ": "a", "ₑ": "e", "ᵢ": "i", "ⱼ": "j", "ₖ": "k", "ₘ": "m",
  "ₚ": "p", "ₛ": "s", "ₜ": "t",
};

const SYMBOLS: Record<string, string> = {
  "×": "\\times ", "÷": "\\div ", "·": "\\cdot ", "⋅": "\\cdot ", "−": "-", "–": "-",
  "±": "\\pm ", "∓": "\\mp ", "≤": "\\le ", "≥": "\\ge ", "≠": "\\ne ", "≈": "\\approx ",
  "≡": "\\equiv ", "∝": "\\propto ", "∞": "\\infty ", "∑": "\\sum ", "∏": "\\prod ",
  "∫": "\\int ", "∂": "\\partial ", "→": "\\to ", "←": "\\leftarrow ", "⇒": "\\Rightarrow ",
  "π": "\\pi ", "θ": "\\theta ", "Θ": "\\Theta ", "Δ": "\\Delta ", "δ": "\\delta ",
  "λ": "\\lambda ", "μ": "\\mu ", "ρ": "\\rho ", "σ": "\\sigma ", "Σ": "\\Sigma ",
  "τ": "\\tau ", "φ": "\\phi ", "ω": "\\omega ", "Ω": "\\Omega ", "α": "\\alpha ",
  "β": "\\beta ", "γ": "\\gamma ", "ε": "\\varepsilon ", "η": "\\eta ",
  "°": "^{\\circ}", "½": "\\tfrac{1}{2}", "¼": "\\tfrac{1}{4}", "¾": "\\tfrac{3}{4}",
};

/**
 * Math a model wrote as plain text loses its spacing in LaTeX, where a space
 * means nothing: "F d cos θ" would come out as one blob. Thin spaces keep the
 * words apart without pretending to be multiplication signs.
 */
function bareToLatex(tex: string): string {
  return unicodeToLatex(tex)
    .replace(/([A-Za-z])\s+(?=[A-Za-z\\])/g, "$1\\,")
    .replace(/\s{2,}/g, " ");
}

/** Converts unicode math inside an already-math string into LaTeX commands. */
export function unicodeToLatex(tex: string): string {
  let out = tex;
  out = out.replace(/√\s*([A-Za-z0-9.]+)/g, (_all, inner: string) => `\\sqrt{${inner}}`);
  out = out.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, (run) => `^{${[...run].map((ch) => SUPERSCRIPTS[ch] ?? "").join("")}}`);
  out = out.replace(/[₀₁₂₃₄₅₆₇₈₉₋₊ₙₓₐₑᵢⱼₖₘₚₛₜ]+/g, (run) => `_{${[...run].map((ch) => SUBSCRIPTS[ch] ?? "").join("")}}`);
  out = out.replace(/[×÷·⋅−–±∓≤≥≠≈≡∝∞∑∏∫∂→←⇒πθΘΔδλμρσΣτφωΩαβγεη°½¼¾]/g, (ch) => SYMBOLS[ch] ?? ch);
  return out;
}

/* ------------------------------------------------------------------ */
/* delimiters                                                          */
/* ------------------------------------------------------------------ */

/**
 * Rewrites the delimiters providers actually use into `$` / `$$`.
 * Order matters: `\[` before `\(` is irrelevant, but escaped dollars and
 * fenced code must survive, so fences are cut out first by the block parser
 * and this pass only ever sees prose.
 */
export function normalizeDelimiters(input: string): string {
  let out = input
    .replace(/\r\n?/g, "\n")
    .replace(/[\u200b\u200c\u200d\ufeff]/g, "")
    .replace(/\u00a0/g, " ");

  out = out
    .replace(/\\\[/g, () => "$$")
    .replace(/\\\]/g, () => "$$")
    .replace(/\\\(/g, () => "$")
    .replace(/\\\)/g, () => "$");

  out = out
    .replace(/\\begin\{(?:equation|displaymath|align|aligned|gather|multline)\*?\}/g, () => "$$")
    .replace(/\\end\{(?:equation|displaymath|align|aligned|gather|multline)\*?\}/g, () => "$$")
    .replace(/\\begin\{math\}/g, () => "$")
    .replace(/\\end\{math\}/g, () => "$");

  // `$$ $$` with stray spaces, and `$ $` wrapping nothing.
  out = out.replace(/\$\$\s*\$\$/g, "");
  return out;
}

/* ------------------------------------------------------------------ */
/* plain-text math                                                     */
/* ------------------------------------------------------------------ */

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const SUPER_SUB = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺₀₁₂₃₄₅₆₇₈₉₋₊ₙₓₐₑᵢⱼₖₘₚₛₜ]/;
const MATH_CHARS = /^[A-Za-z0-9\u0370-\u03FF\u2070-\u209F\u2190-\u22FF()[\]{}.^_+\-*/=<>|'"%°·×÷±√−,;:]+$/;
const OPERATOR = /[=≈≤≥≠∝→√±]/;
/** Multi-letter tokens that really are math. Any other word breaks the run. */
const MATH_WORDS = new Set([
  "sin", "cos", "tan", "cot", "sec", "csc", "log", "ln", "lg", "exp", "lim", "max", "min",
  "mod", "det", "dim", "arg", "gcd", "lcm", "dx", "dy", "dt", "dv", "du", "ds", "dr", "dA",
]);
const STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "of", "and", "or", "but", "if", "then",
  "to", "in", "on", "at", "by", "for", "from", "with", "as", "so", "we", "it", "this", "that",
  "these", "those", "use", "using", "let", "now", "here", "there", "when", "where", "which",
  "you", "your", "can", "will", "would", "should", "not", "no", "do", "does", "did", "has",
  "have", "get", "gets", "also", "than", "into", "each", "step", "example", "note", "since",
]);

/** A token may sit inside bare math if it is short, Latin/Greek, and symbol-ish. */
function isMathToken(token: string): boolean {
  if (!token || token.length > 24) return false;
  if (ARABIC.test(token)) return false;
  if (!MATH_CHARS.test(token)) return false;
  // A plain word is only math when it is a known function name.
  if (/^[A-Za-z]+$/.test(token) && !MATH_WORDS.has(token.toLowerCase())) {
    if (STOPWORDS.has(token.toLowerCase()) || token.length >= 3) return false;
  }
  return true;
}

/** True when the run reads as an equation rather than as a phrase. */
function looksLikeMath(run: string): boolean {
  if (run.length < 3) return false;
  if (!OPERATOR.test(run) && !SUPER_SUB.test(run)) return false;
  if (!/[0-9]/.test(run) && !/[A-Za-z\u0370-\u03FF]/.test(run)) return false;
  const words = run.split(/\s+/).filter((word) => /^[A-Za-z]{3,}$/.test(word) && !MATH_WORDS.has(word.toLowerCase()));
  if (words.length > 0) return false;
  const letters = run.replace(/[^A-Za-z]/g, "");
  if (letters.length > 24) return false;
  return true;
}

/**
 * Finds math a model wrote as plain text — `W = F·d·cos θ`, `m/s²`, `√2` —
 * and wraps it in `$...$`. Conservative on purpose: prose must never be
 * swallowed into a formula.
 */
export function wrapBareMath(text: string): Segment[] {
  const segments: Segment[] = [];
  // Arabic punctuation ends a run, so "W = F·d، ووحدته الجول" keeps its comma.
  const parts = text.split(/(\s+|[،؛])/u);
  let run: string[] = [];

  const flushRun = () => {
    const joined = run.join("").replace(/\s+$/u, "");
    const tail = run.join("").slice(joined.length);
    if (joined.trim() && looksLikeMath(joined.trim())) {
      segments.push({ kind: "math", tex: bareToLatex(joined.trim()), display: false });
      if (tail) segments.push({ kind: "text", value: tail });
    } else if (joined) {
      segments.push({ kind: "text", value: joined + tail });
    } else if (tail) {
      segments.push({ kind: "text", value: tail });
    }
    run = [];
  };

  for (const part of parts) {
    if (!part) continue;
    if (part === "،" || part === "؛" || isMathToken(part)) {
      if (part === "،" || part === "؛") {
        flushRun();
        segments.push({ kind: "text", value: part });
      } else {
        run.push(part);
      }
      continue;
    }
    if (/^\s+$/u.test(part) && run.length) {
      run.push(part);
      continue;
    }
    flushRun();
    segments.push({ kind: "text", value: part });
  }
  flushRun();

  return mergeText(segments);
}

function mergeText(segments: Segment[]): Segment[] {
  const out: Segment[] = [];
  for (const segment of segments) {
    const last = out[out.length - 1];
    if (segment.kind === "text" && last?.kind === "text") last.value += segment.value;
    else out.push(segment);
  }
  return out.filter((segment) => segment.kind !== "text" || segment.value !== "");
}

/* ------------------------------------------------------------------ */
/* inline                                                              */
/* ------------------------------------------------------------------ */

const INLINE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|\$[^$\n]+\$)/g;

/** Splits one paragraph into text and math; formatting is left to the renderer. */
export function splitInline(text: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  INLINE.lastIndex = 0;

  while ((match = INLINE.exec(text)) !== null) {
    if (match.index > last) segments.push(...wrapBareMath(text.slice(last, match.index)));
    const token = match[0];
    if (token.startsWith("$")) {
      segments.push({ kind: "math", tex: unicodeToLatex(token.slice(1, -1).trim()), display: false });
    } else if (token.startsWith("`")) {
      segments.push({ kind: "markup", style: "code", value: token.slice(1, -1) });
    } else if (token.startsWith("**") || token.startsWith("__")) {
      segments.push({ kind: "markup", style: "bold", value: token.slice(2, -2) });
    } else {
      segments.push({ kind: "markup", style: "italic", value: token.slice(1, -1) });
    }
    last = match.index + token.length;
  }
  if (last < text.length) segments.push(...wrapBareMath(text.slice(last)));
  return mergeText(segments);
}

/* ------------------------------------------------------------------ */
/* blocks                                                              */
/* ------------------------------------------------------------------ */

const FENCE = /^\s*```(\S*)\s*$/;

/**
 * Turns a whole reply into blocks. Display math is cut out first so a `$$`
 * block may span lines; everything else is line-oriented, the way chat
 * replies are actually written.
 */
export function toBlocks(input: string): Block[] {
  const normalized = normalizeDelimiters(input);
  const blocks: Block[] = [];

  // 1. Cut display math (and fenced code) out of the stream.
  const chunks: { kind: "text" | "math" | "code"; value: string; lang?: string }[] = [];
  let rest = normalized;
  let textBuffer = "";

  const pushText = () => {
    if (textBuffer) chunks.push({ kind: "text", value: textBuffer });
    textBuffer = "";
  };

  while (rest.length) {
    const fence = rest.match(/^[ \t]*```([^\n`]*)\n/);
    const display = rest.indexOf("$$");
    const fenceAt = fence ? rest.indexOf(fence[0]) : -1;

    if (fence && (display === -1 || fenceAt <= display)) {
      pushText();
      const lang = (fence[1] ?? "").trim();
      const after = rest.slice(fence[0].length);
      const close = after.search(/\n[ \t]*```/);
      if (close === -1) {
        chunks.push({ kind: "code", value: after.replace(/\s+$/, ""), lang });
        rest = "";
      } else {
        chunks.push({ kind: "code", value: after.slice(0, close), lang });
        rest = after.slice(close).replace(/^\n[ \t]*```[^\n]*\n?/, "");
      }
      continue;
    }

    if (display === -1) {
      textBuffer += rest;
      rest = "";
      break;
    }

    textBuffer += rest.slice(0, display);
    const after = rest.slice(display + 2);
    const close = after.indexOf("$$");
    if (close === -1) {
      // Unclosed (a reply still streaming): keep it as text until it closes.
      textBuffer += "$$" + after;
      rest = "";
      break;
    }
    const tex = after.slice(0, close).trim();
    pushText();
    if (tex) chunks.push({ kind: "math", value: tex });
    rest = after.slice(close + 2);
  }
  pushText();

  // 2. Line-oriented parse of each text chunk.
  for (const chunk of chunks) {
    if (chunk.kind === "math") {
      blocks.push({ kind: "math", tex: unicodeToLatex(chunk.value) });
      continue;
    }
    if (chunk.kind === "code") {
      blocks.push({ kind: "code", lang: chunk.lang ?? "", code: chunk.value });
      continue;
    }
    parseLines(chunk.value, blocks);
  }

  return blocks;
}

function parseLines(text: string, blocks: Block[]) {
  let list: { ordered: boolean; items: string[]; start?: number } | null = null;

  const flush = () => {
    if (!list) return;
    blocks.push({ kind: "list", ordered: list.ordered, items: list.items, start: list.start });
    list = null;
  };

  for (const raw of text.split("\n")) {
    const line = raw.replace(/\s+$/u, "");
    const bullet = line.match(/^\s*[-*•+]\s+(.*)$/u);
    const numbered = line.match(/^\s*(\d+)[.)]\s+(.*)$/u);
    const heading = line.match(/^\s*#{1,6}\s+(.*)$/u);

    if (bullet) {
      if (!list || list.ordered) { flush(); list = { ordered: false, items: [] }; }
      list.items.push(bullet[1]);
      continue;
    }
    if (numbered) {
      if (!list || !list.ordered) {
        flush();
        // A model that breaks its list with paragraphs still counts 1, 2, 3:
        // the number it wrote is kept, so a restart never renumbers the steps.
        list = { ordered: true, items: [], start: Number(numbered[1]) };
      }
      list.items.push(numbered[2]);
      continue;
    }
    flush();

    if (!line.trim()) { blocks.push({ kind: "gap" }); continue; }
    if (heading) { blocks.push({ kind: "heading", text: heading[1] }); continue; }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/u.test(line)) { blocks.push({ kind: "rule" }); continue; }
    blocks.push({ kind: "para", text: line });
  }
  flush();
}
