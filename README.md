# SSC VOCAB 2026 - Mock Hub

Open `index.html` (works by double-click too, no server needed) or upload the whole folder to GitHub Pages.

## Tests
2157 vocabulary PYQs (CGL, CPO, GD, Phase, Steno) -> 178 tests of about 25 questions.
| | Mixed Vocab Tests | Category Tests |
|---|---|---|
| Questions | all 9 categories mixed (fixed shuffle) | one category (Synonym, Antonym, One Word Substitution, Idioms & Phrases, Spelling, Fixed Preposition, Phrasal Verb, Homonym, Homophone) |
| Marks | +2 / -0.5 (from the JSON) | same |
| Time | 36 s per question (25 Q = 15 min) | same |

## Same as the SHEGAL CGL zip
Test engine (Save & Next, Mark for Review, palette, pause/resume, practice mode, bilingual, analysis, solutions, attempts history),
Saved questions page, Backup & Restore, same look and feel.

## New
* **IMP button** (green) next to Save during the test and in the solutions view. Palette shows a green flag for IMP and a yellow flag for Saved.
* **Important page** (`important.html`) works exactly like the Saved page. A question can be Saved, Important, or both.
* **Only IDs are stored.** Saved / Important keep just `{u: SUID, c: CUID, at}` per question (about 45 bytes). The question
  is read again from `data/vocab/<CODE>.js` when you open the page, so browser storage never fills up.
  SUID = serial over the whole JSON (`S2601`), CUID = serial inside the category (`S26SN01`).
* **Category-wise lists + TXT export.** On Saved / Important pick a category (and optionally an exam). `Download TXT` writes that
  category's questions (question, options, answer, solution) into a `.txt` file; `All categories` writes one file grouped category-wise.
* Backup & Restore also carries the Saved and Important lists.

## Updating the data
    python tools/build_data.py path/to/2026_Vocab.json
then bump `dataVersion` in `assets/config.js` so browsers drop the cache.

## Files
index.html (hub) | test.html (exam) | saved.html | important.html | assets/ | data/ (index.js + vocab/<CODE>.js) | tools/build_data.py
