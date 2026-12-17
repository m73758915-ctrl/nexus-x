"use client";

import { useMemo } from "react";
import katex from "katex";

/**
 * Renders a line that may carry math, for the session exam.
 *
 * The site already has a full markdown renderer for chat replies, but a question
 * stem is a single line: what it needs is `$...$` turned into a formula and
 * nothing else interpreted. So this splits on the delimiters and lets KaTeX
 * build the only HTML that reaches the DOM, with `trust: false`, exactly like
 * the chat renderer does — a model reply can never inject an element here.
 */
export function MathLine({ text, className }: { text: string; className?: string }) {
  const parts = useMemo(() => {
    const out: { math: boolean; value: string }[] = [];
    const pattern = /\$([^$]+)\$/g;
    let last = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      if (match.index > last) out.push({ math: false, value: text.slice(last, match.index) });
      out.push({ math: true, value: match[1] });
      last = match.index + match[0].length;
    }
    if (last < text.length) out.push({ math: false, value: text.slice(last) });
    return out;
  }, [text]);

  return (
    <span className={className}>
      {parts.map((part, index) =>
        part.math ? (
          <span
            key={index}
            // KaTeX output built from a formula it parsed itself, never from raw text.
            dangerouslySetInnerHTML={{
              __html: (() => {
                try {
                  return katex.renderToString(part.value, {
                    throwOnError: false,
                    strict: "ignore",
                    trust: false,
                    output: "htmlAndMathml",
                  });
                } catch {
                  return "";
                }
              })(),
            }}
          />
        ) : (
          <span key={index}>{part.value}</span>
        ),
      )}
    </span>
  );
}
