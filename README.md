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

## Layout

```
src/core/   game rules: pure, JSON-serializable state, seeded RNG
src/data/   content: topics, contests, schedule, events, backgrounds, names
src/ui/     DOM rendering only
scripts/    dev server, balance simulator
test/       node:test suites
```

Design notes, the brainstorm, and the roadmap are in [DESIGN.md](DESIGN.md).
The blog posts and articles the design draws on are listed in
[SOURCES.md](SOURCES.md).
