# Embedded Mastery Hub

An interactive learning hub for single-board computers, microcontrollers and FPGAs, written for an experienced analog/mixed-signal engineer. One React codebase ships as a website and as an Android app (Capacitor).

## What is inside

| Module | Contents |
|---|---|
| Chapters | 58 chapters in 7 parts (A Foundations, B Buses, C Accessories, D MCUs, E SBCs, F FPGAs, G Capstones). Each has objectives, sections, key equations (KaTeX), an interactive lab, a quiz, library links and a "still to verify" box. |
| Interactives | 112 configs: parameter simulations, calculators, 3D boards (Three.js), step-by-step protocol walkthroughs with waveforms, drag-and-drop builders, code sandboxes and weighted decision matrices. |
| Code sandboxes | A JavaScript virtual board (GPIO, PWM, ADC capture, virtual time) running in a Web Worker; an RP2040/RP2350 PIO assembler and cycle emulator; a LUT INIT editor; an in-browser Yosys synthesis flow (YoWASP, loaded on demand). |
| Library | 163 datasheets, reference manuals, specifications, app notes and articles, with category/domain filters, licence badges, an "URL unverified" flag and per-document reading status. |
| Glossary | 87 terms with Leitner-box flashcards (1, 3, 7, 16 and 35 day spacing). |
| Progress | Eight milestones (M0 to M7) with exit artefacts, an editable Gantt timeline, the next item, and export/import of progress as JSON. A chapter is complete when its quiz is at least 80 % and one of its interactives has been opened. |

Dark and light themes, keyboard navigation, visible focus rings, 40 px minimum touch targets, labelled form controls and reduced-motion support are built in. Contrast was chosen for WCAG AA (black text on the yellow accent), but no formal audit has been run yet.

## Run it

```bash
npm ci
npm run dev        # http://localhost:5173
npm test           # 59 unit tests (formulas, PIO emulator, JTAG TAP, NVIC model, progress logic, content integrity)
npm run build      # typecheck + production build into dist/
```

### Android

```bash
npm run cap:sync               # build web and copy it into android/
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Needs JDK 17 and the Android SDK (Android Studio installs both). CI builds the same debug APK on every push and attaches it to the workflow run as `embedded-mastery-hub-debug-apk`. A release (Play Store) build needs your own signing key; none is stored in this repo.

### Icons

`assets/icon.svg` is the master (a violet gradient running white → violet → black). The Android launcher, adaptive and splash images under `android/app/src/main/res` and `public/icon-192.png` were rendered from it. If you change the SVG, re-render those PNGs.

## Hosting (free)

GitHub Pages does not serve private repositories on the free plan, so use one of these free tiers:

- **Cloudflare Pages** (wired into CI): create a Pages project named `embedded-mastery-hub`, then add repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Pushes to `main` deploy automatically. Without the secrets the deploy job does nothing.
- **Vercel**: import the repo, framework "Vite", output `dist`.

The app uses hash routing and relative asset paths, so any static host works with no rewrite rules.

## Costs

| Item | Cost |
|---|---|
| Hosting (Cloudflare Pages or Vercel free tier) | $0 |
| CI (GitHub Actions on a private repo: 2,000 free minutes/month on GitHub Free) | $0 at typical use; an Android build takes several minutes |
| Backend | none; progress lives in the browser's localStorage |
| Custom domain (optional) | roughly $10 to $15 per year |
| Google Play listing (optional) | $25 one-time developer fee |

## Honest status

Done: everything listed above, tested by unit tests and a browser smoke test that opens all 130 interactive panels across the 58 chapters with no runtime errors.

Stubbed or limited:

- **Facts to verify.** The outline flagged 41 facts from secondary sources or memory (some prices, release dates, sleep currents, a few document numbers). The affected chapters show a "Still to verify" box, and library entries carry "URL unverified" where the link was not fetched during research.
- **Yosys in the browser** loads about 80 MB from jsDelivr the first time and needs internet. It was verified in Node, not yet in a phone browser.
- **The code sandbox** is a teaching model of a board (virtual GPIO/PWM/ADC), not an instruction-accurate MCU emulator. The PIO emulator covers a subset of the instruction set (jmp, set, mov, out, pull, nop, side-set, delays, wrap, autopull).
- **The NVIC timeline** uses nominal 12-cycle entry and 6-cycle tail-chain latencies; check your core's TRM.
- **3D boards** are schematic, procedural models, not CAD-accurate.
- **Documents are link-only.** Most vendor PDFs may not be re-hosted. Only the Raspberry Pi HAT+ spec (CC BY-ND 4.0) is confirmed redistributable.
- **Multi-user** is not built. The planned path is Supabase (free tier) for auth plus a progress table with row-level security; until then, use Progress > Export/Import to move between web and Android.

## Project layout

```
src/content/        chapters (partA..partG), library, glossary, milestones, types
src/interactives/   engines, specs per part, custom components, 3D, sandboxes, registry
src/lib/            formulas (pure, tested), PIO emulator, progress logic and store
src/pages/          Home, Part, Chapter, Library, Glossary, Progress, Search
src/__tests__/      vitest suites
android/            Capacitor Android project
assets/             icon sources
```
