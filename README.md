# TOI 模擬器 · Road to IOI

A life-sim about becoming a Taiwanese competitive programmer. You start in
高一 and have three years to work through APCS, 區賽, the national contest, the
TOI selection camps, and (maybe) the IOI.

```sh
npm start          # http://localhost:5173 (zero-dependency static server)
npm test           # core logic tests (node --test)
npm run simulate   # balance report: 200 autoplayed games per background
```

No dependencies or build step: plain ES modules, Node 20+.

Press `?` in the game for keyboard shortcuts (Enter plays the week and presses the
進入比賽 / 下一天 / 看結局 buttons, C / G open the calendar and rating graph; in
contests, A–K pick a problem, V opens its page, R reads it, 1–9 tick subtasks,
Enter writes them). Your weekly plan is remembered in the browser between games.
Animations can be turned off in the header.
Press `H` (or the 📜 紀錄 button) to look back on the whole playthrough: every
week's plan, stat changes and messages, every contest's problems and verdicts,
with text and JSON downloads.

## Layout

```
src/core/   game rules: pure, JSON-serializable state, seeded RNG
src/core/contest/  the contest engine (model, problems, a day run, subtask sets,
            topic beliefs, AI policy, sessions, player view); contest.js and
            contestSession.js re-export it
src/core/game/  the week loop, calendar queries, contests in the loop, the TOI
            selection glue, the ending; game.js re-exports it
src/core/save.js  save version and migrations: old saves are upgraded on load
src/data/   content: topics, contests, schedule, events, backgrounds, names
src/ui/     DOM rendering only (views/ = screens, pixel/ = pixel art drawn in code)
css/        styles per screen; shared tokens are in styles.css
scripts/    dev server, balance simulator
test/       node:test suites; test/fixtures/saves/ holds real saves from older
            versions, replayed by the golden test
```

Design notes, the brainstorm, and the roadmap are in [DESIGN.md](DESIGN.md).
The blog posts and articles the design draws on are listed in
[SOURCES.md](SOURCES.md).
