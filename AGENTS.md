# Notes for agents

See [README.md](README.md) for the commands and the layout, and [DESIGN.md](DESIGN.md) for the design.

## Changed a rule? Check the tutorial

A new game opens with a tutorial, and the roadmap (`R` on the week screen) explains the contests.
Both describe the rules in words, so a rule change can leave them wrong without breaking anything.
Whenever you change a rule, read these again and update them in the same change, in both Chinese
and English:

| File | What it says |
| --- | --- |
| `src/ui/screens/intro/lines.ts` | What the 學長 says: slots per week, the focus topic, APCS as another way into the 初選, a new chance every school year |
| `src/ui/screens/intro/Intro.tsx` | `WeekBoard`: the activities and what they do. `StatsBoard`: what each stat does (falling asleep, burnout, 公假) |
| `src/ui/roadmap.ts` | The contests in order, the conditions to enter each one, and when a condition can no longer be met |
| `src/ui/components/Roadmap.tsx` | The APCS box: how often it is held and what it opens |
| `src/ui/components/Overlays.tsx` | `RoadmapDrawer`: how long qualifications and APCS levels last |

What to look for:

- **Written by hand, so update it yourself:** 4 / 6 slots a week, burnout at 100 stress for two
  weeks, 2 extra slots from 公假, three APCS exams a year, 「全國賽一、二等獎」, which contest
  leads to which, and the list of activities on `WeekBoard`.
- **Read from the rules, so it follows by itself:** contest dates, regional quotas, the top-N cuts,
  the selection weights, the team size and the APCS level for the 初選. Keep it that way: use the
  constant instead of typing the number into a text.
- **A new contest, activity or stat:** decide whether a new player has to know about it. If so,
  add it; the tutorial should stay short.
- **Left out on purpose:** the CS club can give tips for the regional. The tutorial only hints that
  the club is worth a visit; do not mention the tips there.

`test/ui/roadmap.test.ts` checks that the roadmap's conditions agree with who the rules let in. No test
checks the wording, so passing tests do not mean that the tutorial is still right.

## Before you finish

Run `npm run typecheck`, `npm run lint` and `npm test`.
