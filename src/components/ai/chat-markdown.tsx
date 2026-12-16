"use client";

import { useMemo, type ReactNode } from "react";
import katex from "katex";
import { splitInline, toBlocks, type Block } from "@/lib/ai/math-text";

/**
 * Renders an assistant reply. Text is never interpreted as HTML: the only
 * markup that reaches the DOM is the HTML KaTeX builds from a formula it
 * parsed itself, with `trust: false` so nothing in the reply can add a link,
 * a class or an attribute.
 *
 * Math arrives already normalized to `$...$` / `$$...$$` by math-text.ts, so
 * every provider looks the same here whatever delimiters it started with.
 */

function Math({ tex, display }: { tex: string; display: boolean }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: display,
        throwOnError: true,
        strict: "ignore",
        trust: false,
        output: "htmlAndMathml",
      });
    } catch {
      return null;
    }
  }, [tex, display]);

  if (!html) {
    // A formula KaTeX cannot parse is shown as it came, never dropped.
    return (
      <code dir="ltr" className="mx-0.5 rounded-md border border-line bg-main/[0.05] px-1 py-0.5 font-mono text-[12px] text-main">
        {tex}
      </code>
    );
  }

  return (
    <span
      dir="ltr"
      className={
        display
          ? "nx-math-display my-1 block text-center"
          : "nx-math-inline mx-0.5 inline-block max-w-full align-middle"
      }
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * A segment that did not parse as math is plain text, so any math markup left
 * in it is a broken delimiter from the model, never something to show. This is
 * the last line of defence for every reply, exam question, option and share
 * card: the person sees clean words, not a stray "$" or "\\frac".
 */
function plainText(value: string): string {
  return value
    .replace(/\\\(|\\\)|\\\[|\\\]/g, "")
    .replace(/\$+/g, "")
    .replace(/(^|[\s،؛:.!?])\\([a-zA-Z]+)(?=$|[\s،؛:.!?])/g, "$1$2");
}

function inlineNodes(text: string, key: string): ReactNode[] {
  return splitInline(text).map((segment, index) => {
    const k = `${key}-${index}`;
    if (segment.kind === "math") return <Math key={k} tex={segment.tex} display={false} />;

    if (segment.kind === "markup") {
      if (segment.style === "code") {
        return (
          <code key={k} dir="ltr" className="mx-0.5 rounded-md border border-line bg-main/[0.05] px-1 py-0.5 font-mono text-[12px] text-main">
            {segment.value}
          </code>
        );
      }
      if (segment.style === "bold") {
        return (
          <strong key={k} className="font-semibold text-main">
            {inlineNodes(segment.value, k)}
          </strong>
        );
      }
      return (
        <em key={k} className="italic">
          {inlineNodes(segment.value, k)}
        </em>
      );
    }

    return plainText(segment.value);
  });
}

function blockNode(block: Block, key: string): ReactNode {
  switch (block.kind) {
    case "math":
      return <Math key={key} tex={block.tex} display />;
    case "code":
      return (
        <pre
          key={key}
          dir="ltr"
          className="overflow-x-auto rounded-xl border border-line bg-main/[0.05] px-3 py-2 font-mono text-[12px] leading-relaxed text-main"
        >
          <code>{block.code}</code>
        </pre>
      );
    case "heading":
      return (
        <p key={key} className="font-semibold text-main">
          {inlineNodes(block.text, key)}
        </p>
      );
    case "rule":
      return <hr key={key} className="my-1 border-line" />;
    case "gap":
      return <div key={key} className="h-1.5" aria-hidden="true" />;
    case "list": {
      const className = "ms-4 flex list-outside flex-col gap-0.5 " + (block.ordered ? "list-decimal" : "list-disc");
      const items = block.items.map((item, index) => <li key={index}>{inlineNodes(item, `${key}-${index}`)}</li>);
      return block.ordered ? (
        <ol key={key} className={className} start={block.start && block.start > 1 ? block.start : undefined}>{items}</ol>
      ) : (
        <ul key={key} className={className}>{items}</ul>
      );
    }
    default:
      return (
        <p key={key} className="max-w-[68ch] whitespace-pre-wrap">
          {inlineNodes(block.text, key)}
        </p>
      );
  }
}

export function ChatMarkdown({ text }: { text: string }) {
  const blocks = useMemo(() => toBlocks(text), [text]);
  return <div className="flex max-w-[68ch] flex-col gap-1">{blocks.map((block, index) => blockNode(block, `b${index}`))}</div>;
}
