# Bulk import (every exam other than JEE Main, JEE Advanced and NEET)

These scripts turn a question-bank export into site questions. The export itself, the checked question files and the pass/fail results are
not kept in this repository.

1. `bulk.py <export dir> <clean pack dir> <out dir>`: every row becomes a question object, in parts of 15,000 (`part001/questions.json`).
2. `QC_CONTENT=<part dir> QC_BASE=<running build> node scripts/qc.mjs --all`: checks each part (data, maths, a real phone-width render).
3. `import_bulk.py <this repo>`: takes the questions that passed, leaves out images, outside links, brand names, Hindi-only text and
   duplicates, files each one under an exam, subject and chapter, and writes `content/more/{exam}.json`, `content/catalog-more.json` and the
   light exam entries in `src/data/catalog.json`.
4. `final_report.py <bulk dir> <out dir>`: the pass/fail sheet and summary.
5. `node scripts/build-data.mjs` then builds the site data as usual.
