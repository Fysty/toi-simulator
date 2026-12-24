# Refactor plan

Status: in progress on branch `refactor`. Done: steps 0–4.

The game grew fast through many `/fix-issues` rounds. Each one was verified,
but code went wherever the change was easiest, so a few files now carry most
of the weight:

| File | Lines | What's in it |
|---|---|---|
| `src/core/contestSession.js` | 1058 | Tuning, subtask-set costs, topic beliefs, old-save normalizing, the actions, the judge, the greedy policy, sessions (days, rounds), player views, review, ranking glue |
| `src/ui/app.js` | 718 | Save/prefs storage, every non-contest screen, the history screen and chart, the help panel, click dispatch, keyboard handling |
| `src/core/game.js` | 654 | The week loop, scheduled events, contest orchestration, staged rounds, the pending-contest API, TOI selection glue, results |
| `scripts/smoke-ui.mjs` | 614 | One script with five phases; the DOM stub and helpers are copied per phase |
| `src/core/history.js` | 463 | Recording (used by game.js) *and* all text formatting (verdict lines, topic names, selection lines, text export) |

## Problems worth fixing

1. **Circular import.** `contest.js` imports `simulateRun` from
   `contestSession.js`, which imports half of `contest.js`. It works because
   of ESM hoisting, but it breaks easily (a top-level call in either file
   during load is enough).
2. **contestSession.js does everything.** The contest rules, the AI policy,
   what the player is allowed to see, and save migration are all in one file,
   so every contest change touches it (each of the last four rounds did).
3. **Old-save handling is scattered.** `SAVE_VERSION` is still `1` although
   the state shape has changed many times. Instead, there are about 50
   ad-hoc fallbacks (`normalizeRun`, `normalizeSession`, `?? []`, "old saves
   without the flag…") spread over contestSession, game, history, selection
   and the UI.
4. **Text and i18n are spread out.** `tr`, `L` and `esc` live in app.js and
   get passed around as an `h` bag. history.js has its own copy, and contest
   text formatting lives in history.js because the text export needed it.
5. **`src/data` isn't only data.** `hooks.js` (camp social life, cuts, 國培
   learning, the comeback boost), `customEvents.js` and `events.js` contain
   game logic and import from `core/`, and `contests.js` imports
   `hasQual`. Data → core → data is a layering loop.
6. **game.js mixes the week loop with contest plumbing.** Staged rounds,
   pending sessions, 決選 announcement and applying results are about 350
   lines of game.js.
7. **app.js uses module-level mutable globals** (`state`, `plan`, `prefs`,
   `selectedBg`, `showHelp`, the history flag, …) and string-building
   screens. Each screen added more globals.
8. **Small duplication:** `sigmoid` ×2, `round2`/`r1`/`r2` ×4, `sum` ×2, and
   the smoke test's stub and `reload` helpers ×4. Tests re-implement "play
   a seeded game to week N" several times (`rounds`, `flow`, `content`,
   `history`).
9. **Dead weight:** `simulateRunLegacy` (only used by a test as a balance
   reference), the `secondary` problem field ("legacy"), and
   `perceivedInfo`, now a wrapper.

## Safety net first

Every step below is meant to change **no behaviour**. To prove that:

* **Golden replay test** (`test/golden.test.js`): play fixed seeds with each
  autoplay persona through a whole game, plus one interactive contest session
  driven by a fixed action script. Hash the final state JSON, results and
  rng state, and compare with stored hashes. Any refactor that changes a
  number, a message or an rng draw fails it. The hashes are regenerated only
  in a commit that is meant to change behaviour.
* Also, after each step: `npm test`, `npm run smoke`, and
  `node scripts/simulate.js 40` with identical ALL rows.

## Proposed steps (one commit each, in this order)

| # | Step | Risk | Notes |
|---|---|---|---|
| 0 | Golden replay test | none | Prerequisite for everything else |
| 1 | `src/core/util.js`: `sigmoid`, `round1/2`, `sum`, `clamp` (re-exported from player.js) | low | Mechanical |
| 2 | **Split the contest engine** into `src/core/contest/`: `problems.js` (generation, names, topics, coverage), `model.js` (effectiveSkill, solveChance, solveMinutes, bugChance, NPCs), `run.js` (a day run: actions, judge, time, submissions, timed events), `sets.js` (coverClosure, set costs, retries), `beliefs.js`, `policy.js` (autoAction, simulateRun), `session.js` (start, days, rounds, standings, finalize), `view.js` (problemView, perceivedAttempt, estimatedDifficulty, review). Keep `contest.js` and `contestSession.js` as thin re-export facades so tests and UI don't change, then switch importers over and delete the facades in a follow-up. | medium | Breaks the circular import. Biggest win |
| 3 | ✅ **Save migrations**: `src/core/save.js` with `loadSave(raw)` running numbered steps (v1 → v2 …); `SAVE_VERSION` is 2. Loading runs it once; the contest engine, `isContestEntered` and `endingShown` now assume the current shape. | medium | Done. The contest-shape conversions (`next`, missing `covers` / `insight` / `failedAt`, finished days' detail) and the 進入比賽 / 看結局 flags moved into the 1 → 2 migration. Kept as they are: history and selection fallbacks for data old versions never recorded (weekly stats, cohorts), which a migration could only make up. Real saves from 61f9a49 and e06b001 (test/fixtures/saves/) are played to the end by the golden test |
| 4 | ✅ **Split game.js** into `src/core/game/`: `week.js` (newGame, advanceWeek, drift, random and scheduled events), `schedule.js` (slots, eligibility, staged-round calendar, upcoming events), `contests.js` (handleContest, staged rounds, pending-contest API, applying results), `selection.js` (the TOI selection glue) and `end.js`. `game.js` is the facade (same export names). | medium | Done. Code moved verbatim; the selection glue went to `game/selection.js` instead of `core/selection.js`, which stays pure selection maths with no messages or game imports. Imports run one way: week → contests → {schedule, selection, end} |
| 5 | **Text module**: `src/text/` (or `src/core/text.js`) for `tr`/`L`/`esc` factories, topic names, verdict lines, stat labels, selection lines and the text export. history.js keeps only recording. | low | Removes the `h` bag threading where it isn't needed |
| 6 | **Data stays data**: move the logic in `hooks.js`, `customEvents.js` and `events.js` (`apply` functions) into `src/core/` (e.g. `core/campLife.js`, `core/events.js`), keeping the bilingual texts and tables in `src/data/`. Fix `contests.js`'s import. | medium | events.js is mostly text with small `apply` functions; splitting them may hurt readability, so decide per file |
| 7 | **Split app.js**: `ui/store.js` (save, prefs, the UI-only flags in one object), `ui/screens/{start,week,ending,history,help}.js`, `ui/keys.js`, `ui/app.js` (render + dispatch). | low–medium | Smoke test covers it well |
| 8 | **Tests and smoke**: `test/helpers.js` (seeded game to week N, a persona run, an interactive contest by script); split `smoke-ui.mjs` into `scripts/smoke/` with a shared DOM stub and one file per phase, run in sequence by `scripts/smoke-ui.mjs`. | low | |
| 9 | **Remove dead weight**: `simulateRunLegacy` (move to the test that uses it or drop that comparison), the `secondary` field (after the migration in step 3), and `perceivedInfo`. | low | |

Rough size: steps 0–1 are small; 2, 3, 4 and 7 are the real work; 5, 6, 8
and 9 are cleanup.

## Not worth doing (now)

* **A framework or bundler** for the UI. Zero dependencies and no build step
  is a project rule, and string templates are fine at this size.
* **TypeScript.** JSDoc on the module boundaries (session, run, view) gives
  most of the benefit if editor help is wanted.
* **A central tuning file.** Tuning constants sit next to the code that uses
  them, which is easier to read; DESIGN.md already lists the important ones.
* **Rewriting the greedy policy or the balance.** Out of scope: a refactor
  must keep the simulator numbers identical.

## How to run it

* Do the steps on this branch, one commit each, each passing the golden test.
  Merge to `main` when the steps you want are done (or after each one, since
  each is safe on its own).
* Steps 2, 3 and 4 all touch contest/session state, so do them in sequence
  rather than in parallel agents. Steps 5, 7 and 8 can run in parallel after
  4 (they own different files).
* No `/fix-issues` rounds on `main` in the meantime, or the branch will need
  rebasing across large moves. Alternatively, merge step 2 early since it
  moves the most code.
