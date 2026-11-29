/**
 * Small, safe calculator for the omnibox. A hand-written recursive-descent parser: no eval, no
 * Function constructor, bounded input length and nesting depth.
 *
 *   + - * / ^ ** mod ( ) , and postfix %  ("200*15%" = 30, "50+10%" = 55, like phone calculators)
 *   sqrt abs round floor ceil sin cos tan ln log exp min max, constants pi and e
 */

type Token =
  | { t: "num"; v: number }
  | { t: "id"; v: string }
  | { t: "op"; v: string };

interface Val {
  v: number;
  /** true only when the value is a bare "n%" so "a + n%" can mean "a + a*n/100" */
  pct: boolean;
}

const MAX_INPUT_LENGTH = 200;
const MAX_DEPTH = 40;

const FUNCS: Record<string, (...args: number[]) => number> = {
  sqrt: Math.sqrt,
  abs: Math.abs,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp,
  min: Math.min,
  max: Math.max,
};

const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E };

function tokenize(src: string): Token[] | null {
  const s = src
    .toLowerCase()
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/\*\*/g, "^")
    .replace(/(?<=[\d).])\s*x\s*(?=[\d(.])/g, "*");

  const tokens: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === " " || c === "\t") {
      i++;
      continue;
    }
    if (/[0-9.]/.test(c)) {
      const m = /^(?:\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (!m) return null;
      tokens.push({ t: "num", v: Number(m[0]) });
      i += m[0].length;
      continue;
    }
    if (/[a-z]/.test(c)) {
      const m = /^[a-z]+/.exec(s.slice(i));
      if (!m) return null;
      tokens.push({ t: "id", v: m[0] });
      i += m[0].length;
      continue;
    }
    if ("+-*/^%(),".includes(c)) {
      tokens.push({ t: "op", v: c });
      i++;
      continue;
    }
    return null;
  }
  return tokens;
}

class Parser {
  private pos = 0;
  private depth = 0;

  constructor(private readonly tokens: Token[]) {}

  parse(): number {
    const r = this.expr();
    if (this.pos !== this.tokens.length) throw new Error("unexpected token");
    return r.v;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private isOp(v: string): boolean {
    const t = this.peek();
    return t?.t === "op" && t.v === v;
  }

  private expr(): Val {
    let left = this.term();
    while (this.isOp("+") || this.isOp("-")) {
      const op = (this.tokens[this.pos++] as { v: string }).v;
      const right = this.term();
      const rv = right.pct ? left.v * right.v : right.v;
      left = { v: op === "+" ? left.v + rv : left.v - rv, pct: false };
    }
    return left;
  }

  private term(): Val {
    let left = this.unary();
    for (;;) {
      const t = this.peek();
      if (t?.t === "op" && (t.v === "*" || t.v === "/")) {
        this.pos++;
        const right = this.unary();
        left = { v: t.v === "*" ? left.v * right.v : left.v / right.v, pct: false };
      } else if (t?.t === "id" && t.v === "mod") {
        this.pos++;
        const right = this.unary();
        left = { v: left.v % right.v, pct: false };
      } else {
        return left;
      }
    }
  }

  private unary(): Val {
    if (this.isOp("-")) {
      this.pos++;
      return { v: -this.unary().v, pct: false };
    }
    if (this.isOp("+")) {
      this.pos++;
      return { v: this.unary().v, pct: false };
    }
    return this.power();
  }

  private power(): Val {
    const base = this.postfix();
    if (this.isOp("^")) {
      this.pos++;
      const exp = this.unary();
      return { v: base.v ** exp.v, pct: false };
    }
    return base;
  }

  private postfix(): Val {
    let r = this.primary();
    while (this.isOp("%")) {
      this.pos++;
      r = { v: r.v / 100, pct: true };
    }
    return r;
  }

  private primary(): Val {
    const t = this.tokens[this.pos++];
    if (!t) throw new Error("unexpected end");

    if (t.t === "num") return { v: t.v, pct: false };

    if (t.t === "id") {
      if (this.isOp("(")) {
        const fn = FUNCS[t.v];
        if (!fn) throw new Error(`unknown function ${t.v}`);
        this.pos++;
        const args: number[] = [this.nested(() => this.expr().v)];
        while (this.isOp(",")) {
          this.pos++;
          args.push(this.nested(() => this.expr().v));
        }
        if (!this.isOp(")")) throw new Error("missing )");
        this.pos++;
        return { v: fn(...args), pct: false };
      }
      if (t.v in CONSTS) return { v: CONSTS[t.v], pct: false };
      throw new Error(`unknown identifier ${t.v}`);
    }

    if (t.v === "(") {
      const inner = this.nested(() => this.expr());
      if (!this.isOp(")")) throw new Error("missing )");
      this.pos++;
      return { v: inner.v, pct: false };
    }
    throw new Error(`unexpected ${t.v}`);
  }

  private nested<T>(fn: () => T): T {
    if (++this.depth > MAX_DEPTH) throw new Error("too deep");
    try {
      return fn();
    } finally {
      this.depth--;
    }
  }
}

function hasMathSignal(tokens: Token[]): boolean {
  return tokens.some(
    (t, i) =>
      (t.t === "op" && ((t.v !== "-" && t.v !== "+" && t.v !== ",") || i > 0)) ||
      (t.t === "id" && (t.v in FUNCS || t.v === "mod")),
  );
}

/** Dates ("2026-11-30") and phone-like digit runs are not arithmetic worth interrupting a search for. */
function looksLikeDateOrPhone(input: string): boolean {
  const s = input.trim();
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) return true;
  if (/^\+?[\d\s-]+$/.test(s) && s.replace(/\D/g, "").length >= 9) return true;
  return false;
}

/** Evaluates `input` if it is a real arithmetic expression; otherwise returns null. */
export function tryCalculate(input: string): number | null {
  const src = input.trim();
  if (!src || src.length > MAX_INPUT_LENGTH || looksLikeDateOrPhone(src)) return null;
  const tokens = tokenize(src);
  if (!tokens || tokens.length === 0 || !hasMathSignal(tokens)) return null;
  try {
    const value = new Parser(tokens).parse();
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

export function formatCalcResult(n: number): { display: string; raw: string } {
  const rounded = Number(n.toPrecision(12));
  const raw = String(rounded);
  const abs = Math.abs(rounded);
  const display =
    abs >= 1e21 || (rounded !== 0 && abs < 1e-7)
      ? rounded.toExponential()
      : rounded.toLocaleString("id-ID", { maximumFractionDigits: 10 });
  return { display, raw };
}
