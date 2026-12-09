// Run with: npm run verify  (Node 22.7+). Checks that every Avestan string maps fully to script and drills resolve.
import { ContentLibrary } from "../src/content/Library.ts";
import { AvestanScript } from "../src/core/Script.ts";
import { ALPHABET } from "../src/content/alphabet.ts";

const lib = new ContentLibrary();
let bad = 0;
const check = (label: string, text: string) => {
  if (!AvestanScript.covers(text)) { bad++; console.error("UNMAPPED", label, JSON.stringify(text), AvestanScript.tokens(text)); }
};
if (ALPHABET.length !== 54) { bad++; console.error("alphabet size", ALPHABET.length); }
lib.words.forEach((w) => check(w.id, w.av));
lib.sentences.forEach((s) => check(s.id, s.av));
lib.drills.forEach((d) => check(d.id, ContentLibrary.form(d).form));
const ids = [...lib.words.map((w) => w.id), ...lib.sentences.map((s) => s.id), ...lib.drills.map((d) => d.id)];
if (new Set(ids).size !== ids.length) { bad++; console.error("duplicate ids"); }
console.log(`levels ${lib.units.length} units, ${lib.lessons.length} lessons, ${lib.words.length} words, ${lib.sentences.length} sentences, ${lib.drills.length} drills`);
console.log("sample:", AvestanScript.toScript("ahurō mazdå"), AvestanScript.toScript("aṣ̌əm vohū vahištəm astī"));
if (bad) { console.error(`${bad} problem(s)`); process.exit(1); }
console.log("content ok");
