import z from "zod";

/**
 * Simplified SPL parser for detection rules.
 * Extracts field comparisons, boolean logic, and basic pipe commands.
 */

export type SplNode =
  | { type: "AND"; left: SplNode; right: SplNode }
  | { type: "OR"; left: SplNode; right: SplNode }
  | { type: "NOT"; child: SplNode }
  | { type: "COMPARE"; field: string; op: string; value: string }
  | { type: "IN"; field: string; values: string[]; negated: boolean }
  | { type: "RAW"; text: string };

export type SplParseResult = {
  ok: boolean;
  ast: SplNode | null;
  search: string;
  pipes: string[];
  errors: string[];
};

// Split SPL into search and pipe commands (respecting quotes)
function splitPipes(spl: string): { search: string; pipes: string[] } {
  const parts: string[] = [];
  let current = "";
  let inQuotes = false;

  for (const char of spl) {
    if (char === '"') inQuotes = !inQuotes;
    if (char === "|" && !inQuotes) {
      parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current.trim());

  const [search = "", ...pipes] = parts;
  return { search, pipes };
}

// Tokenize search expression
function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let i = 0;

  while (i < input.length) {
    // Skip whitespace
    if (/\s/.test(input[i])) { i++; continue; }

    // Operators and parens
    if ("(),".includes(input[i])) {
      tokens.push(input[i++]);
      continue;
    }

    // != operator
    if (input[i] === "!" && input[i + 1] === "=") {
      tokens.push("!=");
      i += 2;
      continue;
    }

    // = operator
    if (input[i] === "=") {
      tokens.push("=");
      i++;
      continue;
    }

    // Quoted string
    if (input[i] === '"') {
      let str = "";
      i++; // skip opening quote
      while (i < input.length && input[i] !== '"') str += input[i++];
      i++; // skip closing quote
      tokens.push(`"${str}"`);
      continue;
    }

    // Identifier/keyword
    let word = "";
    while (i < input.length && !/[\s(),="!]/.test(input[i])) word += input[i++];
    if (word) tokens.push(word);
  }

  return tokens;
}

// Simple recursive descent parser
function parse(tokens: string[]): { ast: SplNode | null; errors: string[] } {
  let pos = 0;
  const errors: string[] = [];

  const peek = () => tokens[pos] ?? "";
  const consume = () => tokens[pos++] ?? "";
  const isKeyword = (t: string) => ["AND", "OR", "NOT", "IN"].includes(t.toUpperCase());

  function parseValue(token: string): string {
    return token.startsWith('"') ? token.slice(1, -1) : token;
  }

  function parseInList(): string[] {
    const values: string[] = [];
    if (peek() === "(") {
      consume(); // (
      while (peek() && peek() !== ")") {
        if (peek() === ",") { consume(); continue; }
        values.push(parseValue(consume()));
      }
      consume(); // )
    }
    return values;
  }

  function parsePrimary(): SplNode {
    // Parentheses
    if (peek() === "(") {
      consume();
      const expr = parseOr();
      if (peek() === ")") consume();
      return expr;
    }

    // NOT
    if (peek().toUpperCase() === "NOT") {
      consume();
      return { type: "NOT", child: parsePrimary() };
    }

    // Field comparison or IN
    const token = consume();
    if (!token || token === ")" || isKeyword(token)) {
      return { type: "RAW", text: token };
    }

    // field NOT IN (...)
    if (peek().toUpperCase() === "NOT" && tokens[pos + 1]?.toUpperCase() === "IN") {
      consume(); consume();
      return { type: "IN", field: token, values: parseInList(), negated: true };
    }

    // field IN (...)
    if (peek().toUpperCase() === "IN") {
      consume();
      return { type: "IN", field: token, values: parseInList(), negated: false };
    }

    // field = value or field != value
    if (peek() === "=" || peek() === "!=") {
      const op = consume();
      const value = parseValue(consume());
      return { type: "COMPARE", field: token, op, value };
    }

    // Bare term
    return { type: "RAW", text: token };
  }

  function parseAnd(): SplNode {
    let left = parsePrimary();

    while (pos < tokens.length) {
      const next = peek().toUpperCase();
      
      // Explicit AND
      if (next === "AND") {
        consume();
        left = { type: "AND", left, right: parsePrimary() };
        continue;
      }

      // Implicit AND (next token starts a new expression)
      if (next && next !== "OR" && next !== ")" && !isKeyword(next)) {
        left = { type: "AND", left, right: parsePrimary() };
        continue;
      }

      break;
    }

    return left;
  }

  function parseOr(): SplNode {
    let left = parseAnd();

    while (peek().toUpperCase() === "OR") {
      consume();
      left = { type: "OR", left, right: parseAnd() };
    }

    return left;
  }

  const ast = tokens.length > 0 ? parseOr() : null;
  return { ast, errors };
}

export function parseSplunkSPL(spl: string): SplParseResult {
  const { search, pipes } = splitPipes(spl);
  const tokens = tokenize(search);
  const { ast, errors } = parse(tokens);

  return {
    ok: errors.length === 0,
    ast,
    search,
    pipes,
    errors,
  };
}

// Zod schema for LangChain tool
export const splunkParserSchema = z.object({
  spl: z.string().describe("Splunk SPL query to parse into a detection AST."),
});
