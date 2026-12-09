import { ALPHABET } from "../content/alphabet.ts";

/** Converts scholarly transliteration into Avestan script and folds it for forgiving comparison. */
export class AvestanScript {
  private static readonly table = new Map<string, string>(ALPHABET.map((l) => [l.t, l.glyph]));
  private static readonly keys = [...AvestanScript.table.keys()].sort((a, b) => b.length - a.length);

  static norm(s: string): string { return s.normalize("NFC").trim().toLowerCase(); }

  /** Greedy longest match tokens. Unknown characters come back as single tokens. */
  static tokens(word: string): string[] {
    const s = word.normalize("NFC");
    const out: string[] = [];
    for (let i = 0; i < s.length; ) {
      const k = AvestanScript.keys.find((key) => s.startsWith(key, i));
      if (k) { out.push(k); i += k.length; } else { out.push(s[i] as string); i += 1; }
    }
    return out;
  }

  /** True when every character of a word maps to a letter (hyphens are ignored). */
  static covers(text: string): boolean {
    return text.split(/\s+/).filter(Boolean).every((w) => AvestanScript.tokens(w).every((t) => t === "-" || AvestanScript.table.has(t)));
  }

  static toScript(text: string): string {
    return text.split(/\s+/).filter(Boolean)
      .map((w) => AvestanScript.tokens(w).map((t) => AvestanScript.table.get(t) ?? "").join(""))
      .join("\u002E");
  }

  /** Strips diacritics and spells Greek letters in Latin so a keyboard answer can be judged "near". */
  static fold(s: string): string {
    const map: Record<string, string> = { "\u03B8": "th", "\u03B4": "dh", "\u03B3": "gh", "\u014B": "ng", "\u0259": "e", "\u03B2": "b", "\u1D5B": "v", "\u00E5": "a" };
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u03B8\u03B4\u03B3\u014B\u0259\u03B2\u1D5B\u00E5]/g, (c) => map[c] ?? c).toLowerCase().replace(/[^a-z\s]/g, "").trim();
  }

  static distance(a: string, b: string): number {
    const m = a.length, n = b.length;
    const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array<number>(n).fill(0)]);
    for (let j = 1; j <= n; j++) (d[0] as number[])[j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      (d[i] as number[])[j] = Math.min((d[i - 1] as number[])[j] as number + 1, (d[i] as number[])[j - 1] as number + 1, (d[i - 1] as number[])[j - 1] as number + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return (d[m] as number[])[n] as number;
  }
}
