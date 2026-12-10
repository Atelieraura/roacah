// Run with: npm run speech  (Node 22.7+). Writes WAV previews of every letter and course form to ./speech-preview
import { mkdirSync, writeFileSync } from "node:fs";
import { ALPHABET } from "../src/content/alphabet.ts";
import { ContentLibrary } from "../src/content/Library.ts";
import { toWav } from "../src/speech/Klatt.ts";
import { PronunciationGuide } from "../src/speech/Phonology.ts";
import { SpeechEngine } from "../src/speech/SpeechEngine.ts";

const FS = 44100, dir = "speech-preview";
mkdirSync(dir, { recursive: true });
const safe = (s: string): string => s.normalize("NFD").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "x";
const lib = new ContentLibrary(), forms = new Set<string>();
lib.words.forEach((w) => forms.add(w.av)); lib.sentences.forEach((s) => forms.add(s.av));
const index: string[] = [];
ALPHABET.forEach((l, i) => {
  const name = `letter_${String(i).padStart(2, "0")}_${safe(l.t)}.wav`;
  writeFileSync(`${dir}/${name}`, toWav(SpeechEngine.letter(l.t, { sampleRate: FS }), FS));
  index.push(`${name}\t${l.t}\t${PronunciationGuide.letter(l.t).ipa}`);
});
[...forms].forEach((f, i) => {
  const name = `word_${String(i).padStart(3, "0")}_${safe(f)}.wav`;
  writeFileSync(`${dir}/${name}`, toWav(SpeechEngine.say(f, { sampleRate: FS }), FS));
  index.push(`${name}\t${f}\t${PronunciationGuide.ipa(f)}`);
});
writeFileSync(`${dir}/index.tsv`, index.join("\n") + "\n");
console.log(`${index.length} files in ${dir}/`);
