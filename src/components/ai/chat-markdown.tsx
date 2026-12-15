"use client";

import type { ReactNode } from "react";

/**
 * Renders the assistant's reply as text nodes only — no HTML from the model is
 * ever interpreted. Supports the inline formatting Gemini actually produces:
 * bold, italic, inline code, line breaks, bullet lists and numbered lists.
 */

const INLINE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_)/g;

function inlineNodes(text: string, key: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let index = 0;
  let match: RegExpExecArray | null;
  INLINE.lastIndex = 0;

  while ((match = INLINE.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const k = `${key}-${index}`;

    if (token.startsWith("`")) {
      nodes.push(
        <code
          key={k}
          dir="ltr"
          className="mx-0.5 rounded-md border border-line bg-main/[0.05] px-1 py-0.5 font-mono text-[12px] text-main"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**") || token.startsWith("__")) {
      nodes.push(
        <strong key={k} className="font-semibold text-main">
          {token.slice(2, -2)}
        </strong>,
      );
    } else {
      nodes.push(
        <em key={k} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    }

    last = match.index + token.length;
    index += 1;
  }

  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function ChatMarkdown({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let key = 0;

  const flushList = () => {
    if (!list) return;
    const items = list.items;
    const ordered = list.ordered;
    list = null;
    const className = "ms-4 flex list-outside flex-col gap-0.5 " + (ordered ? "list-decimal" : "list-disc");
    blocks.push(
      ordered ? (
        <ol key={`l${key++}`} className={className}>
          {items.map((item, i) => (
            <li key={i}>{inlineNodes(item, `l${key}-${i}`)}</li>
          ))}
        </ol>
      ) : (
        <ul key={`l${key++}`} className={className}>
          {items.map((item, i) => (
            <li key={i}>{inlineNodes(item, `l${key}-${i}`)}</li>
          ))}
        </ul>
      ),
    );
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/u, "");
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/u);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/u);
    const heading = line.match(/^\s*#{1,6}\s+(.*)$/u);

    if (bullet) {
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(bullet[1]);
      continue;
    }

    if (numbered) {
      if (!list || !list.ordered) {
        flushList();
        list = { ordered: true, items: [] };
      }
      list.items.push(numbered[1]);
      continue;
    }

    flushList();

    if (!line.trim()) {
      blocks.push(<div key={`s${key++}`} className="h-1.5" aria-hidden="true" />);
      continue;
    }

    if (heading) {
      blocks.push(
        <p key={`h${key++}`} className="font-semibold text-main">
          {inlineNodes(heading[1], `h${key}`)}
        </p>,
      );
      continue;
    }

    if (/^\s*(-{3,}|\*{3,})\s*$/u.test(line)) {
      blocks.push(<hr key={`r${key++}`} className="my-1 border-line" />);
      continue;
    }

    blocks.push(
      <p key={`p${key++}`} className="max-w-[68ch] whitespace-pre-wrap">
        {inlineNodes(line, `p${key}`)}
      </p>,
    );
  }

  flushList();

  return <div className="flex max-w-[68ch] flex-col gap-1">{blocks}</div>;
}
