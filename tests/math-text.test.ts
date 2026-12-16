/**
 * Checks the math normalizer against the shapes the four providers actually
 * emit. Run: node --experimental-strip-types tests/math-text.test.ts
 */
import { toBlocks, splitInline, unicodeToLatex, normalizeDelimiters } from "../src/lib/ai/math-text.ts";

let failed = 0;
function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) {
    console.log(`ok   ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}`, detail === undefined ? "" : JSON.stringify(detail));
  }
}

const mathOf = (blocks: ReturnType<typeof toBlocks>) =>
  blocks.filter((block) => block.kind === "math").map((block) => (block as { tex: string }).tex);
const parasOf = (blocks: ReturnType<typeof toBlocks>) =>
  blocks.filter((block) => block.kind === "para").map((block) => (block as { text: string }).text);

// 1. gemini / gpt-oss inline delimiters
check("\\\\( \\\\) becomes inline math", normalizeDelimiters("قيمة \\(v_0\\) هنا") === "قيمة $v_0$ هنا");

// 2. display delimiters spanning lines
const display = toBlocks("قبل\n\\[\n\\int u\\,dv = uv - \\int v\\,du\n\\]\nبعد");
check("\\\\[ \\\\] becomes one display block", mathOf(display).length === 1, mathOf(display));
check("display tex keeps its body", mathOf(display)[0]?.includes("\\int u\\,dv") === true, mathOf(display));
check("text around display survives", parasOf(display).includes("قبل") && parasOf(display).includes("بعد"), parasOf(display));

// 3. $$ display
check("$$ becomes display", mathOf(toBlocks("$$W = Fd$$")).length === 1);

// 4. equation environment
check("equation env becomes display", mathOf(toBlocks("\\begin{equation}\nx = 1\n\\end{equation}")).length === 1);

// 5. plain-text unicode math
const plain = splitInline("الشغل W = F·d·cos θ ووحدته الجول");
check("bare equation is wrapped", plain.some((s) => s.kind === "math"), plain);
check("bare equation keeps arabic outside", plain.some((s) => s.kind === "text" && s.value.includes("ووحدته")), plain);

// 6. superscripts and units
check("superscript converts", unicodeToLatex("9.8 m/s²") === "9.8 m/s^{2}", unicodeToLatex("9.8 m/s²"));
check("half converts", unicodeToLatex("½mv²") === "\\tfrac{1}{2}mv^{2}", unicodeToLatex("½mv²"));
check("sqrt converts", unicodeToLatex("√2") === "\\sqrt{2}", unicodeToLatex("√2"));

// 7. English prose must not be swallowed
const prose = splitInline("The result is x = 5 for every case");
const proseMath = prose.filter((s) => s.kind === "math").map((s) => (s as { tex: string }).tex);
check(
  "english prose is not swallowed into math",
  proseMath.every((tex) => tex.length <= 12 && !/[A-Za-z]{3,}/.test(tex)),
  prose,
);

// 8. bullets keep their math
const bullets = toBlocks("- القدرة $P = \\dfrac{W}{t}$\n- الشغل $W_s = -\\tfrac12 kx^2$");
const list = bullets.find((block) => block.kind === "list");
check("list keeps two items", list?.kind === "list" && list.items.length === 2, list);

// 9. fenced code is never treated as math
const code = toBlocks("```js\nconst a = 1; // $$ not math $$\n```");
check("code fence stays code", code.length === 1 && code[0].kind === "code", code);

// 10. unclosed display math while streaming does not throw
const streaming = toBlocks("نص\n$$\\frac{a}{b}");
check("unclosed $$ does not throw", Array.isArray(streaming), streaming);

// 11. arabic text with a stray dollar is untouched
const money = splitInline("السعر 5$ فقط");
check("lone dollar is not math", money.every((s) => s.kind === "text"), money);

// 12. bold around math keeps both
const bold = splitInline("**الشغل $W = Fd$ ثابت**");
check("bold survives", bold.some((s) => s.kind === "markup" && s.style === "bold"), bold);

// 13. a bold run is never glued to the text beside it
const glued = splitInline("**نصيحة سريعة**: ابدأ");
check("bold keeps its own segment", glued.filter((s) => s.kind === "markup").length === 1, glued);

console.log(failed === 0 ? "\nall checks passed" : `\n${failed} check(s) failed`);
process.exit(failed === 0 ? 0 : 1);
