# YesPYQ — front-end preview

Previous-year-question practice site. Static front-end (Vite + React + TypeScript), no backend. All content is invented sample data.

## Run it

```
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # type-check + production build in dist/
```

## Where things live

| Area | Files |
| --- | --- |
| Design tokens, components, motion | `src/styles.css`, `src/components/` (`motion.tsx` has CountUp, Reveal, Marquee, ScrollProgress) |
| Data module (the only place content comes from) | `src/data/` |
| Free PYQ library (home, exam, chapter, question, papers, search) | `src/pages/` |
| Free test (intro, player, result) | `src/pages/Test.tsx`, engine in `src/lib/test.ts` |
| Full test analysis (9 views) | `src/pages/analysis/` |
| Test series catalogue | `src/pages/series/` |
| Practice Room (logged-in shell, mocked login) | `src/pages/room/` |

## Plugging in real data

1. Replace `src/data/questions.json` with the question-bank export. The shape is documented in `src/data/types.ts` (`Question`). Empty year, shift, solution or correct option are all handled.
2. Replace `src/data/catalog.json` with the real exam → subject → unit → chapter tree.
3. Papers, chapter statistics, weightage, trends and search are all derived from those two files in `src/data/index.ts`; nothing else needs to change. To load from an API instead, make the functions in that file fetch.

`scripts/build-sample-data.mjs` regenerates the sample questions (`npm run data`).

## Mocked in this build

PDF downloads, video player, report submission, login, payments, and all analysis / test-series / Room data.
