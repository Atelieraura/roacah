export interface Segment { t: string; lat: boolean }

/**
 * Persian text helpers. Digits inside Persian prose are shown as Persian digits; technical codes such as U+10B00 or
 * the level codes A1 and B2 stay Latin. Latin runs (transliteration, codes) are found here so the UI can isolate them
 * from the surrounding right to left text, which prevents scrambled punctuation and misplaced hyphens.
 */
export class Fa {
  private static readonly DIGITS = "۰۱۲۳۴۵۶۷۸۹";
  private static readonly L = "A-Za-z\\u00C0-\\u024F\\u0250-\\u02FF\\u0300-\\u036F\\u0370-\\u03FF\\u1D00-\\u1DBF\\u1E00-\\u1EFF";
  private static readonly TOKEN = `-?[${Fa.L}][${Fa.L}0-9+\\-]*`;
  private static readonly RUN = new RegExp(`${Fa.TOKEN}(?: (?:[~=+] )?${Fa.TOKEN})*`, "g");

  static n(v: number | string): string { return String(v).replace(/\d/g, (d) => Fa.DIGITS[Number(d)] as string); }
  static pct(ratio: number): string { return `${Fa.n(Math.round(ratio * 100))}٪`; }

  /** True for codes that should not be set in the italic transliteration face. */
  static isCode(run: string): boolean { return /^(?:[A-C][0-2]|U\+[0-9A-F]+)$/.test(run); }

  static segments(text: string): Segment[] {
    const out: Segment[] = [];
    let last = 0;
    for (const m of text.matchAll(new RegExp(Fa.RUN.source, "g"))) {
      const i = m.index ?? 0;
      if (i > last) out.push({ t: text.slice(last, i), lat: false });
      out.push({ t: m[0], lat: true });
      last = i + m[0].length;
    }
    if (last < text.length) out.push({ t: text.slice(last), lat: false });
    return out;
  }
}
