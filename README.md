# Raocah

Avestan for Persian speakers, from the alphabet to reading prayers. Mobile first PWA (React 19, TypeScript, Vite), light theme only, offline, installable on the iPhone home screen.

Live: https://atelieraura.github.io/raocah/

## Deploy

1. Create the repository `atelieraura/raocah` and push this folder to `main`.
2. Settings, Pages, Source: **GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` tests, builds and publishes on every push to `main`.

If you rename the repository, change `base` in `vite.config.ts` and the redirect in `public/404.html`.

## Develop

```
npm install
npm run dev        # local
npm run verify     # checks every Avestan string maps to script (Node 22.7+)
npm test           # vitest
npm run build
npm run icons      # regenerate favicon + PNG icons from scripts/logo-path.json (Pillow); scripts/trace-logo.py re-traces scripts/logo-source.png
```

## Architecture (all domain code is class based)

- `src/content`: alphabet (54 letters, U+10B00 to U+10B35) and the course in a compact text format. Add lessons in `course.ts`.
- `src/core`: `AvestanScript` (transliteration to script, folding), seeded `Rng`.
- `src/engine`: `ReviewScheduler` (Leitner spaced repetition), `DifficultyDirector` (dynamic difficulty, target 82% success) and `EloRating`, `SessionPlanner` (warm, build, peak, cool arc with interleaved review), `ExerciseFactory`, `PracticeSession`, `XpRules`, `StreakKeeper` (freezes), `BadgeBook`.
- `src/services`: `AppStore` (single source of truth, localStorage), `Router` (hash), `Feedback` (sound, haptics), `InstallHelper`.
- `src/speech`: the sound system. `PronunciationGuide` reads transliteration into IPA phonemes and syllables, `Articulator` turns phonemes into timed control tracks (coarticulation, stop closure/burst/aspiration, nasals, trill, pitch), `KlattSynth` is a Klatt 1980 style formant synthesiser written as plain sample DSP. `SpeechEngine` chains them; `AvestanVoice` caches the result as one AudioBuffer on the shared `AudioHub` context. `npm run speech` writes WAV previews.
- `src/ui`: class components; `View` base class subscribes to the store.

## Brand: Dawn Liturgy

The light theme of the Abyssal Liturgy system: bone paper `#f5f2ea`, ink `#14181b`, one cold diamond light `#5d7f9a`. Wordmark in Cormorant Garamond italic, Persian in Vazirmatn, transliteration in Noto Serif, script in Noto Sans Avestan. Logo: a half sun on the horizon with five rays.

## Content notes

Forms are limited to well attested Avestan. Have a specialist review before wide release. Transliteration follows the common Hoffmann style.
