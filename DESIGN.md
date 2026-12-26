# TOI 模擬器 — Design Doc & Brainstorm

A life-sim about becoming a competitive programmer in Taiwan: three years of
high school, juggling 段考, 學測, parents, friends and sleep against the
contest pipeline (APCS → 區賽 → 全國賽 → TOI 選訓營 → APIO / IOI).

---

## 1. Pillars

1. **Authentically Taiwanese.** The real contest calendar, real school-life
   pressures (段考, 補習班, 學測, 「寫程式能當飯吃嗎？」), real flavor (颱風假,
   珍奶, 夜市, 過年 relatives). Players from the TW CP community should laugh in
   recognition.
2. **Trade-offs, not grinding.** Every week is 4 slots (6 on break). There is
   never enough time to max everything. Grades, stress, and burnout are real
   costs. The interesting decision is *what to give up*.
3. **Contests are the payoff.** Weeks of preparation resolve in a contest you
   can watch unfold: subtask by subtask, WA by WA, with a ranking and a cutoff
   line at the end.
4. **Many good endings.** IOI gold is the rarest. A 學測 star, an APCS-based
   admission, or "learned to code and made friends" are also valid endings.

## 2. Core loop

```
 ┌──────── plan week (slots + focus topic) ◄────────────┐
 │                                                       │
 ▼                                                       │
 activities → stat changes → weekly drift → random event │
 │                                                       │
 ▼                                                       │
 scheduled event?  ── 段考 / APCS / 學測 / contest ───────┘
                          │
                          ▼
              contest sim → rank → awards / qualification
```

* **Time unit:** 1 week. 52 weeks × 3 years = 156 turns (Aug of 高一 → Jul of 高三).
* **Slots:** 4 per school week, 6 per vacation week (or a school week with 公假, §3.4).
* **Focus topic:** learning activities train the chosen topic.

## 3. Systems (what exists in code today)

| System | File | Notes |
|---|---|---|
| Calendar | `src/core/calendar.ts`, `src/data/schedule.ts` | Week 0 = August; vacations; yearly schedule |
| Player | `src/core/player.ts` | 8 topic skills + speed, debug, impl (實作), energy, stress, motivation, grades, hidden talent |
| Learning | `src/core/learning.ts` | Diminishing returns, prerequisite gating, motivation/fatigue multipliers |
| Activities | `src/core/activities.ts` | 刷題, 讀書, 線上賽, 補題, 社課, 培訓班, 讀書, 補習, 休息, 電動, 打球 |
| Contest sim | `src/core/contest.ts` | Problem banks, procedural papers, subtasks, NPC field and greedy contestant AI |
| Events | `src/data/events.ts` | 颱風假, 珍奶, epiphany, parents, hacked on CF, 培訓班 invite… |
| Parents, 好感, 公假 | `src/core/parents.ts`, `src/core/game/leave.ts` | Hidden parent type; teacher / parent favour; leave for extra slots (§3.4) |
| Endings | `src/core/ending.ts` | Priority-ordered ending table |
| Balance | `scripts/simulate.ts` | Plays N games with `autoplay.ts`, prints ending distribution |

### 3.1 Skill model

* Topics: 數學, 貪心, 思維構造, 資料結構, 動態規劃, 圖論, 字串, 計算幾何.
* Scale: ~20 APCS level 3 · ~45 NHSPC regular · ~65 TOI 2nd stage · ~80+ IOI medal.
  **Every skill caps at 100** (user's notes: 「不知道為甚麼上限不是全都 100」):
  the topics, speed, debug and impl of the player (`clampPlayer`) and of
  every NPC (`makeNpc`, the grown camp cohort) are 0–100 (`SKILL_MAX`), and
  the contest formulas reach their best at 100. Saves from version 5 are
  clamped on load (no rng).
* `gain = base × LEARN_RATE × talent × 1/(1+skill/SKILL_SOFTCAP) × mood × fatigue × stressFactor × prereq`
* If a skill is >10 above its weakest prerequisite, learning it is at 40% speed
  (you can't really learn 圖論 without 資料結構). 貪心 and 資料結構 have no
  prerequisite now, 動態規劃 needs 數學 (they used to need 實作).
* **General skills** (user's notes: 「實作應該是 general skill，像是除錯、手速」):
  speed (手速), debug (除錯) and **impl (實作)**, 0–100, grown by
  `grow()` (`base × talent × stressFactor / (1 + stat/40)`, no motivation or
  fatigue). 實作 is not a topic and no problem has it as one.
  **Each activity has its role** (the playtest: 只刷題 trained everything and
  beat every other plan). 刷題 trains the focus topic (base 4) and only a
  little speed / debug / impl (+0.15 / +0.1 / +0.15, was 0.5 / 0.4 / 0.6);
  speed comes from 線上比賽 (+1.2, debug +0.8, impl +0.3), debug and impl
  from 練對拍 (debug +2.2, impl +0.8) and untargeted 補題 (debug +1, impl +0.3, the
  weakest topic +3). Other impl: 資訊社社課 (+0.2), 科學班專題 (+0.3),
  IOICamp (+0.6), 國手培訓 (+1), the teacher's 區賽 push and the codebook
  event (+1). Only 刷題 ends 高三 near speed / debug / impl 49 / 38 / 49;
  the grinder's mix (below) near 68 / 95 / 58, a balanced player 63 / 97 / 55.
  NPCs get speed / debug / impl as `general × base + N(0, 8)`: `general` is
  0.9 (`NPC_GENERAL`) except in the TOI camps, APIO and IOI, where it is 1
  (`field.general`: everyone there has years of contest craft; before, an
  IOI field of mean 62 had general stats near 56 while the player had 100,
  which made gold easy).
* **Stress** (the playtest: peak stress averaged 30 and relief did nothing).
  Practice adds more stress: 刷題 +6 (was 3), 線上比賽 +8, 培訓班 +7, 練對拍 +4,
  科學班專題 +5, 補習 +5, 讀書 / 補題 / 學校課業 +3; 社課 −4, 休息 −10, 打籃球 −14,
  打電動 −16 as before. Above 50 stress every practice gain shrinks
  (`stressFactor` in learning.ts: 1 up to 50, then linearly to 0.5 at 100;
  topics and speed / debug / impl), and contest nerves start at 45 instead of
  60 (`nerves`: effective skill − (stress − 45)/5, so 70 → −5; NPCs too, their
  stress is N(40, 15)). A plan must spend slots on 打球 / 打電動 / 休息 / 社課:
  只刷題 with rest only when tired burns out 11 times a game, and with relief
  above 65 it still loses to relief above 45–50.
* **School has a cost** (the playtest: grades 0 gave more 二階). Below 60,
  each school week adds stress `(60 − grades)/8` (grades 0 → +7.5) and
  motivation drifts toward `60 − (60 − grades)/2` instead of 60
  (`motivationTarget`). A 期末考 (`final: true` in schedule.ts) below 50
  fails a credit: the next 4 break weeks have 3 slots instead of 6 (重補修,
  `player.flags.makeUpWeeks`, `MAKE_UP_SLOTS`; the planner tags them
  重補修). A break week the player spends away at a camp or contest
  (國培 and the IOI for the IOI team, IOICamp; `awayOnBreak`) is not a
  make-up week: it keeps 6 slots and the make-up moves to the next free
  break week (`makeUpThisWeek`, used by both `slotsFor` and the weekly
  count). Make-up weeks still left when school starts again expire (the
  winter break has 4 weeks, so an IOICamp camper does only 3), and three failed credits end
  the game as 暑修常客 (`credit_trouble`, now for every student, not only
  科學班) when nothing better happened. All of this is the same for every
  parent type (§3.4), so it gives the type away no more than before.
* Speed: writing time × `1.6 − speed/100` (×1.6 at 0, ×0.6 at 100). Debug:
  the WA chance's base 0.25 × `1 − 0.8 × debug/100` (`DEBUG_CUT`; 0.05 at
  100, about what debug 100 gave under the old 120 cap).
* **What impl does** (knobs in `contest/model.ts`, centred on `IMPL_MID` = 50,
  so a typical contestant is unchanged and topic skill still decides what you
  can solve):
  * every subtask's writing time × `1 + 0.5 × (50 − impl)/100` (impl 0 → ×1.25,
    100 → ×0.75, `IMPL_TIME`);
  * the WA chance's debug term × `1 + 0.6 × (50 − impl)/100` (×1.3 … ×0.7,
    `IMPL_BUG`);
  * brute-force subtasks: `effSkill = max(s, 0.5 s + 0.5 impl)` (`IMPL_BRUTE`);
  * APCS: on the 實作 exam each topic counts as `0.5 impl + 0.5 skill`
    (`APCS_IMPL_W`). Practising 數學, 資料結構 and 貪心 reduces the difficulty
    of the two opening exercises by the weakest of those skills, up to 10.
    Implementation levels 2–5 start at 50, 130, 250 and 350 out of 400.
    The concept test uses the mean of the same three topics with normal
    noise (SD 5), with cutoffs of 8, 14, 40 and 55. Only the implementation
    level counts for 初選 entry.
  * On the bank papers +10 impl is now worth about as much as +10 debug: an
    all-50 entrant at NHSPC gains +9.0 points from impl and +9.5 from debug
    (before: +6.1 / +9.2; speed +12, all eight topics +54).
* **讀演算法書** gives a base gain of 8 below skill 15, 3 from 15 to below
  45 and 2 from 45 on. Every reading after the first successful one
  in a week gives a quarter of that gain, even with other activities in between.
  **資訊社社課** adds debug +0.3 and impl +0.2 to its topic
  practice (base 2), stress −4, motivation +4 and teacher 好感: practice
  that also lowers stress, so every good plan has some. The balanced persona
  reads the book while its focus topic is below 15 (once a week) and goes
  to the club in its fun slot every other school week.
* **Rating** (線上比賽): the first time it reaches 1400, 1700 and 2000 the CS
  teacher notices (teacher 好感 +3 and a line in the journal, once each:
  `RATING_MILESTONES`, `player.flags.ratingNoticed`). The 大學演算法培訓班
  invite (`training_invite`) comes with impl ≥ 25 **or** rating ≥ 1500
  (plus motivation ≥ 70).
* Old saves (version ≤ 3) move `skills.impl` to `impl` (player, history
  snapshots, a contest in progress, the camp cohort). Problems of a saved
  session keep an 'impl' topic, which reads the impl stat; `TOPIC_BY_ID`
  still names it for the history.

### 3.2 Contest simulation

* Each problem has a difficulty, one or more weighted topics
  (`topics: [{id, w}]`), and subtasks whose requirements step up toward the
  full difficulty. Brute-force subtasks lean on the 實作 stat. Generated
  problems mark the first subtask as brute force. Bank problems mark
  individual subtasks according to their constraints.
* 區賽 and NHSPC draw from `src/data/problems/highSchool/`. A card selects
  a family of input restrictions and test cases, a scoring plan, a difficulty
  and a base writing time. Each paper uses a given family at most once.
  Small general solutions can check both special and unrestricted samples.
  A path-only solution can check paths. A construction uses a checker.
* Each 區賽 has a short opener and four more problems. Nine styles of
  ten problems each draw on [past papers and accounts](SOURCES.md#school-contest-banks).
  Every region can get any style. A shuffle derived from the game seed and
  home region selects one main style for all three years and a different
  secondary style each year. Every paper has three main problems, one
  secondary problem in B–E and one of 15 common problems. Both styles
  contribute a problem that matches the corresponding practice advice.
* During school weeks before the regional contest, a quiet week can bring
  advice in the journal. The first hint describes the main style. Further
  group practice can reveal the secondary style once per year. On a week
  without a regular random event, the chance is 40% after a CS club session,
  25% after university training or 5% for a teacher's first hint alone.
  Only completed activities count. Club takes precedence and there is one
  roll per week. Advice reuses the weekly event roll and has no stat effect.
* NHSPC draws from eleven groups of five. A short opener stays at A.
  Nine- and ten-problem years omit one or two of the seven middle groups.
  Both hard groups stay in the paper. Shuffle everything after A so
  partial points on harder problems are worth scouting.
* 初選 draws one problem per slot A–E from the 25 problems in
  `src/data/problems/toiPrelim/`. Each problem has a fixed title, topic mix,
  read time, four subtasks with writing times and limits, and test batches.
  Players and NPCs face the same paper. The career and preview sample
  uniformly from the 3,053 of 3,125 combinations with at least three distinct
  primary topics and at most three uses of any one topic. The preview's
  換一卷 also excludes all five problems on the current paper. An explicit
  preview code still replays any original combination.
* NHSPC and each TOI selection camp stage require four distinct primary
  topics. Each primary can appear at most three times.
  The two mocks in a stage share one limit, so one round
  can fill gaps left by the other. The generator reserves room for unseen
  topics as it draws each slot and keeps the original difficulty roll.
  Explicit papers and saved rounds keep their original questions.
  IOICamp and APCS retain their existing draws.
* APIO uses [past tasks and scoreboards](SOURCES.md#apio) as a guide.
  Each year independently draws a host, two committee preferences and
  a difficulty mix (15% friendlier, 40% regular, 30% hard, 15% severe).
  The 48 problems cover six styles across four difficulty bands. Within
  a band, primary and secondary preferences get weights 8 and 4, others 1.
  A paper has three distinct input families, at least two main topics,
  at most two scored constructions or protocols, and 16–24 subtasks.
  Draw fresh titles across years and shuffle A–C. Only the host is public.
  Query and communication budgets use discrete score thresholds. Input
  restrictions determine which tiny tests an existing solution can check.
  A solution for a shared special case earns its points only once.
  In a career the same 二階 cohort sits the same paper. Only the top six
  in Taiwan by APIO score, including ties at sixth, can earn an international
  medal. Every score still enters the selection formula. The standalone
  preview has no Taiwanese cohort and shows the international result alone.
* IOI draws both days together from 72 bilingual problems, using
  [past tasks and results](SOURCES.md#ioi) as a guide. A year can be
  friendly (15%), regular (55%), hard (25%) or severe (5%). Across the
  six problems there are at least four primary topics, six distinct input
  families and one to three special formats. Shuffle each day separately
  and avoid titles already seen in the career. Each subtask has its own
  skill requirement. At least one day-one problem takes at most five
  minutes to read, starts at skill 27 or below and offers at least 40
  points at skill requirements up to 68. In 85% of years this problem
  has a full solution at 77 or below. Some years put the easiest full
  solution on day two. Scale each card's writing time by 1.25 before
  deriving complexity and partial-solution costs. The six-minute floor,
  reading time and contest duration stay fixed. In every friendly year and half of regular years,
  the easiest of the six full solutions takes about 22% less time to
  write. Its skill requirement drops to 60 or one above the preceding
  subtask, whichever is higher. All partial solutions keep their original
  requirements and costs. Output-only tasks use construction score tiers.
  Only the final combined score counts for medals.
* Subtask counts (user's notes, 2026-12: 「題目不該有只有 100 分一個子題」,
  「TOI 的題目子題應該要相對多」): every problem has **at least 2** subtasks
  (no single all-or-nothing 100-point problem, APCS included). 區賽 2–3,
  NHSPC and IOICamp 2–4, 初選 4, **TOI 一階 / 二階 4–7**, **IOI 3–10**
  (6–10 on ordinary problems) and
  **APIO 3–9** (usually 6–8 on ordinary problems).
* Procedurally generated titles come from `src/data/problemNames.ts` (140+ bilingual titles grouped
  into themes: food, transport, places, school life, festivals, everyday
  life, CP in-jokes). Titles are pure flavour, as in a real contest where the
  title gives nothing away: nothing ties a title to the problem's topics
  (user's notes: 「tags 不應該是hardcoded」). Names are unique within a
  contest, and the generator spreads a contest over the themes: it takes a
  theme used least so far in this contest, then a free title in it
  (「題目名稱多樣性不夠」, 「題目名稱可以更有條理的生成」). When the pool runs
  out, a used title gets a " II" / " III" suffix.
* **Hidden information** (user's notes, 「比賽機制」): before a problem is
  read you know only its label and title. 讀題 (5 min by default, or a
  cheaper bulk read of all unread problems) reveals the subtasks, their
  coverage and a first guess at the topics. Thinking reveals estimated
  difficulty and confidence. Before a discovery, the player gets only a
  rough impression of the coding effort. Estimated minutes appear for each
  solution as it becomes ready to code. The true topics stay hidden until
  the results screen. Instead you hold a **topic guess with a confidence per
  topic**. It is noisy right after reading, may include wrong topics, and
  sharpens with every bit of work on the problem (attempts, failed ideas, AC,
  debugging, 對拍, 唬爛). The gut-feel on each button uses your guessed topics
  and estimated difficulty, not the truth.
* **Thinking in a manual contest**. Pick the target subtasks, then set
  a limit of 5, 15, 30 minutes or All in. The same simulation runs up to
  that limit or the first discovery. Switching problems and reloading a
  career keep each solution's progress. The time cap carries no bonus.
  * Each independent solution gets one seeded amount of work, uniform
    from 0.55 to 1.45. A unit takes `2 + 9 × ((1 − p) / p)^0.55` minutes,
    using the current subtask solve chance. Skills, nerves and previously
    implemented solutions affect the rate. The player sees broad progress
    at thirds. Topic and difficulty estimates improve with observations
    at 5, 15, 30 and 60 minutes of solution search and at discoveries.
  * Searching for a solution and simplifying the code each have their
    own limit of 45 minutes per problem. At the limit, tunnel vision
    stops that activity. Each minute spent on one reduces the other's
    streak by one minute. Time spent resting, coding, testing, fixing a
    program or reading or thinking about another problem resets both
    streaks. Changing the selection or reloading leaves them alone.
  * Consider independent targets in subtask order. From the fifth minute
    on a target, also explore its first unsolved covered subtask at half
    speed. A partial solution can be kept, written now or built on later.
    A discovery alone gives no points and unlocks no dependencies.
  * A partial or full solution can be simplified using the same four time
    limits. Each independent solution has its own seeded amount of work
    in the same range as discovery. A unit takes
    `2 + (16 + 40 × (1 − p)) × (1 − impl / 100)²` minutes. Implementation
    skill speeds this up. Typing speed matters only when writing code.
    You can start writing at any time, even while stuck.
  * On completing a simplification, draw a reduction of 0%, 10%, 20%,
    30% or 40% with equal probability. The result stays with the solution
    even when it was zero. A completed partial simplification also has a
    one-in-three chance to advance the full solution by three minutes'
    worth of thinking. This can finish the idea without extra clock time.
  * Coding requires ideas for all independent targets and takes 72% of
    the bundled time, adjusted for any simplifications. A draft can still
    fail judging. The player can test or submit it just as before.
* **Subtask sets and coverage**: subtasks depend on each other. Each one
  `covers` the subtasks its solution also passes (chains like N ≤ 100 ⊂
  N ≤ 5000, plus independent special cases); the last subtask is the full
  solution and covers everything. You pick any set of open subtasks and write
  one solution. The slowest subtask plus half of the rest sets the
  base time. On AC the whole coverage closure is solved. For bundled
  attempts the hardest idea in the set drives `P(solve)`.
  * `P(solve) = sigmoid((effSkill − req) / 5)`, where `effSkill` includes
    contest-day form and stress.
  * A failed idea marks the hardest subtask of the set (and some others, plus
    anything that covers them) as stuck. It no longer locks the whole problem.
  * Stuck is not final (user's notes: 「想不到卡住直接啥事不能做太苦了」):
    failed subtasks stay retryable (換個角度再想). Each failed try leaves
    insight (+2.5 on the failed subtasks, +1 on subtasks related by coverage,
    capped at +8), and time away since the last fail gives fresh eyes (+1 per
    15 minutes, capped at +5). Retrying right away adds stress. 卡住 is only a
    label now.
  * 唬爛 (a heuristic hack for a few partial points) works on any problem you
    have read and not finished, with no need to fail or get stuck first
    (user's notes: 「應該要能直接唬爛」). It still ends real work on that
    problem.
  * A correct idea can still be WA (`bugChance`, driven by debug, impl and stress) or
    TLE/MLE; the broken set stays pending for 除錯 / 壓常.
  * On papers with custom test cases (區賽, NHSPC and 初選), a combined draft
    tests each independent solution. A quick check shares three samples across them.
    A thorough check runs all distinct batches until the first discrepancy.
    Each batch can reuse a compatible implemented reference. The script and
    a general reference are built at most once per problem.
* **自動打完** reads all problems and cycles through them in paper order,
  thinking for up to 15 minutes each time. It starts with the full solution
  and moves down to unexplored subtasks on later visits. It codes a known
  solution if the time estimate fits, submits and tries each fix once.
  It skips blind spots and never simplifies, tests or hacks. Headless
  careers use the same policy.
* NPCs keep the greedy field model on true values, picking bundled attempts
  by `P(solve) × gain / minutes`. APCS has no manual mode and keeps its
  existing policy on guessed topics and noisy difficulty estimates.
* Contest-day events have a time (`at` in contestDayEvents.ts): 「不存在的
  bug」 and bad test data happen mid-contest, the jammed judge queue near
  the end, and travel mishaps before the start.
* **TOI selection** (official 遴選作業要點, revised 2026-11-13; user's notes:
  「二階沒算一階成績，要加權」): the 一階 camp is a persistent cohort of 29
  NPCs plus you. 二階's field is exactly the NPCs in the 複選 top 12, and the
  same people sit APIO. Every part is converted to a 0–100 scale first.
  複選 = mocks 80% + 平時 20%; 第二階段 = mocks 75% + 平時 15% + APIO 10%
  (80/20 without APIO); 決選 = 複選 40% + 第二階段 60%, top 4 are the 國手,
  announced after APIO. Ties: more 100-point problems first, then the smaller
  variance between mocks. 平時成績 comes from your mock performance against
  the camp, your practice share in the camp weeks, motivation, condition and
  a little luck (`src/core/selection.ts`).
* NPC fields are sampled from `{size, mean, sd}` per contest; rank and cutoff
  are real outcomes of the simulation, not dice rolls.
* The player sees a per-problem table and a timeline (`01:23 ✅ AC B 子任務 2 (+30)`).

#### Contest experience and review

* A day with at least 15 minutes of thinking, a completed draft or an
  accepted submission earns experience on leaving the results. A multi-day
  contest settles all days together. A staged mock settles before the next
  weekly plan. Reviewing a result never draws randomness or changes its score.
* Each of the first eight days adds 0.1 to composure. Playing the same
  event in a later school year adds 0.2. At maximum composure the daily
  form spread is halved, estimation noise falls by 25% and positive
  contest stress changes shrink by 20%.
* Two decisions benefit from practice. Return to an unfinished idea after
  spending at least five minutes on it and working on another problem, or
  extend a previously accepted implementation into a related subtask.
  A solution that merely earned coverage points cannot serve as the base.
  Each technique earns credit at most once a day. The skill benefit is
  strongest in the TOI mocks and tapers to zero at topic skill 64.
* Each active TOI mock includes one discussion. By default the instructor
  covers the first unfinished problem, or the first problem on a perfect
  paper. Listening trains its main topic. Explaining a solution you passed
  puts more of the gain into implementation and debugging. Fictional
  alumni respond to what happened on the paper. The discussion costs no
  weekly slot and its gains apply to future contests.
* Unfinished attempts go in a persistent notebook. A named 補題 slot
  replaces the ordinary weakest-topic exercise. It can finish code, fix
  a submission, work through an idea or extend a partial solution. Easy
  problems give a small refresher. A problem still out of reach gives
  some foundation practice and stays available. Missed slots consume
  nothing. The planner remembers the activity across weeks and clears
  the specific target each week.

### 3.3 Balance (`npm run simulate`, 100 games × 5 backgrounds per persona)

The following historical runs predate contest experience and the APCS
level-three adjustment.

| persona | skill y1/y2/y3 | 全國賽 | 一階 | 二階 | 國手 | IOI gold | burnouts/game |
|---|---|---|---|---|---|---|---|
| grinder | 22/39/53 | 89.2% | 53.4% | 27.6% | 4.8% | 0.2% | 0.00 |
| balanced | 22/36/49 | 83.8% | 41.4% | 14.2% | 0.6% | 0.0% | 0.00 |
| casual | 17/25/31 | 16.8% | 0.2% | 0.0% | 0.0% | 0.0% | 0.00 |
| gradesFirst | 12/20/27 | 12.4% | 0.0% | 0.0% | 0.0% | 0.0% | 0.00 |
| reckless | 12/19/25 | 12.6% | 0.2% | 0.0% | 0.0% | 0.0% | 22.45 |

**Targets.** grinder 二階 25–40%, 國手 3–8%; balanced 一階 40–60%; reckless
at least one burnout a game. And from the strategy check (`npm run
strategies`, below): no simple plan beats the grinder's 國手 rate by more
than ~1.5×; IOI gold in 5–15% of IOI entries and in under 3% of games for
every plan; ignoring school (`gradesMin 0`) does worse than keeping grades;
只刷題 without breaks (rest only when tired) burns out at least once a game.

**Strategy check** (`scripts/strategies.ts`, `npm run strategies -- N`): N
games (default 150, seeds 9000 on; the background cycles with the seed) for
each persona and a set of simple plans, run in worker threads like
simulate.ts. A plan rests below `restBelow` energy, takes `relief` (打電動 by
default) above `stressCap` stress, studies once a school week while grades
are below `gradesMin`, asks for 公假 at ≥ 50% and otherwise spreads its
slots over a weighted mix (只刷題 is `judge` alone: rest below 30, relief
above 65, grades 60). It prints, per plan, the 全國賽 / 一階 / 二階 / 國手
rates, burnouts, final grades, skill, speed / debug / impl, peak stress,
暑修常客 endings, study and cram slots, failed credits, make-up weeks and
APIO and IOI medals. `simulate` repeats the same 100 seeds across the five
backgrounds. Use the [strategy runs](README.md) for more distinct students.

**Paper checks.** These are median scores at the indicated places in the
NPC field, comparing `d56ba58` with the follow-up on the same 500 seeds
(1–500). The NHSPC comparison uses only the 153 nine-problem papers.
The TOI comparison uses the game's cut at rank 24 across all years.

| Contest and rank | Before | After | Historical reference |
|---|---:|---:|---:|
| NHSPC 3 / 10 / 20 | 630 / 520 / 435 | 665 / 535 / 440 | 677 / 533.5 / 437.83 |
| TOI prelim 24 | 249 | 265 | 264.5 |
| APIO gold / silver / bronze | 201 / 142 / 96.5 | 201 / 142 / 96.5 | 216.55 / 149.55 / 90 |
| IOI gold / silver / bronze | 408.5 / 319 / 232 | 377.5 / 292 / 211 | 367.06 / 289.155 / 209.985 |

For historical ranks see [NHSPC and TOI](SOURCES.md#rank-comparisons),
[APIO](SOURCES.md#apio) and [IOI](SOURCES.md#ioi). IOI medal lines are
closer, but the median winning score fell from 570.5 to 530, further
from the historical 595.62. The international APIO lines stay the same.
Taiwan's medal eligibility is checked separately in a career.

On 1,200 grinder careers (seeds 40000–41199) the national team rate
stayed at 81/1,200. APIO medals went from 361/439 appearances to 143/409.
Of those medals, 222 previously went to students below sixth in Taiwan.
Now none do. The grinder won 8 IOI golds in 81 appearances in this run
and 8 in 47 on seeds 9000–9599. Together that is 16/128 (12.5%) per
appearance and 16/1,800 (0.89%) per career.

**Strategy comparisons.** `book30` replaces planned 刷題 and 培訓班 slots
with books while the focus skill is below 30. `bookClub` does the same
with equal weights for 社課, 線上賽, 培訓班 and 刷題 and a stress limit of 45.
`clubMix` uses those weights without books. `bookOnceClub` replaces just
the first eligible slot, and `bookEarlyClub` stops at skill 15.

On seeds 40000–41199, with 1,200 games per strategy, the first results
column uses the same plans on `d56ba58`.

| Strategy | Previous 國手 | New 二階 | New 國手 | Relative to grinder |
|---|---:|---:|---:|---:|
| grinder | 6.75% | 33.17% | 6.75% | 1.00× |
| all-round | 7.08% | 34.83% | 6.58% | 0.98× |
| book30 | 12.42% | 18.08% | 3.00% | 0.44× |
| clubMix | — | 39.42% | 6.67% | 0.99× |
| bookClub | 14.75% | 35.42% | 5.33% | 0.79× |
| bookOnceClub | — | 43.25% | 6.83% | 1.01× |
| bookEarlyClub | — | 48.50% | 9.75% | 1.44× |

For school comparisons, `all-round` studies once in a school week below
60. `cram` substitutes one cram slot. `finals` allows multiple cram slots
below 60 only in a final exam week. `ignore school` schedules neither
and `skip all` also drops the science project. Failed credits include
the science-class event. Competition endings have priority over 暑修常客.

On the same 1,200 seeds, study slots, cram slots, failed credits and
make-up weeks are totals per career, averaged over the run.

| Strategy | Study | Cram | Final grades | Failed | Make-up weeks | 二階 | 國手 |
|---|---:|---:|---:|---:|---:|---:|---:|
| all-round | 54.9 | 0.0 | 59.9 | 0.2 | 0.8 | 34.83% | 6.58% |
| all-round cram | 0.0 | 33.9 | 60.8 | 0.2 | 0.7 | 38.08% | 9.00% |
| all-round finals | 0.0 | 16.4 | 34.9 | 5.2 | 14.2 | 30.58% | 6.58% |
| all-round ignore school | 0.0 | 0.0 | 3.1 | 6.7 | 19.8 | 28.83% | 4.83% |
| all-round skip all | 0.0 | 0.0 | 3.1 | 6.9 | 20.2 | 29.08% | 5.33% |
| bookEarlyClub | 50.9 | 0.0 | 60.2 | 0.2 | 0.9 | 48.50% | 9.75% |
| bookEarlyClub cram | 0.0 | 32.5 | 61.0 | 0.2 | 0.7 | 53.75% | 13.33% |
| bookEarlyClub ignore school | 0.0 | 0.0 | 3.3 | 6.7 | 19.2 | 40.42% | 7.92% |
| bookEarlyClub skip all | 0.0 | 0.0 | 3.3 | 6.8 | 19.5 | 41.50% | 8.08% |

Grades impose costs without blocking team selection. For example, seed
40638 with `all-round skip all` wins IOI gold with five failed credits,
15 make-up weeks and a final grade of 1. The same student with
`all-round` has no failed credits and wins silver. Different activities
can change later events and the papers drawn.

In the `all-round cram` group, 91/1,200 careers made the team
without a failed credit or a single study slot, including 19 IOI golds.
The cram plan won 21 golds in 108 IOI entries overall (19.4%), above
the 15% target. Its national team rate exceeded regular study by 2.42
percentage points (approximate paired 95% interval +0.97 to +3.86).
School penalties and team selection rules are unchanged. Combining
the early book and club plan with cram school gives a team rate of
13.33%, 1.98 times the grinder's rate. This exceeds the 1.5× goal.
For the same club plan, changing only study to cram school added 3.58
percentage points (approximate paired 95% interval +1.72 to +5.44).

#### Earlier tuning runs

The stat-tuning playtest (150 games each, seeds 9000 on) that started the
retuning below, and the same plans after it (300 games):

| plan | before 一階 / 二階 / 國手 | after 一階 / 二階 / 國手 | after burnouts, grades |
|---|---|---|---|
| grinder | 81 / 36 / 8.7% | 69 / 37 / 8.0% | 0, 62 |
| balanced | 57 / 12 / 2.0% | 53 / 21 / 2.0% | 0, 78 |
| 只刷題 | 88 / 47 / 13.3% | 22 / 3.3 / 0% | 0, 59 |
| 只刷題, ignore school | 92 / 58 / 23.3% | 14 / 2.3 / 0% | 0, 2 |
| 只刷題, no relief | 88 / 47 / 13.3% | 5.7 / 0 / 0% | 11.3, 60 |
| mixed (刷題 3 : 線上 1 : 對拍 1 : 補題 1) | 79 / 17 / 0.7% | 27 / 7 / 0.3% | 0, 59 |
| all-round (the grinder's mix as a plan) | — | 66 / 36 / 6.7% | 0, 60 |
| all-round, ignore school | — | 63 / 33 / 6.3% | 0, 3 (40% 暑修常客) |

IOI, grinder: before, every entrant medalled and 47–67% of entries were
gold (gold in 5–14% of games for the 只刷題 plans); after, pooling 1,200-game
runs on seeds 9000 and 20000, 18% gold, 32% silver, 32% bronze, 18% no
medal (158 entries), gold in 0.8–1.6% of games against a narrow field
(mean 69, sd 8). That field was dropped when merging with the IOI paper
bank. The current model uses the bank's wide field (mean 62, sd 15,
weaker entrants spread out by `makeIoiNpc`) with general 1. The pre-update
run on `d56ba58` for seeds 9000–9599 gave the grinder 7 gold, 24 silver
and 12 bronze in 43 entries.

Measured after the 「題目相關」 changes: subtasks ≥ 2 everywhere, TOI 4–7
subtasks, multi-topic problems, and subtask time scaled by point share
(`pointsFactor` in contest.ts: a 5-point subtask is quick, a 50-point one is
most of the problem). Before that scaling, many-subtask TOI problems turned the
camps into a race against the clock where skill barely mattered.
Re-measured after the 「比賽機制」 changes (reading costs time, subtask sets,
failures no longer lock a whole problem, which made the field about 1.4×
stronger on TOI problems).
Re-measured again after making failed subtasks retryable (before retuning,
retries pushed grinder to 56% 二階 and 16% 國手).
Re-measured after the weighted selection (before retuning: grinder 44% 二階,
12% 國手).
Re-measured after the player's auto play switched to what the player can see
(believed topics, estimated difficulty; NPCs keep true values): no retuning,
the player just plays a little worse (casual 全國賽 25% → 18%).
Re-measured after the TOI camp mocks went from 4 to 5 hours (before, on the
same code: grinder 43% 二階, 8.6% 國手; the field gains more from the extra hour).
Re-measured after home regions (the 區賽 sends the region's top 4–9 instead of
the top 12 of 80, see `data/regions.ts`) and the 47 ± 1 NHSPC with fixed
awards (一等 3, 二等 7, 三等 10: the top 10 go straight to 一階, where the old
top 16% of 100 sent 16). Before retuning (NHSPC mean 48) on 40 games: grinder
38.5% 二階 / 8.5% 國手, balanced 62% 一階. Reaching 全國賽 is now harder for
weak players (casual 22% → 9%) and about as hard in every region, since each
region's field scales with its quota (balanced 77–86% per region, grinder
97–99%, `npm run simulate -- --region=east`).
Re-measured after 實作 became a general skill (§3.1): 8 topics instead of 9
share the training, so before retuning topic skills ran higher and grinders
also gained from a high impl stat (40 games: grinder 69% 二階 / 27.5% 國手,
balanced 66.5% 一階). Retuned: `LEARN_RATE` 0.43 → 0.39, the impl growth
halved (a grinder ended 高三 near 106), 初選 field 40 → 38 and 一階 field
62 → 63. Skill y1/y2/y3 is now the average of the 8 topics (impl not
included).
With the school banks, shorter tasks let more opponents finish several
problems. We eased regional B–E and lowered the regional field mean from
31 to 26 across all nine regions. Quotas, field sizes and both contestant
policies stay the same. In 1,000 paired seeds per region, a balanced
level-47 entrant qualified 79.3% of the time (77.9% before, equal weight
per region). Over three years the balanced planner reached NHSPC in 80.5%
of games (86% before, 40 seeds per background). A separate 100 seeds per
background gave 81.6% (86.4% before). At NHSPC a level-60 entrant earned
a bye in 63.8% of contests (76.7% before). Run `scripts/schoolBalance.ts`
with and without `--generated` to compare single contests.

Field means after retuning: 區賽 26 · NHSPC 51, sd 15 · 初選 38 · 一階 56 (29 NPCs,
general 1) · 二階 = the 一階 cohort + 6 skill (`cohortGrowth`) · APIO 55
(general 1) · IOI 62, sd 15 (general 1)
before adjustment.
For sampled IOI opponents whose eight topic skills average below 50, subtract
1.35 times the gap to 50 from each topic and the field's general share (1 at
the IOI) of that adjustment from
speed, implementation and debugging. Each stat has a floor of zero. This
widens the spread at the bottom without changing stronger entrants.
Field means are strengths on the game's scoring curve; they sit somewhat above
the literal skill scale in §3.1 because more partial credit is now available.

Re-measured after parents, 好感 and 公假 (§3.4); no retuning. The grinder
(asks at ≥ 50%) gets about 4–5 公假 weeks a game, the balanced player (asks
at ≥ 60%, keeps 好感 higher with its grades) about 12. Before (40 games):
grinder 45.5% 二階 / 10.5% 國手, balanced 55% 一階; after, 40 games: grinder
43.5% / 7%, balanced 64% 一階; the 100-game numbers in the table are inside
the targets (grinder 二階 25–40%, 國手 3–8%; balanced 一階 40–60%).

Re-measured after the stat tuning (§3.1, §3.4: impl growth doubled and
stronger in contests, every skill capped at 100, rating milestones, 公假
from 好感 40, a better book and club). Before, on the same seeds (100
games): grinder 97% / 70% / 32.8% 二階 / 5.2% 國手, balanced 81% / 30.4% 一階
(already below target after the school banks), casual 21% 全國賽,
gradesFirst 8.2%, reckless 53% / 6.2% and 12.6 burnouts. Before retuning:
grinder 47% 二階 / 11.2% 國手 (impl near 90 by 高三 and more 公假),
balanced 47.8% 一階 (the book and club, more 公假). Retuned: the 一階
field mean 63 → 67, which moves only the camps (二階's field is the cohort +
4). Weak players reach the 全國賽 more often (casual 21% → 38%,
gradesFirst 8% → 20%): impl and the club help most on the short 區賽 papers.
The grinder now gets about 7 公假 weeks a game (12 asks), the balanced
player about 17 (24 asks).

Re-measured after **each activity got its role, stress and school got a
cost, and the top fields got their contest craft** (§3.1; the playtest
above). Before retuning, the general stats of everyone dropped from ~100 to
50–90 while the camp, APIO and IOI fields gained theirs: grinder 76% 全國賽,
27% 一階, 0 二階 with the old persona; with the new grinder (a weighted mix
of 培訓班 1 : 刷題 2 : 社課 1 : 線上比賽 1 : 練對拍 1, a break above 50
stress, grades kept above 62) on the old fields 52% 一階, 6% 二階. The
balanced persona now takes its break above 40 stress (was 45), goes to the
club every other school week and rotates 線上比賽 / 練對拍 / 線上比賽 / 補題
in its third slot. Retuned:
一階 67 → 56, 初選 38 → 36, 二階 `cohortGrowth` 4 → 6, IOI 62 / sd 15 →
69 / sd 8 (later reverted to the paper bank's 62 / sd 15, general 1; see
the IOI paragraph in §3.3). Weak players reach the 全國賽 less often (casual 38% → 23%,
gradesFirst 20% → 10%): 刷題 no longer brings speed and impl for free.
The reckless persona (no breaks at all) now burns out about every 7 weeks
(12.5 → 22 a game), which is the intended lesson of the new stress.

Talent is log-normal (median ≈ 0.97, clamped 0.6–1.6), so prodigies are rare.

### 3.4 Parents, 好感 and 公假

From the user's notes 「爸媽不要一直不高興」 and 「請公假」.

* **Parents** (`player.parents`, `core/parents.ts`): rolled in `newGame` after
  the region: 嚴格 `strict` 45%, 不太管 `handsOff` 20%, 慢慢放寬 `warming` 35%.
  **Hidden**: no screen or message names the type; the player learns it from
  how the parents react to a bad exam (< 60) or the random 'parents' event
  (grades < 60). strict: upset, stress +12 (as before). handsOff: a shrug, no
  stress. warming: upset × (1 − results / 4), where results = 晉級 + 獎 so far
  (softer lines in between, supportive ones at 0), and never upset once on the
  national team (「我都當國手了還不高興」).
* **好感** (`player.favour.teacher / parents`, 0–100): starts at 55 / 50
  + (grades − 70) / 2 and grows the same for every parent type, so no number
  on the player panel gives the type away; only the loss after a bad exam
  differs (the intended clue, with the parents' lines). Exam ≥ 85: +6 / +6;
  60–84: +2 / +2; < 60: teacher −6, parents −8 × upset (hands-off 0). 社課 +1
  teacher per slot; grades < 50: teacher −1 a school week. Each award or
  晉級: teacher +6 (was +4), parents +3. National team +10 / +10. Each
  online rating milestone (1400 / 1700 / 2000, the first time; §3.1):
  teacher +3. All of these are the same for every parent type.
  The panel shows each week's change (from the history snapshots) and, right
  after asking for 公假, what that cost.
* **公假** (`game/leave.ts`): once a school week when both 好感 ≥ 40
  (`LEAVE_MIN_FAVOUR`, was 50: a grinder's teacher 好感 used to sink below
  50 by 高二 and stay there).
  `leaveBlock` says why it can't be asked, and the week screen shows it:
  `busy` (game over or a contest waiting), `vacation` (放假中), `asked`
  (這週已經請過了), `camp` (a missSchool camp the player is in, which already
  costs grades: 這週本來就不用上課), `burnout` (every slot is rest: 先休息吧),
  `favour` (老師和家長的好感不夠). Chance = 0.10 + 0.60 × nearness +
  0.25 × (lower 好感 − 40) / 60, clamped 5–95%; nearness is 1 in the week of
  the next contest the player is entered in or eligible for and 0 at 8 weeks
  or more (「任一周都可以請，但是越接近比賽成功率越高」). Granted: 6 slots that
  week, grades −2.5, 好感 −3 / −1; denied: 好感 −6 / −3. `requestLeave` sets
  `state.leave`; the week's log says how it went and clears it. Saves from
  version 4 get parents from the seed (`parentsFromSeed`, same odds, no rng).

## 4. The Taiwanese pipeline (as modeled)

Updated after the research in §8. The values match the **2026** rules as reported by those sources,
except where the user's own notes (a first-hand account of the contests,
2026-12) say otherwise: problem counts, the 初選 format and the camp
structure come from those notes, which outrank the web sources.

| When (approx.) | Event | Entry | Outcome in game |
|---|---|---|---|
| Oct / Jan / Jun | **APCS** 大學程式設計先修檢測 | open | Concept 1–5, implementation 1–5 (0–400 pts). Implementation ≥3 lets you enter TOI 初選; ≥4 unlocks the training program. |
| Oct | **區賽** 分區複賽 | open (real: 校內初賽 first), in the game's home region | The region's 資訊科 quota → 全國賽 (115學年度: 臺北 9, 新北 / 桃竹苗 / 中投 7, 高雄 5, 彰雲嘉 / 臺南 4, 東區 / 高屏 2; 47 in all). Field 60–80 in a typical region, fewer in the small ones (`data/regions.ts`) |
| Dec | **全國賽** NHSPC final | via 區賽 | 47 ± 1 contestants, 9–11 problems (varies by year), 5 h. 一等獎 3, 二等獎 7, 三等獎 10 (no 佳作). **一、二等獎 (10) → straight to TOI 一階 (免初選)** |
| early Mar | **TOI 初選** | APCS 實作 ≥3, or NHSPC finalist | 5 problems, 3 h, online, C++ only, 4–7 subtasks each. Top 24 → 一階 |
| mid–late Mar | **TOI 一階選訓營** | ~30 (official: 28–30), from 初選 plus NHSPC 一、二等獎 | ~2-week camp, 2 contests (一模, 二模) a week apart, 4 problems × 5 h each (4–7 subtasks per problem). Ranked on **複選 = mocks 80% + 平時成績 20%**. Top 12 → 二階. Misses school; 二模 lands on 段考 week. |
| mid–late Apr | **TOI 二階選訓營** | 12 | ~2-week camp, 2 contests (一模, 二模) a week apart, 4 problems × 5 h each (4–7 subtasks per problem), the same people as 一階's top 12. **第二階段 = mocks 75% + 平時 15% + APIO 10%**. The team is picked after APIO: **決選 = 複選 40% + 第二階段 60%**, top 4 → IOI. Finishing 二階 → 推薦入大學 |
| May | **APIO** | 二階 members | Taiwan's top six including ties are eligible for medals. Every score counts for **10% of 第二階段**. Without an APIO result by June 1, its 10% goes 5% to mocks and 5% to 平時 |
| Jan (高三) | **學測** | — | Score /60 from grades |
| Jul–Aug | **IOI** | 4 國手 | 2 days × 5 h × 3 problems. Medal → 保送 / 推薦 |

### Facts still to verify

* 區賽 field sizes per region (the quotas are 115學年度's, hackmd.io/@aacp/115nhspc_info; the field sizes outside a typical 60–80 are a guess)
* whether the NHSPC final also has a practice day (模擬賽) before the real contest, as write-ups suggest
* whether 高三 students can still be selected for that summer's IOI (a 2026 IOI silver medalist made the team in 高三, so probably yes)

We should keep the real *structure* and contest names, but keep every person
fictional. Real training programs and schools are generic in-game for now
(「大學演算法培訓班」, 「資訊社」). Decide whether to name real ones
(資訊之芽, 建中/北一女/附中/竹中/台中一中/南一中/雄中 clubs, TIOJ, ZeroJudge).

## 5. Brainstorm — ideas not yet built

### Gameplay depth
* **Interactive contest mode.** Instead of auto-resolving, the player makes
  calls during the contest: read all problems first? Go for the subtask or the
  full solution? Stress-test or submit? Switch problems when stuck? Spend 20
  minutes on a hunch? Turn the greedy AI's decisions into choices at key moments.
* **Contest personalities.** Some archetypes: the speed demon, the "full
  solution or nothing" perfectionist, the subtask farmer. Each is good in
  different formats (IOI-style partial scoring vs ICPC all-or-nothing).
* **Knowledge cards / technique tree.** Below each topic, concrete techniques
  (前綴和, 二分搜, 線段樹, 樹DP, 單調隊列, LCA, KMP, 凸包…) unlocked by study.
  Problems require specific techniques: "you didn't know 斜率優化" is a far
  better story than "skill too low".
* **Wrong-answer flavor.** Each bug is a real CP sin: 忘記開 long long,
  陣列開太小, 多筆測資沒清空, 輸出格式多一個空白, 遞迴深度 stack overflow, `#define int long long` TLE.
* **Rating & online ladder.** Codeforces-like rating with color tiers. Rivals
  appear on the same leaderboard.

### People
* **Rivals and friends.** A handful of named, fictional NPCs with their own
  growth curves, who appear in the same contests: the 建中 prodigy, the quiet
  南部 student who self-taught on ZeroJudge, your club 學長. Relationships give
  study buffs, team practice, and drama (a friend qualifies, you don't).
* **資訊社.** Become 社長 in 高二: teach juniors (lowers your own study time,
  raises motivation), organize 社內賽, write problems.
* **Parents and teachers.** A parental "trust" meter. Good grades buy freedom.
  A supportive 資訊老師 can nominate you and unlock resources.
* **Romance / crushes.** Optional and light, the 青春 sim flavor.

### Taiwan flavor
* 颱風假 (done), 過年紅包 & relatives (done), 地震 (done)
* 補習班 schedule conflicts, 晚自習, 校慶 / 運動會, 畢業旅行
* 7-11 補給, 手搖飲 as consumable buffs (sugar level = energy vs crash)
* 選訓營 life at the camp: dorms, late-night Discord, 學長姐 coaches
* Exam-week moral dilemma: TOI 一階 lands right on 段考

### Progression & meta
* **Prologue (國中):** start in 國二/國三 with APCS and middle-school contests.
* **University act (大學):** NCPC 全國大專電腦軟體設計競賽, CPE, TOPC,
  ICPC Asia regionals (Taipei / Taoyuan / Taichung), ICPC World Finals.
  Three-person team composition becomes the new core mechanic.
* **Admissions endgame:** 繁星 / 申請入學 (學測 + APCS + 學習歷程) / 特殊選才
  / 保送, with outcomes based on your whole record.
* **New Game+ / legacy:** your past character becomes an NPC 學長姐 who
  coaches the next one.
* **Achievements:** "AC on the last minute", "Survived 3 typhoon days",
  "Never went to 補習班", "IOI without 培訓班".

### Presentation
* Bilingual 繁中 / English (scaffolded).
* Pixel-art or visual-novel portraits, plus a calendar wall view.
* Fake judge UI for the contest view: verdict stream, scoreboard freeze, the
  "last-hour scoreboard unfreeze" moment at award ceremonies.

## 6. Roadmap

1. **Foundations (this commit):** data-driven core, contest sim, full three-year
   loop, endings, save/load, bilingual UI, tests, balance script.
2. ✅ **Interactive contest mode** (`contestSession.ts`, `src/ui/screens/contest/`), the research content from §8, and balance personas
3. **Make choices matter:**
   * stress/burnout tuning (done, §3.1: practice without breaks burns out; the personas that take breaks never do)
   * a registration step for optional contests
   * grade-based parental restrictions
4. **Technique tree** replacing pure topic numbers in problem requirements.
5. **Rivals & social layer.**
6. **Art pass and writing pass** (event text library, more endings).
7. **大學 / ICPC expansion.**

## 7. Open questions

* Real school names, or fictional stand-ins?
* How punishing should grades be? Is 學測 a real alternative win condition?
* Tone: wholesome slice-of-life, or satirical about Taiwanese education pressure?
* Web (current) only, or also desktop/mobile wrappers later?

## 8. Research notes: contestants' write-ups (心得文)

Read on 2026-12-23. Write-ups are from real people: **use them for texture
and patterns only; every in-game character stays fictional.**

### Recurring themes → game mechanics

| What contestants write about | Mechanic idea |
|---|---|
| "先拿部份分再去想滿分解", "不要在一題燒太久" | Subtask-first is *the* strategy. The interactive contest mode should make "chase the full solution" tempting and usually wrong. |
| Picking the problem you think is easier, then going back to the harder one anyway; starting from pD/pE instead of pA | A "read all problems" action in contest mode; misjudging difficulty as a stress effect |
| Left debug output in; submitted the wrong file; forgot `greater<>()`; n = 1 edge case; reused the subtask-2 idea on subtask 3 and blew the query limit; MLE on a segment tree; the brute force itself was wrong (caught by 對拍) | Implemented as `src/data/bugs.ts` WA reasons. Future work: a "stress-test" (對拍) action that costs time and lowers the bug chance |
| An upload-interval limit blocking a last-minute fix | Submissions need a 3-minute gap, but the limit is lifted for the last 15 minutes, as in the real contests |
| Missing the cutoff by a few points ("就差這麼一點點", 8 points short of 二階) | The ranking screen should show the gap to the cutoff prominently. That moment *is* the drama. |
| Spending the first days alone in the hotel room before finding the camp lounge (交誼廳); 桌遊, 狼人殺, 日麻 at night, anime on the big screen; "這兩個禮拜，絕對是我高中三年最難忘的回憶" | Camp as a social mini-arc: friendships formed at camp give motivation and stress relief |
| Camp routine: 聽課/寫題/virtual OI → 午餐 → 聽課 → 晚餐 → 耍廢. Hotel near 台北車站 / 師大, shuttle bus | Camp weeks could be a special scene with their own activity set |
| Crying alone on the shuttle bus after being cut; "高中就好像少了一半" | A post-elimination event chain: motivation crash, with a chance to resolve and come back next year |
| NHSPC in December collides with 段考 and 模擬考: "不然我大概會沒有大學可以讀" | The school-vs-contest trade-off is the core tension (already modeled) |
| Being chosen for the national team only in 高三 after years of camps; a medalist sick at the IOI one year who came back the next | The multi-year comeback arc is a common real story and should be a visible path |
| Starting points vary: Scratch in 6th grade → LeetCode in 8th grade → TOI in 高一; or almost nothing in 高一 until a teacher pushed them into a contest | Supports the background system, plus a "teacher invites you to the regional contest" event |
| A 2016 gold medalist: "you can't keep up with schoolwork and also make the team"; the guaranteed admission (保送) is what justified going all in | 保送 / 推薦 should be shown up front as the payoff that justifies sacrificing grades |
| 特殊選才: the CS programs at top universities effectively require NHSPC finals or better; APCS 實作 4–5 alone is "不夠看"; many applicants end up waitlisted (備取) | An admissions endgame with portfolio (學習歷程), interviews and waitlists |
| A note that "高職生別碰競程", since vocational students can't enter NHSPC | Possible vocational-school background as a hard mode |
| Little comic moments: opening 9 problem tabs froze the contest system; an alarm that only rang on weekdays; coffee spilled on the high-speed rail; a contest starting late because staff never showed up; a TIOJ April Fools contest | Random events for contest day |

### One contestant's full arc: 蛋餅的競程隨筆 (read 2026-12-23)

A single blog that covers a whole career: NPSC in 國中 → 科學班 → TOI 2020 →
IOI 2020 and IOI 2021 (gold) → judging and ICPC in university. It is the best
reference we have for a **long-arc story**.

| Observation | Game idea |
|---|---|
| Path from 國中: NPSC (a team contest) → 板中 camp → TOI 初選. The 2018 初選 was unusually easy and needed 400+/500 to make 一階 | 國中 prologue: a team contest plus a camp invitation route into 初選. Cutoffs that swing year to year with problem difficulty |
| **IOICamp**: 5 days in winter, lectures in the morning and contests in the afternoon, a fun contest, individual contests and 3-person team contests | New winter-break event: a team contest, with team-up choices among NPCs |
| 一階 lasted 14 days in a hotel; nights of 拿破崙 and 狼人殺; "晚上看到好多人在刷題，我超怕" | Peer pressure at camp: seeing others grind raises stress unless you have friends |
| 2020–21 under Covid: 二階 mostly online, 防疫公假, the national training camp cancelled ("國培燒雞"), practice over Google Meet | Era setting or random year modifier: online camps get fewer social buffs |
| **國培**: about three weeks of training before IOI across 台南, 新竹 and 台北, including virtual IOI2017 (a heavy loss) | A summer phase between 二階 and IOI |
| IOI gold came from constant-factor optimization: memory blew up at n = 400000 and a rewritten layout fixed it. Partial points came from heuristic hacks ("唬爛就是爽") | Contest-mode actions: **壓常 (optimize the constant)** and **唬爛 (heuristic hack for partial points)** |
| "找不到不存在的bug是理所當然": 50 minutes debugging when the test data itself was wrong | Rare contest event: bad test data, rejudge, extra time |
| "輸在DP沒有想好" | The post-contest review screen should name the topic that cost you |
| 科學班: being an IOI representative exempts you from the 資格考, but failing 國文, 歷史 and 體育 credits is a real risk; 專題 is a heavy obligation | Background "科學班": mandatory 專題 slots, a credit-failure risk, and 國手 perks |
| NPSC no longer exists (its last edition was 2024) | Era-dependent contests: the calendar can change by year |
| "奧林匹亞回歸症候群": the hollow feeling of returning to normal school life after camp | A post-camp event: a motivation dip, and grades take time to recover |

Note: this blog mostly confirms camp texture. It does not confirm the
2026 numbers (34 / 12 / APCS ≥ 3), which come from the guide above.

### Contest diaries, 高一 to 高三: wiwiho.me (read 2026-12-25)

Eleven posts by one contestant: 北市賽 2020–21, NHSPC 2020–21 and the 2020
mock, NPSC 2021, APIO 2020–22, IOI 2021–22. The best source so far for
**區賽 and APIO**, which nothing else covered. Events built from it are in
`src/data/blogEvents.ts`.

| Observation | Game idea |
|---|---|
| 北市賽 2020: 5 problems × 100; 2021: 6 problems, the last output-only with 10 subtasks; about 3 h. A printed codebook is allowed, so the template is typed first | 區賽 problem count can vary by year (5–6); an output-only problem where 唬爛 is the intended play. Event `codebook` |
| 北市賽 2020: 400 points tied ranks 2–10, broken by submission count at the last score change, so extra tries on a zero-point problem cost places | Ties broken by penalty: a reason not to spam 唬爛 on a hopeless problem |
| 北市賽 2020: a statement changed mid-contest and the test data broke the stated limit (caught with an `assert`) | More contest-day events: a 公告 that changes a problem, and an `assert` that reveals bad data |
| 北市賽 2021: an hour spent on a full solution when brute force was worth 80; a Gaussian-elimination idea dropped as "too slow" that was the intended solution | The review screen can point at the cheap subtask you skipped. Event `brute_force_80` |
| 全國賽模擬賽 2020: a 5 h, 8-problem mock days before the final, with its own award-tier reference cutoffs | Settles §4's "practice day before NHSPC" question: yes (at least from 2020). Event `nhspc_mock` |
| NHSPC 2020: Friday + Saturday, out-of-town contestants put up in a university guesthouse, games in one room at night; phones kept until results, so people ask each other's scores | A social night before the final. Event `guesthouse_night` |
| NHSPC 2020 and 2021: 9 problems, OI-style, not sorted by difficulty; "read everything first" | Matches §4 (9–11). Supports the 讀題 action |
| NHSPC 2021: about 5 h, no materials, organiser's ballpoint pens only, a signed log sheet for each water or restroom break; avoided a problem that "looked classic", solved it 10 s after the end; 4th place two years running | Restroom breaks could cost minutes. The 4th-place sting: event `fourth_again` (NHSPC rank 4–5, just past the 3 一等獎; 「又」 only if an earlier final ended the same way) |
| NHSPC 2020: one year without even a 三等獎, the next year 4th; nerves fall after harder contests | The comeback arc again (already a hook) |
| NPSC 2021 (team, online, 9 problems): one teammate reads from the front, one from the back; a misleading scoreboard made a team skip an easy problem | Team contests (IOICamp) could use "follow the scoreboard" as a gamble. Event `team_read_order` |
| APIO 2020 (online, 5 h × 3 problems, the country picks its window) in 高一; reference materials allowed; a debugger issue cost half an hour | Matches §4. APIO is open-book: impl matters less, ideas more |
| APIO 2021 (online, 3 problems with 7–8 subtasks each): the judge queue jammed and last-minute submissions caused extensions; silver by 1 point; warned that a weak APIO counts in the selection | `judge_queue` exists. APIO's 10% in 第二階段: event `apio_counts` |
| APIO 2022: on site with your own laptop (charger forgotten), 251/300, 1st in Taiwan, 6th overall | A pre-contest "forgot the charger" mishap like `hsr_delay` |
| IOI 2021 (online from two test sites, 國培 cancelled, a 2 h practice round): silver, one 20-point subtask short of gold; deleted a DSU that turned out to be needed | The gap-to-cutoff display matters at IOI too; a "deleted the wrong code" WA reason |
| IOI 2022 (高三, the last high-school contest): 2 days × 3 problems × 5 h, no phones or live scoreboard; misread a problem and lost an hour; "move on when stuck"; the lowest-scoring gold | Supports §4 (高三 students can go to IOI). A misread-statement bug in contest mode |
| Restroom breaks to unstick (APIO 2022, IOI 2021: a proof found there; IOI 2022: a dash in the last 10 minutes) | Event `restroom_proof` |
| APIO 2020: at the end of 高一, pleased with a year's rating climb | Event `year_in_review` |

### Sources

A reader-facing copy of this list, grouped by type, is in [SOURCES.md](SOURCES.md).

* **The user's own notes (first-hand account, 2026-12)**, the top source:
  全國賽 has 9–11 problems; TOI 初選 has 5; 一階 and 二階 each have two
  contests a week apart, 4 problems each. These override the web sources below.
  Later notes (2026-12) on problems: no problem should be a single 100-point
  subtask, TOI problems should have relatively many subtasks, and problem
  titles need more variety (see §3.2).
* [2021 TOI 心得 (HackMD)](https://hackmd.io/@LittlePants/SyYgZ5aVO)
* [2022 TOI 2 模 心得 (LittleCube)](https://littlecube8152.github.io/posts/toi-2022-2nd-mock/)
* [2022 NHSPC 全國賽 + 模擬賽 (LittleCube)](https://littlecube8152.github.io/posts/nhspc-2022-final/)
* [2019 NHSPC 全國模擬賽心得 (HackMD)](https://hackmd.io/@SorahISA/rJsdmBsTB)
* [資奧完整指南: 選訓流程、資格與升學 (2026)](https://aacpschool.com/guide/toi-guide/). A commercial site; it cites the official notices, so treat its numbers as secondary.
* [蛋餅的競程隨筆](https://omeletwithoutegg.github.io/): [TOI-1!](https://omeletwithoutegg.github.io/2020/04/30/TOI-1/), [TOI-2!](https://omeletwithoutegg.github.io/2020/05/07/TOI-2/), [IOICamp 2020](https://omeletwithoutegg.github.io/2020/01/25/IOICamp-2020/), [IOICamp 2021](https://omeletwithoutegg.github.io/2021/02/06/IOICamp-2021/), [IOI2021](https://omeletwithoutegg.github.io/2021/07/01/IOI2021/), [after IOI 2020](https://omeletwithoutegg.github.io/2020/10/06/after-IOI/), [科學班三年](https://omeletwithoutegg.github.io/2021/08/13/ckcos-10th/), [Farewell NPSC](https://omeletwithoutegg.github.io/2025/07/14/farewell-npsc/). Not yet read, for the 大學 act: [ICPC WF Luxor](https://omeletwithoutegg.github.io/2024/04/25/icpc-wf-luxor/), [ICPC Korea Regional 2024](https://omeletwithoutegg.github.io/2024/11/22/icpc-korea-regional-2024/)
* [wiwiho.me](https://wiwiho.me/) (北市賽, NHSPC and its mock, NPSC, APIO, IOI, 2020–22): the 11 posts are listed in [SOURCES.md](SOURCES.md)
* [114 特選心得總彙整](https://youtong0826.github.io/%E7%89%B9%E6%AE%8A%E9%81%B8%E6%89%8D-exp/index.html)
* News: [IOI 2026 1金2銀1榮譽獎 (自由)](https://news.ltn.com.tw/news/life/breakingnews/5541501), [IOI 2026 (教育人傳媒)](https://www.educatorfocus.com.tw/News/Detail/0E8913938AF06A4B), [IOI 2022 2金2銀 (TBO)](https://tbotaiwan.com/ioi-2022/)
* Not readable (server down, blocked, or DNS failure), worth retrying later:
  * [TOI2019 選訓營心得](https://blog.tommydong.live/2019/03/31/TOI2019-選訓營心得/)
  * [TOI 2019 入營考](http://blog.tommydong.live/2019/03/09/TOI-2019-PRE/)
  * [2016 TOI 第二週心得](https://chino.taipei/diary-2016-0330TOI選訓營第二個禮拜心得/)
  * [iThome 『資奧』IOI](https://ithelp.ithome.com.tw/articles/10290239)
  * [中時 2016 金牌專訪](https://magazine.chinatimes.com/gfamily/20180213002635-300404)
* Not found: 區賽 write-ups outside 臺北 (APIO and 北市賽 are now covered by wiwiho.me). PTT, Dcard and Discord are worth a manual look.
