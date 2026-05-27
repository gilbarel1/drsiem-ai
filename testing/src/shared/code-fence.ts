/**
 * Extracts the first fenced code block matching any of the given language tags.
 * Falls back to the first untagged ``` block if none tagged match.
 * Returns "" when no block is present.
 */
export function extractCodeFence(text: string, langs: string[]): string {
  for (const lang of langs) {
    const re = new RegExp("```" + lang + "\\s*\\n([\\s\\S]*?)```", "i");
    const m = text.match(re);
    if (m && m[1]) return m[1].trim();
  }
  const any = text.match(/```[a-z]*\s*\n([\s\S]*?)```/i);
  return any && any[1] ? any[1].trim() : "";
}
