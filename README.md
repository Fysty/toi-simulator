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
```

TypeScript, [Preact](https://preactjs.com) and CSS Modules, built by Vite. Needs
Node 22.18+, which runs the `.ts` files of the core, tests and scripts directly.

With `npm start`, [try a TOI prelim](http://localhost:5173/demo/toi-prelim/?paper=379085)
in the contest UI without touching the career save. The preview and career
draw from the same 25 problems. A six-digit code replays a preview, including
its field and events. Only the career ships in the production build.

Run `node scripts/prelimBalance.ts 1000` for scores and qualification rates
among entrants. Add `--generated` to compare the procedural papers on the
same seeds, or `--json` for per-seed results.

Pushing to `main` checks, builds and publishes the site with GitHub Actions
(`.github/workflows/site.yml`); in the repository's settings, Pages → Source has
to be "GitHub Actions".

Press `?` in the game for keyboard shortcuts (Enter plays the week and presses the
進入比賽 / 下一天 / 看結局 buttons, G opens the rating graph; in
contests, A–K pick a problem, Enter opens its page, 1–9 tick subtasks, W reads the
problem or writes the ticked subtasks). Your weekly plan is remembered in the browser between games.
While a week plays, you queue for a contest or a submission is judged, any key or click skips the wait.
Animations can be turned off in the header. That is for the ones you wait for; the
character keeps moving, unless your system asks for reduced motion; then only
what you wait for moves, if you turn animations on.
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
test/       node:test suites; test/ui/ plays the real UI; test/fixtures/saves/
            holds real saves from older versions, replayed by the golden test
```

The UI goes in one direction: a button or key sends a command, the command changes
the state, and the whole page is drawn from the state again.

```
src/ui/store.ts     the UI state, what follows from it, and update() to redraw
src/ui/commands.ts  everything the player can do, as typed commands; dispatch()
src/ui/keyboard.ts  keys → the same commands
src/ui/prefs.ts     localStorage: the save, remembered plan, language, animation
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
