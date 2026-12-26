# TOI 模擬器 · Road to IOI

A life-sim about becoming a Taiwanese competitive programmer. You start in
高一 and have three years to work through APCS, 區賽, the national contest, the
TOI selection camps, and (maybe) the IOI.

```sh
npm install
npm start          # development server on http://localhost:5173, updates as you edit
npm test           # all tests: the rules, and the real UI on jsdom
npm run typecheck  # tsc
npm run lint       # ESLint; `npm run lint -- --fix` repairs what it can
npm run build      # type check + the site in dist/ (npm run preview serves it)
npm run simulate   # balance report: 200 autoplayed games per background
npm run strategies # simple plans (只刷題, mixes, ignoring school…) against the personas, IOI medals
```

TypeScript, [Preact](https://preactjs.com) and CSS Modules, built by Vite. Needs
Node 22.18+, which runs the `.ts` files of the core, tests and scripts directly.

With `npm start`, try a [regional contest](http://localhost:5173/demo/school/?contest=taipei&paper=000378),
[NHSPC](http://localhost:5173/demo/school/?contest=nhspc&paper=000378)
or [TOI prelim](http://localhost:5173/demo/toi-prelim/?paper=379085) in the
contest UI without touching the career save. The school preview lets you
switch among all nine regions and NHSPC. The event and six-digit code
replay the paper, field and events. The career uses the same banks and
ships in the production build. Preview pages run on the development server.

Try [the first TOI camp mock](http://localhost:5173/demo/toi-camp/?mock=1&paper=000019&level=64)
to practice thinking without touching your career save. Read all problems,
pick the last subtask of A, open Think and allow 15 minutes. Restart with
the same paper to try a different problem or time limit.

The [camp discussion preview](http://localhost:5173/demo/toi-camp/?mock=1&paper=000003&level=58&start=review)
opens on the first mock's results. Listen to the suggested walkthrough or
explain a solution you passed. Continue to the weekly plan and use the
first slot to finish B or improve D before the next mock. The preview
preselects Upsolve to show the picker. In a career you can leave problems
in your notebook as long as you like. Use 自己打一模 to play the first mock yourself.

Try [APIO](http://localhost:5173/demo/apio/?paper=000041&level=74) for a
five-hour, three-problem paper. Changing the skill level keeps the same
questions and opponents. 換一卷 changes all three questions. The preview
shows the international result. A career also runs the TOI final selection.

The [IOI preview](http://localhost:5173/demo/ioi/?paper=000024&level=76)
starts on day one. Play three problems in five hours each day against
the same 340 opponents. 下一天 carries the score into day two. Changing
the level replays both days and 換一卷 replaces all six problems. Try
[paper 000031](http://localhost:5173/demo/ioi/?paper=000031&level=76)
for a shorter full solution on day two.

You can also [start at school](http://localhost:5173/demo/school/?contest=taipei&paper=000011&start=term).
Keep the suggested plan for two weeks to see both club tips in the journal.
A career keeps the region's main style and changes the secondary style each
year. Other seeds can give different tips at different times. This preview
leaves your saved game and weekly plan alone.

Run `node scripts/schoolBalance.ts 1000` for scores and qualification rates
among entrants by region and at NHSPC, or `node scripts/prelimBalance.ts 1000`
for TOI prelims. Run `node scripts/apioBalance.ts 1000` to compare medal
cutoffs by year and follow five profiles from camp entry to team selection.
`node scripts/ioiBalance.ts 1000` starts at the IOI and compares daily
scores, medal cutoffs, players with different skills and the share of
medallists without a full solve. Its JSON output includes per-task
statistics. Simulation seeds and preview codes use separate RNG streams.
Add `--generated` for the procedural baseline on the same
seeds, including the old regional and IOI fields. Use `--json` for
per-seed results.

`npm run strategies -- 300` plays 300 games (default 150) with each of the
personas and a set of simple plans, such as 只刷題, a fixed mix, ignoring
school or never taking a break, on the same seeds. It reports how far each
gets, burnouts, school slots, failed credits, make-up weeks, APIO medals and
IOI medals per entry. No plan should beat the grinder by much (DESIGN.md
§3.3). Use `--json` for summaries or `--raw` for one JSON line per career.

Run the book and school comparisons on the same students with

```sh
npm run strategies -- 1200 --seed=40000 --only='grinder,all-round,book30,clubMix,bookClub,bookOnceClub,bookEarlyClub'
npm run strategies -- 1200 --seed=40000 --only='all-round,all-round cram,all-round finals,all-round ignore school,all-round skip all'
npm run strategies -- 1200 --seed=40000 --only='bookEarlyClub,bookEarlyClub cram,bookEarlyClub ignore school,bookEarlyClub skip all'
```

Pushing to `main` checks, builds and publishes the site with GitHub Actions
(`.github/workflows/site.yml`); in the repository's settings, Pages → Source has
to be "GitHub Actions".

關於 (About) in the header shows which version the page is. It is the text of
`VITE_APP_VERSION` at build time, which CI sets to the short commit hash; without it, it says
"testing build".

Press `?` in the game for keyboard shortcuts (Enter plays the week and presses the
進入比賽 / 下一天 / 看結局 buttons, G opens the rating graph; in
contests, A–K pick a problem, Enter opens its page and 1–9 and 0 tick subtasks 1–10).
W reads, opens the thinking dialog, starts coding or submits the draft.
In the dialog, 1–4 set a limit of 5, 15, 30 minutes or all remaining time.
When you find a partial solution, S switches between pursuing the original
goal and looking for a simpler way to code the partial solution. You can
also use 1–4 to simplify a full solution. W starts writing the current solution.
Esc closes it and keeps your progress. Your weekly plan is remembered in the browser between games.
While a week plays, you queue for a contest or a submission is judged, any key or click skips the wait.
Animations can be turned off in the header. That is for the ones you wait for; the
character keeps moving, unless your system asks for reduced motion; then only
what you wait for moves, if you turn animations on.
A new game opens at the school gate, where a 學長 of the CS club explains the contests and the
week; 跳過教學 (Esc) goes straight into the game. Press `R` (or the 🗺️ 路線圖 button) on the week
screen for the roadmap: when each contest of the school year is, what it takes to get in, and
which of that you already have.
Press `H` (or the 📜 紀錄 button) to look back on the whole playthrough: every
week's plan, stat changes and messages, every contest's problems and verdicts,
with text and JSON downloads.

## Layout

```
src/core/   game rules: pure, JSON-serializable state, seeded RNG; types.ts has
            the types shared by everything
src/core/contest/  the contest engine (model, problems, a day run, subtask sets,
            topic beliefs, AI policy, sessions, player view); contest.ts and
            contestSession.ts re-export it
src/core/game/  the week loop, calendar queries, contests in the loop, the TOI
            selection glue, the ending; game.ts re-exports it
src/core/save.ts  save version and migrations: old saves are upgraded on load
src/data/   content: topics, contests, schedule, events, backgrounds, names
src/ui/     the page, see below
scripts/    balance simulator
test/       node:test suites, by what they test:
            contest/   playing a contest, its rounds, the TOI selection
            problems/  generated problems and the written problem banks
            game/      the week loop, stats, events, saves; the golden replay
            ui/        the page's models, and the real UI played on jsdom
            support/   helpers shared by the tests
            fixtures/saves/  real saves from older versions of the game
```

The UI goes in one direction: a button or key sends a command, the command changes
the state, and the whole page is drawn from the state again.

```
src/ui/store.ts     the UI state, what follows from it, and update() to redraw
src/ui/commands.ts  everything the player can do, as typed commands; dispatch()
src/ui/keyboard.ts  keys → the same commands
src/ui/prefs.ts     localStorage: the save, remembered plan, language, animation
src/ui/roadmap.ts   this year's contests, their conditions and whether they are met
src/ui/screens/intro/  the opening of a new game; lines.ts has what is said
src/ui/contest/     the contest screen's state, and what it shows about a problem
src/ui/screens/     one component per screen; components/ has the shared ones
src/ui/pixel/       pixel art drawn in code; look.ts has the character's heads and outfits,
                    actor.ts its poses and how it moves (clock.ts keeps the time),
                    clips.ts what it does now and then, rooms.ts the main screen's places
src/ui/**/*.module.css  each component's styles; styles/global.css has the colour
            tokens, plain elements and the few shared classes
```

Design notes, the brainstorm, and the roadmap are in [DESIGN.md](DESIGN.md).
The blog posts and articles the design draws on are listed in
[SOURCES.md](SOURCES.md).
