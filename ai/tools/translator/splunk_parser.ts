import z from "zod";

/**
 * A small, safe SPL parser that builds an AST for the "detection subset":
 * - Boolean logic: AND/OR/NOT, parentheses
 * - Comparisons: field=value, field="value"
 * - IN lists: field IN (a,b,"c")
 * - (Optional) capture simple pipeline: | regex field="..."
 *
 * Everything else is reported as "unsupported" but does not crash.
 */

export type SplNode =
  | { type: "AND"; left: SplNode; right: SplNode }
  | { type: "OR"; left: SplNode; right: SplNode }
  | { type: "NOT"; child: SplNode }
  | { type: "ATOM"; field: string; op: "=" | "!="; value: string }
  | { type: "IN"; field: string; op: "IN" | "NOT IN"; values: string[] }
  | { type: "RAW"; text: string };

export type SplParseResult = {
  ok: boolean;
  ast: SplNode | null;
  search: string;
  pipes: string[];
  regexConstraints: Array<{ field: string; pattern: string; negated: boolean }>;
  unsupported: string[];
  errors: string[];
};

const isWhitespace = (c: string) => c === " " || c === "\t" || c === "\n" || c === "\r";

// Token types for a tiny SPL search-expression lexer
type Tok =
  | { t: "LPAREN" }
  | { t: "RPAREN" }
  | { t: "AND" }
  | { t: "OR" }
  | { t: "NOT" }
  | { t: "IN" }
  | { t: "NEQ" } // !=
  | { t: "EQ" }  // =
  | { t: "COMMA" }
  | { t: "IDENT"; v: string }
  | { t: "STRING"; v: string }
  | { t: "EOF" };

function splitPipes(spl: string): { search: string; pipes: string[] } {
  // naive but robust: split on '|' not inside quotes
  let inQuotes = false;
  let buf = "";
  const parts: string[] = [];

  for (let i = 0; i < spl.length; i++) {
    const ch = spl[i];
    if (ch === '"' && spl[i - 1] !== "\\") inQuotes = !inQuotes;

    if (!inQuotes && ch === "|") {
      parts.push(buf.trim());
      buf = "";
    } else {
      buf += ch;
    }
  }
  parts.push(buf.trim());

  const [search, ...pipes] = parts;
  return { search: search ?? "", pipes };
}

function lexSearch(input: string): { tokens: Tok[]; errors: string[] } {
  const tokens: Tok[] = [];
  const errors: string[] = [];
  let i = 0;

  const peek = () => input[i] ?? "";
  const next = () => input[i++] ?? "";

  const readWhile = (pred: (c: string) => boolean) => {
    let s = "";
    while (i < input.length && pred(peek())) s += next();
    return s;
  };

  const readString = () => {
    // assumes current char is '"'
    let s = "";
    next(); // consume opening "
    while (i < input.length) {
      const ch = next();
      if (ch === '"' && input[i - 2] !== "\\") break;
      s += ch;
    }
    return s;
  };

  while (i < input.length) {
    const ch = peek();
    if (isWhitespace(ch)) {
      next();
      continue;
    }

    if (ch === "(") {
      next();
      tokens.push({ t: "LPAREN" });
      continue;
    }
    if (ch === ")") {
      next();
      tokens.push({ t: "RPAREN" });
      continue;
    }
    if (ch === ",") {
      next();
      tokens.push({ t: "COMMA" });
      continue;
    }

    if (ch === "!") {
      next();
      if (peek() === "=") {
        next();
        tokens.push({ t: "NEQ" });
      } else {
        errors.push(`Unexpected '!' at position ${i - 1}`);
      }
      continue;
    }

    if (ch === "=") {
      next();
      tokens.push({ t: "EQ" });
      continue;
    }

    if (ch === '"') {
      const str = readString();
      tokens.push({ t: "STRING", v: str });
      continue;
    }

    // identifiers / keywords (field names, bare values, operators like IN)
    const ident = readWhile((c) => !isWhitespace(c) && !["(", ")", ",", "=", '"'].includes(c));
    if (ident.length > 0) {
      const upper = ident.toUpperCase();
      if (upper === "AND") tokens.push({ t: "AND" });
      else if (upper === "OR") tokens.push({ t: "OR" });
      else if (upper === "NOT") tokens.push({ t: "NOT" });
      else if (upper === "IN") tokens.push({ t: "IN" });
      else tokens.push({ t: "IDENT", v: ident });
      continue;
    }

    errors.push(`Unexpected character '${ch}' at position ${i}`);
    next();
  }

  tokens.push({ t: "EOF" });
  return { tokens, errors };
}

// Recursive descent parser with precedence: NOT > AND > OR
class Parser {
  private pos = 0;
  constructor(private tokens: Tok[], private errors: string[]) {}

  private cur(): Tok {
    return this.tokens[this.pos]!;
  }
  private eat<T extends Tok["t"]>(t: T): Tok | null {
    if (this.cur().t === t) return this.tokens[this.pos++]!;
    return null;
  }
  private expect<T extends Tok["t"]>(t: T, msg: string): Tok | null {
    const tok = this.eat(t);
    if (!tok) this.errors.push(msg);
    return tok;
  }

  parseExpression(): SplNode {
    return this.parseOr();
  }

  private parseOr(): SplNode {
    let node = this.parseAnd();
    while (this.cur().t === "OR") {
      this.eat("OR");
      const right = this.parseAnd();
      node = { type: "OR", left: node, right };
    }
    return node;
  }

  private parseAnd(): SplNode {
    let node = this.parseNot();

    // In SPL search, whitespace often acts like AND.
    // We interpret explicit AND tokens, but ALSO handle implicit AND by seeing a new primary start.
    while (true) {
      if (this.cur().t === "AND") {
        this.eat("AND");
        const right = this.parseNot();
        node = { type: "AND", left: node, right };
        continue;
      }

      // implicit AND if next token begins a new term: ( NOT IDENT STRING
      const t = this.cur().t;
      if (t === "LPAREN" || t === "NOT" || t === "IDENT" || t === "STRING") {
        // BUT: stop if we're at end or a close paren or OR
        // (these are handled by outer levels)
        // If it's a STRING here, it likely means raw term. We'll treat as RAW term.
        const right = this.parseNot();
        node = { type: "AND", left: node, right };
        continue;
      }

      break;
    }

    return node;
  }

  private parseNot(): SplNode {
    if (this.cur().t === "NOT") {
      this.eat("NOT");
      return { type: "NOT", child: this.parseNot() };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): SplNode {
    if (this.cur().t === "LPAREN") {
      this.eat("LPAREN");
      const expr = this.parseExpression();
      this.expect("RPAREN", "Missing closing ')' in SPL search expression");
      return expr;
    }

    // Atom forms:
    //   field = value
    //   field != value
    //   field IN (v1, v2, ...)
    //   field NOT IN (...)
    // Also allow bare term as RAW
    const tok = this.cur();

    if (tok.t === "IDENT") {
      const field = tok.v;
      this.eat("IDENT");

      // handle: field NOT IN (...)
      if (this.cur().t === "NOT") {
        this.eat("NOT");
        if (this.cur().t === "IN") {
          this.eat("IN");
          const vals = this.parseInList();
          return { type: "IN", field, op: "NOT IN", values: vals };
        }
        // fallback
        return { type: "RAW", text: `${field} NOT ${this.readRawUntilBoundary()}`.trim() };
      }

      if (this.cur().t === "IN") {
        this.eat("IN");
        const vals = this.parseInList();
        return { type: "IN", field, op: "IN", values: vals };
      }

      if (this.cur().t === "EQ" || this.cur().t === "NEQ") {
        const opTok = this.cur().t;
        this.pos++;
        const value = this.parseValue();
        const op = opTok === "NEQ" ? "!=" : "=";
        return { type: "ATOM", field, op, value };
      }

      // No operator → treat as raw term
      return { type: "RAW", text: field };
    }

    if (tok.t === "STRING") {
      this.eat("STRING");
      // bare quoted term (rare) → RAW
      return { type: "RAW", text: `"${tok.v}"` };
    }

    // Unexpected primary
    this.errors.push(`Unexpected token ${tok.t} in SPL search expression`);
    this.pos++;
    return { type: "RAW", text: "" };
  }

  private parseValue(): string {
    const tok = this.cur();
    if (tok.t === "STRING") {
      this.eat("STRING");
      return tok.v;
    }
    if (tok.t === "IDENT") {
      this.eat("IDENT");
      return tok.v;
    }
    this.errors.push("Expected value after operator (= or !=)");
    return "";
  }

  private parseInList(): string[] {
    const vals: string[] = [];
    if (!this.eat("LPAREN")) {
      // allow IN without parentheses (uncommon) → parse single value
      vals.push(this.parseValue());
      return vals;
    }

    while (this.cur().t !== "RPAREN" && this.cur().t !== "EOF") {
      const tok = this.cur();
      if (tok.t === "COMMA") {
        this.eat("COMMA");
        continue;
      }
      if (tok.t === "STRING" || tok.t === "IDENT") {
        vals.push(this.parseValue());
        continue;
      }
      // unknown token inside list
      this.errors.push(`Unexpected token ${tok.t} inside IN(...) list`);
      this.pos++;
    }

    this.expect("RPAREN", "Missing closing ')' for IN(...) list");
    return vals;
  }

  private readRawUntilBoundary(): string {
    // best-effort: read a couple tokens to show in RAW
    const start = this.pos;
    while (this.cur().t !== "EOF" && this.cur().t !== "OR" && this.cur().t !== "RPAREN") {
      this.pos++;
    }
    const slice = this.tokens.slice(start, this.pos);
    return slice
      .map((t) => (t.t === "IDENT" ? t.v : t.t === "STRING" ? `"${t.v}"` : t.t))
      .join(" ");
  }
}

function extractRegexConstraints(pipes: string[]): {
  regexConstraints: Array<{ field: string; pattern: string; negated: boolean }>;
  unsupported: string[];
} {
  const regexConstraints: Array<{ field: string; pattern: string; negated: boolean }> = [];
  const unsupported: string[] = [];

  for (const p of pipes) {
    const cmd = p.trim();
    if (!cmd) continue;

    // Support: regex field="pattern"  OR regex field!="pattern"
    // (Splunk's regex command is: | regex <field>=<regex>)
    const m = cmd.match(/^regex\s+([A-Za-z0-9_.-]+)\s*([=!]=?)\s*"(.*)"\s*$/i);
    if (m) {
      const field = m[1];
      const op = m[2];
      const pattern = m[3];
      const negated = op.includes("!");
      regexConstraints.push({ field, pattern, negated });
      continue;
    }

    // Everything else: unsupported for now
    unsupported.push(cmd.split(/\s+/)[0] ?? cmd);
  }

  return { regexConstraints, unsupported };
}

export function parseSplunkSPL(spl: string): SplParseResult {
  const errors: string[] = [];
  const { search, pipes } = splitPipes(spl);

  const { regexConstraints, unsupported } = extractRegexConstraints(pipes);

  const { tokens, errors: lexErrors } = lexSearch(search);
  errors.push(...lexErrors);

  let ast: SplNode | null = null;
  if (tokens.length > 0) {
    const p = new Parser(tokens, errors);
    ast = p.parseExpression();
  }

  const ok = errors.length === 0;

  return {
    ok,
    ast,
    search,
    pipes,
    regexConstraints,
    unsupported,
    errors,
  };
}

// Zod schema for a LangChain tool
export const splunkParserSchema = z.object({
  spl: z.string().describe("Splunk SPL query to parse into a detection AST."),
});
