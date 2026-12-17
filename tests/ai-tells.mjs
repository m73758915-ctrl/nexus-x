#!/usr/bin/env node
/**
 * AI-tell detector for the copy NEXUS X shows to people.
 *
 * It reads the source of the site's interface text (the dictionary, the
 * component copy blocks and the page files) and looks for the phrases that make
 * a page read as machine-written: inflated claims, hype words, emoji in
 * sentences, and exclamation marks. Em dashes are reported as warnings because
 * the site uses them on purpose as a separator ("المصطلح — التعريف").
 *
 * Exit code 1 means at least one error: do not publish.
 *
 *   node tests/ai-tells.mjs
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["src/lib/i18n", "src/components", "src/app"];

/** Phrases that make a sentence sound generated rather than written. */
const ERRORS = [
  // Arabic
  "ليس مجرد", "ليست مجرد", "ليس فقط", "نقلة نوعية", "حلول مبتكرة", "نسعى دائماً",
  "عالم من", "رحلتك نحو", "اكتشف قوة", "بكل سهولة", "بسلاسة تامة", "تمكين",
  "الجيل القادم", "لا تفوتك", "تجربة استثنائية", "خطوة واثقة", "شامل ومتكامل",
  "في عالم اليوم", "أطلق العنان", "بلا حدود",
  // English
  "not just", "delve", "seamless", "robust", "leverage", "empower", "elevate",
  "game-changer", "game changer", "cutting-edge", "unlock the", "in today's world",
  "revolutionize", "comprehensive", "holistic", "state-of-the-art", "effortlessly",
];

/** Hype emoji are fine in an icon component, not in a sentence. */
const HYPE_EMOJI = ["🚀", "✨", "🔥", "💡", "🎯", "🌟", "⚡"];

const files = [];
function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(tsx?|mjs)$/.test(entry)) files.push(full);
  }
}
for (const root of ROOTS) walk(root);

const problems = [];
const warnings = [];

for (const file of files) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, index) => {
    const lower = line.toLowerCase();
    for (const phrase of ERRORS) {
      if (lower.includes(phrase.toLowerCase())) {
        problems.push(`${file}:${index + 1}  phrase "${phrase}"`);
      }
    }
    for (const emoji of HYPE_EMOJI) {
      if (line.includes(emoji)) problems.push(`${file}:${index + 1}  emoji ${emoji}`);
    }
    // Exclamation marks inside an Arabic sentence are a hype tell; code and
    // English log lines are left alone.
    if (/[\u0600-\u06FF]/.test(line) && /!/.test(line) && !/!=|!==|!\w/.test(line)) {
      problems.push(`${file}:${index + 1}  exclamation mark in Arabic copy`);
    }
    if (line.includes("—") && /["'`].*—.*["'`]/.test(line)) {
      warnings.push(`${file}:${index + 1}  em dash inside copy`);
    }
  });
}

for (const warning of warnings) console.warn(`warn  ${warning}`);
for (const problem of problems) console.error(`ERROR ${problem}`);

console.log(
  `\n${files.length} files scanned · ${problems.length} errors · ${warnings.length} warnings`,
);
process.exitCode = problems.length > 0 ? 1 : 0;
