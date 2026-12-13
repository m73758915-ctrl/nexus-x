export type AngleMode = "deg" | "rad";

export type MathError =
  | "empty"
  | "syntax"
  | "divide-by-zero"
  | "domain"
  | "overflow"
  | "factorial"
  | "unknown";

export type MathResult = { ok: true; value: number } | { ok: false; error: MathError };

type Token =
  | { type: "num"; value: number }
  | { type: "op"; value: "+" | "-" | "*" | "/" | "^" | "%" | "!" }
  | { type: "mod" }
  | { type: "func"; value: string }
  | { type: "lparen" }
  | { type: "rparen" };

const FUNCTION_NAMES = new Set([
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "sinh",
  "cosh",
  "tanh",
  "log",
  "ln",
  "sqrt",
  "abs",
  "exp",
  "round",
  "floor",
  "ceil",
]);

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  "π": Math.PI,
  tau: Math.PI * 2,
  e: Math.E,
};

class ParseError extends Error {
  code: MathError;
  constructor(code: MathError) {
    super(code);
    this.code = code;
  }
}

function tokenize(raw: string, ans: number): Token[] {
  const source = raw
    .replace(/[×∗]/gu, "*")
    .replace(/[÷]/gu, "/")
    .replace(/[−–—]/gu, "-")
    .replace(/√/gu, "sqrt")
    .replace(/π/gu, "π");
  const tokens: Token[] = [];
  let index = 0;

  while (index < source.length) {
    const char = source[index];

    if (/\s/u.test(char)) {
      index += 1;
      continue;
    }

    if (/[0-9.]/u.test(char)) {
      const match = /^[0-9]*\.?[0-9]*(?:[eE][+-]?[0-9]+)?/u.exec(source.slice(index));
      const text = match?.[0] ?? "";
      if (!text || text === ".") throw new ParseError("syntax");
      const value = Number(text);
      if (!Number.isFinite(value)) throw new ParseError("syntax");
      tokens.push({ type: "num", value });
      index += text.length;
      continue;
    }

    if (/[a-zA-Z\u03C0]/u.test(char)) {
      const match = /^[a-zA-Z\u03C0]+/u.exec(source.slice(index));
      const word = (match?.[0] ?? "").toLowerCase();
      index += word.length;
      if (word === "mod") {
        tokens.push({ type: "mod" });
        continue;
      }
      if (word === "ans") {
        tokens.push({ type: "num", value: ans });
        continue;
      }
      if (FUNCTION_NAMES.has(word)) {
        tokens.push({ type: "func", value: word });
        continue;
      }
      if (word in CONSTANTS) {
        tokens.push({ type: "num", value: CONSTANTS[word] });
        continue;
      }
      throw new ParseError("unknown");
    }

    if (char === "(") {
      tokens.push({ type: "lparen" });
      index += 1;
      continue;
    }
    if (char === ")") {
      tokens.push({ type: "rparen" });
      index += 1;
      continue;
    }
    if (char === "+" || char === "-" || char === "*" || char === "/" || char === "^" || char === "%" || char === "!") {
      tokens.push({ type: "op", value: char });
      index += 1;
      continue;
    }

    throw new ParseError("syntax");
  }

  return tokens;
}

const toRadians = (value: number, mode: AngleMode) => (mode === "deg" ? (value * Math.PI) / 180 : value);
const fromRadians = (value: number, mode: AngleMode) => (mode === "deg" ? (value * 180) / Math.PI : value);

function factorial(value: number): number {
  if (!Number.isInteger(value) || value < 0) throw new ParseError("factorial");
  if (value > 170) throw new ParseError("overflow");
  let result = 1;
  for (let index = 2; index <= value; index += 1) result *= index;
  return result;
}

function applyFunction(name: string, value: number, mode: AngleMode): number {
  switch (name) {
    case "sin":
      return Math.sin(toRadians(value, mode));
    case "cos":
      return Math.cos(toRadians(value, mode));
    case "tan": {
      const radians = toRadians(value, mode);
      if (Math.abs(Math.cos(radians)) < 1e-12) throw new ParseError("domain");
      return Math.tan(radians);
    }
    case "asin":
      if (value < -1 || value > 1) throw new ParseError("domain");
      return fromRadians(Math.asin(value), mode);
    case "acos":
      if (value < -1 || value > 1) throw new ParseError("domain");
      return fromRadians(Math.acos(value), mode);
    case "atan":
      return fromRadians(Math.atan(value), mode);
    case "sinh":
      return Math.sinh(value);
    case "cosh":
      return Math.cosh(value);
    case "tanh":
      return Math.tanh(value);
    case "log":
      if (value <= 0) throw new ParseError("domain");
      return Math.log10(value);
    case "ln":
      if (value <= 0) throw new ParseError("domain");
      return Math.log(value);
    case "sqrt":
      if (value < 0) throw new ParseError("domain");
      return Math.sqrt(value);
    case "abs":
      return Math.abs(value);
    case "exp":
      return Math.exp(value);
    case "round":
      return Math.round(value);
    case "floor":
      return Math.floor(value);
    case "ceil":
      return Math.ceil(value);
    default:
      throw new ParseError("unknown");
  }
}

class Parser {
  private tokens: Token[];
  private position = 0;
  private mode: AngleMode;

  constructor(tokens: Token[], mode: AngleMode) {
    this.tokens = tokens;
    this.mode = mode;
  }

  private peek(): Token | undefined {
    return this.tokens[this.position];
  }

  private consume(): Token {
    const token = this.tokens[this.position];
    if (!token) throw new ParseError("syntax");
    this.position += 1;
    return token;
  }

  parse(): number {
    const value = this.expression();
    if (this.position !== this.tokens.length) throw new ParseError("syntax");
    return value;
  }

  private expression(): number {
    let value = this.term();
    for (;;) {
      const token = this.peek();
      if (token && token.type === "op" && (token.value === "+" || token.value === "-")) {
        this.consume();
        const right = this.term();
        value = token.value === "+" ? value + right : value - right;
        continue;
      }
      break;
    }
    return value;
  }

  private startsValue(token: Token | undefined): boolean {
    return Boolean(token && (token.type === "num" || token.type === "lparen" || token.type === "func"));
  }

  private term(): number {
    let value = this.unary();
    for (;;) {
      const token = this.peek();
      if (token && token.type === "op" && (token.value === "*" || token.value === "/")) {
        this.consume();
        const right = this.unary();
        if (token.value === "/") {
          if (right === 0) throw new ParseError("divide-by-zero");
          value /= right;
        } else {
          value *= right;
        }
        continue;
      }
      if (token && token.type === "mod") {
        this.consume();
        const right = this.unary();
        if (right === 0) throw new ParseError("divide-by-zero");
        value %= right;
        continue;
      }
      if (this.startsValue(token)) {
        // implicit multiplication: 2(3+4), 3π, 2sin(30)
        value *= this.unary();
        continue;
      }
      break;
    }
    return value;
  }

  private unary(): number {
    const token = this.peek();
    if (token && token.type === "op" && (token.value === "-" || token.value === "+")) {
      this.consume();
      const value = this.unary();
      return token.value === "-" ? -value : value;
    }
    return this.power();
  }

  private power(): number {
    const base = this.postfix();
    const token = this.peek();
    if (token && token.type === "op" && token.value === "^") {
      this.consume();
      const exponent = this.unary();
      const value = Math.pow(base, exponent);
      if (!Number.isFinite(value)) throw new ParseError("overflow");
      return value;
    }
    return base;
  }

  private postfix(): number {
    let value = this.primary();
    for (;;) {
      const token = this.peek();
      if (token && token.type === "op" && token.value === "!") {
        this.consume();
        value = factorial(value);
        continue;
      }
      if (token && token.type === "op" && token.value === "%") {
        this.consume();
        value /= 100;
        continue;
      }
      break;
    }
    return value;
  }

  private primary(): number {
    const token = this.consume();
    if (token.type === "num") return token.value;

    if (token.type === "func") {
      const next = this.peek();
      if (!next || next.type !== "lparen") throw new ParseError("syntax");
      this.consume();
      const argument = this.expression();
      const closing = this.consume();
      if (closing.type !== "rparen") throw new ParseError("syntax");
      return applyFunction(token.value, argument, this.mode);
    }

    if (token.type === "lparen") {
      const value = this.expression();
      const closing = this.consume();
      if (closing.type !== "rparen") throw new ParseError("syntax");
      return value;
    }

    throw new ParseError("syntax");
  }
}

export function evaluateExpression(raw: string, mode: AngleMode, ans = 0): MathResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "empty" };

  try {
    const tokens = tokenize(trimmed, ans);
    if (tokens.length === 0) return { ok: false, error: "empty" };
    const value = new Parser(tokens, mode).parse();
    if (Number.isNaN(value)) return { ok: false, error: "domain" };
    if (!Number.isFinite(value)) return { ok: false, error: "overflow" };
    return { ok: true, value };
  } catch (error) {
    if (error instanceof ParseError) return { ok: false, error: error.code };
    return { ok: false, error: "syntax" };
  }
}

/* ---------- percentages ---------- */

export function percentOf(percent: number, value: number): number {
  return (percent / 100) * value;
}

export function percentRatio(part: number, whole: number): number | null {
  if (whole === 0) return null;
  return (part / whole) * 100;
}

export function percentChange(from: number, to: number): number | null {
  if (from === 0) return null;
  return ((to - from) / Math.abs(from)) * 100;
}

export function percentAdjust(value: number, percent: number): number {
  return value * (1 + percent / 100);
}

/** Trims floating point noise without losing real precision. */
export function formatNumber(value: number, maxDecimals = 8): string {
  if (!Number.isFinite(value)) return "—";
  if (Number.isInteger(value)) return String(value);
  const rounded = Number(value.toFixed(maxDecimals));
  if (Math.abs(rounded) < 1e-9) return "0";
  return String(rounded);
}
