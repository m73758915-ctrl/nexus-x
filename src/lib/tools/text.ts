export interface TextStats {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  lines: number;
  sentences: number;
  paragraphs: number;
  readingSeconds: number;
  speakingSeconds: number;
}

const SENTENCE_SPLIT = /[.!?؟…]+(?:\s|$)/gu;

export function analyzeText(input: string): TextStats {
  const characters = Array.from(input).length;
  const charactersNoSpaces = Array.from(input.replace(/\s/gu, "")).length;
  const trimmed = input.trim();
  const words = trimmed ? trimmed.split(/\s+/u).filter(Boolean).length : 0;
  const lines = input === "" ? 0 : input.split(/\r\n|\r|\n/u).length;
  const sentences = trimmed
    ? trimmed.split(SENTENCE_SPLIT).filter((part) => part.trim().length > 0).length
    : 0;
  const paragraphs = trimmed ? trimmed.split(/(?:\r\n|\r|\n)\s*(?:\r\n|\r|\n)+/u).filter((p) => p.trim()).length : 0;

  return {
    characters,
    charactersNoSpaces,
    words,
    lines,
    sentences,
    paragraphs,
    readingSeconds: Math.round((words / 200) * 60),
    speakingSeconds: Math.round((words / 130) * 60),
  };
}

export type CaseMode =
  | "upper"
  | "lower"
  | "title"
  | "sentence"
  | "camel"
  | "pascal"
  | "snake"
  | "kebab"
  | "constant"
  | "alternating"
  | "inverse";

const WORD_BOUNDARY = /[^\p{L}\p{N}]+/u;

function splitWords(input: string): string[] {
  return input
    .trim()
    .split(WORD_BOUNDARY)
    .filter((word) => word.length > 0);
}

const capitalize = (word: string) =>
  word.length === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

export function convertCase(input: string, mode: CaseMode): string {
  switch (mode) {
    case "upper":
      return input.toUpperCase();
    case "lower":
      return input.toLowerCase();
    case "title":
      return input
        .split(/(\r\n|\r|\n)/u)
        .map((line) =>
          /^(\r\n|\r|\n)$/u.test(line) ? line : line.replace(/\p{L}[\p{L}\p{N}'’]*/gu, (word) => capitalize(word)),
        )
        .join("");
    case "sentence":
      return input
        .toLowerCase()
        .replace(/(^\s*\p{L})|([.!?؟…]\s*\p{L})/gu, (match) => match.toUpperCase());
    case "camel": {
      const words = splitWords(input).map((word) => word.toLowerCase());
      return words.map((word, index) => (index === 0 ? word : capitalize(word))).join("");
    }
    case "pascal":
      return splitWords(input)
        .map((word) => capitalize(word))
        .join("");
    case "snake":
      return splitWords(input)
        .map((word) => word.toLowerCase())
        .join("_");
    case "kebab":
      return splitWords(input)
        .map((word) => word.toLowerCase())
        .join("-");
    case "constant":
      return splitWords(input)
        .map((word) => word.toUpperCase())
        .join("_");
    case "alternating": {
      let letterIndex = 0;
      return Array.from(input)
        .map((char) => {
          if (!/\p{L}/u.test(char)) return char;
          const out = letterIndex % 2 === 0 ? char.toLowerCase() : char.toUpperCase();
          letterIndex += 1;
          return out;
        })
        .join("");
    }
    case "inverse":
      return Array.from(input)
        .map((char) => {
          const upper = char.toUpperCase();
          const lower = char.toLowerCase();
          if (upper === lower) return char;
          return char === upper ? lower : upper;
        })
        .join("");
    default:
      return input;
  }
}

export interface CleanOptions {
  collapseSpaces: boolean;
  trimLines: boolean;
  removeEmptyLines: boolean;
  joinLines: boolean;
  removeInvisible: boolean;
}

export const defaultCleanOptions: CleanOptions = {
  collapseSpaces: true,
  trimLines: true,
  removeEmptyLines: false,
  joinLines: false,
  removeInvisible: true,
};

export function cleanWhitespace(input: string, options: CleanOptions): string {
  let output = input;

  if (options.removeInvisible) {
    // zero-width space, ZWNJ/ZWJ, BOM, soft hyphen, and Arabic presentation noise
    output = output.replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00AD]/gu, "");
  }

  if (options.collapseSpaces) {
    output = output.replace(/[^\S\r\n]+/gu, " ");
  }

  if (options.joinLines) {
    output = output.replace(/\s*(?:\r\n|\r|\n)\s*/gu, " ");
  }

  if (options.trimLines) {
    output = output
      .split(/\r\n|\r|\n/u)
      .map((line) => line.trim())
      .join("\n");
  }

  if (options.removeEmptyLines) {
    output = output
      .split(/\r\n|\r|\n/u)
      .filter((line) => line.trim().length > 0)
      .join("\n");
  }

  return output;
}
