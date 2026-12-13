export interface JsonIssue {
  message: string;
  line: number;
  column: number;
  position: number;
}

export type JsonResult =
  | { ok: true; output: string; keys: number; depth: number }
  | { ok: false; issue: JsonIssue };

function countKeys(value: unknown): number {
  if (Array.isArray(value)) return value.reduce<number>((sum, item) => sum + countKeys(item), 0);
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).reduce(
      (sum, [, item]) => sum + 1 + countKeys(item),
      0,
    );
  }
  return 0;
}

function depthOf(value: unknown): number {
  if (Array.isArray(value)) {
    return value.length === 0 ? 1 : 1 + Math.max(...value.map(depthOf));
  }
  if (value && typeof value === "object") {
    const entries = Object.values(value as Record<string, unknown>);
    return entries.length === 0 ? 1 : 1 + Math.max(...entries.map(depthOf));
  }
  return 0;
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === "object") {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortValue((value as Record<string, unknown>)[key]);
        return acc;
      }, {});
  }
  return value;
}

function positionFromMessage(message: string, source: string): number {
  const match = /position\s+(\d+)/iu.exec(message);
  if (match) return Number(match[1]);
  const lineMatch = /line\s+(\d+)\s+column\s+(\d+)/iu.exec(message);
  if (lineMatch) {
    const line = Number(lineMatch[1]);
    const column = Number(lineMatch[2]);
    const lines = source.split(/\r\n|\r|\n/u);
    let offset = 0;
    for (let index = 0; index < line - 1 && index < lines.length; index += 1) {
      offset += lines[index].length + 1;
    }
    return offset + column - 1;
  }
  return -1;
}

export function formatJson(
  source: string,
  options: { indent: number | "\t"; sortKeys: boolean; minify: boolean },
): JsonResult {
  const trimmed = source.trim();
  if (!trimmed) {
    return {
      ok: false,
      issue: { message: "empty", line: 1, column: 1, position: 0 },
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const position = positionFromMessage(message, trimmed);
    if (position >= 0) {
      const before = trimmed.slice(0, position);
      const line = before.split(/\r\n|\r|\n/u).length;
      const lastBreak = Math.max(before.lastIndexOf("\n"), before.lastIndexOf("\r"));
      const column = position - lastBreak;
      return { ok: false, issue: { message, line, column, position } };
    }
    return { ok: false, issue: { message, line: 1, column: 1, position: 0 } };
  }

  const value = options.sortKeys ? sortValue(parsed) : parsed;
  const output = options.minify
    ? JSON.stringify(value)
    : JSON.stringify(value, null, options.indent === "\t" ? "\t" : options.indent);

  return {
    ok: true,
    output,
    keys: countKeys(value),
    depth: depthOf(value),
  };
}
