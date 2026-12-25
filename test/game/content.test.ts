import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/core/rng.ts';
import { createPlayer, addQual } from '../../src/core/player.ts';
import { newGame, advanceWeek, isEligible } from '../../src/core/game.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { TOTAL_WEEKS, WEEKS_PER_YEAR, weekInfo } from '../../src/core/calendar.ts';
import { ENDINGS, evaluateEnding } from '../../src/core/ending.ts';
import { ACTIVITIES, isAvailable, performActivity } from '../../src/core/activities.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { RANDOM_EVENTS } from '../../src/data/events.ts';
import { HOOKS, PROJECT_GRACE_WEEKS } from '../../src/data/hooks.ts';
import { CONTEST_DAY_EVENTS } from '../../src/data/contestDayEvents.ts';
import { BACKGROUNDS } from '../../src/data/backgrounds.ts';
import { bilingual, makeCtx } from '../support/events.ts';
import type { ActivityId, BackgroundId, Ctx, FinalizedResult, Message } from '../../src/core/types.ts';

const allBilingual = (msgs: Message[]) => msgs.every(bilingual);

function stateAt(week: number, opts: { seed?: number; backgroundId?: BackgroundId } = {}) {
  const s = newGame({ seed: opts.seed ?? 5, backgroundId: opts.backgroundId ?? 'ordinary' });
  s.week = week;
  s.player.grade = weekInfo(week).grade;
  return s;
}

test('科學班 background sets the scienceClass flag and unlocks 專題', () => {
  const p = createPlayer({ rng: createRng(1), backgroundId: 'science_class' });
  assert.equal(p.flags.scienceClass, true);
  assert.ok(isAvailable(p, 'project'));
  const other = createPlayer({ rng: createRng(1), backgroundId: 'ordinary' });
  assert.ok(!other.flags.scienceClass);
  assert.ok(!isAvailable(other, 'project'));
});

test('skipping 專題 too long triggers the advisor penalty; doing it resets the counter', () => {
  const s = stateAt(5, { backgroundId: 'science_class' });
  const p = s.player;
  const hook = HOOKS.endOfWeek.find((h) => h.name === 'scienceProject');
  const ctx = makeCtx(s);
  p.flags.projectIdle = PROJECT_GRACE_WEEKS;
  hook!(s, weekInfo(5), ctx);
  assert.equal(p.flags.projectWarnings, 1);
  assert.ok(p.flags.projectIdle < PROJECT_GRACE_WEEKS);
  performActivity(p, 'project', ctx);
  assert.equal(p.flags.projectIdle, 0);
  assert.equal(p.flags.projectProgress, 1);
  assert.ok(allBilingual(ctx.messages));
});

test('對拍 practice raises debugging more than any other activity', () => {
  const gainOf = (id: ActivityId) => {
    const p = createPlayer({ rng: createRng(2) });
    p.flags.trainingClass = true;
    p.flags.scienceClass = true;
    const before = p.debug;
    const s = { rng: createRng(3) };
    performActivity(p, id, { rng: s.rng, focus: 'dp', say() {} } as unknown as Ctx);
    return p.debug - before;
  };
  const st = gainOf('stresstest');
  for (const id of Object.keys(ACTIVITIES) as ActivityId[]) if (id !== 'stresstest') assert.ok(st > gainOf(id), id);
});

test('IOICamp: entry rule and it fires in winter break for an eligible player', () => {
  const p = createPlayer({ rng: createRng(1) });
  const ev = SCHEDULE.find((e) => e.id === 'ioicamp');
  assert.ok(weekInfo(ev!.week).vacation);
  assert.ok(!isEligible(p, ev!, 0));
  addQual(p, 'nhspc', 0);
  assert.ok(isEligible(p, ev!, 0));
  assert.ok(!isEligible(p, ev!, 1));
  p.apcs = { conceptLevel: 3, implLevel: 4, implScore: 260 };
  assert.ok(isEligible(p, ev!, 1));
  assert.deepEqual(CONTESTS.ioicamp.awards, []);
  assert.equal(CONTESTS.ioicamp.qualifies, undefined);

  const s = stateAt(ev!.week);
  addQual(s.player, 'nhspc', 0);
  advanceWeek(s, autoPlan(s));
  assert.ok(s.results.some((r) => r.contestId === 'ioicamp'));
  assert.equal(s.player.flags.ioicampCount, 1);
  assert.equal(s.player.flags.campCount, 1);
});

test('國培 runs for players who made the IOI team that year only', () => {
  const weeks = SCHEDULE.filter((e) => e.id === 'national_training').map((e) => e.week);
  assert.equal(weeks.length, 3);
  const ioiWeek = SCHEDULE.find((e) => e.id === 'ioi')!.week;
  assert.ok(weeks.every((w) => w > SCHEDULE.find((e) => e.id === 'toi2')!.week && w < ioiWeek));

  const run = (qualified: boolean) => {
    const s = stateAt(WEEKS_PER_YEAR + weeks[0]);
    if (qualified) addQual(s.player, 'ioi', 1);
    else addQual(s.player, 'ioi', 0); // last year's team doesn't count
    for (let i = 0; i < 3; i++) advanceWeek(s, { plan: ['rest', 'rest', 'rest', 'rest', 'rest', 'rest'], focus: 'dp' });
    return s.player;
  };
  const yes = run(true);
  const no = run(false);
  assert.equal(yes.flags.nationalTraining, 3);
  assert.equal(no.flags.nationalTraining, undefined);
  assert.ok(yes.skills.dp > no.skills.dp + 2);
});

test('camp hooks: friends, peer pressure, blues, elimination and comeback', () => {
  const s = stateAt(33);
  const p = s.player;
  const info = weekInfo(33);
  const cut = { rank: 30, fieldSize: 34, qualified: null, score: 50, maxScore: 800 } as FinalizedResult;
  const ctx = makeCtx(s);
  // Run the camp several times so the friendship roll succeeds at least once.
  for (let i = 0; i < 6 && !p.flags.campFriends; i++) {
    for (const h of HOOKS.afterContest) h(s, cut, CONTESTS.toi1, info, ctx);
  }
  assert.equal(p.flags.campFriends, true);
  assert.equal(p.flags.firstCutYear, 0);
  assert.equal(p.flags.comeback, true);
  assert.ok(p.flags.blues! >= 1);

  // Blues tick down over the following weeks and clear their flags.
  const blues = HOOKS.endOfWeek.find((h) => h.name === 'olympiadBlues');
  for (let w = 34; w < 38; w++) {
    s.week = w;
    blues!(s, weekInfo(w), ctx);
  }
  assert.equal(p.flags.blues, undefined);
  assert.equal(p.flags.bluesFrom, undefined);

  // Comeback bonus at the start of the next school year, once.
  const boost = HOOKS.endOfWeek.find((h) => h.name === 'comebackBoost');
  s.week = WEEKS_PER_YEAR;
  const m0 = (p.motivation = 40);
  boost!(s, weekInfo(WEEKS_PER_YEAR), ctx);
  assert.ok(p.motivation > m0);
  const m1 = p.motivation;
  boost!(s, weekInfo(WEEKS_PER_YEAR), ctx);
  assert.equal(p.motivation, m1);

  // Peer pressure is softened by camp friends.
  const lonely = stateAt(33, { seed: 9 });
  lonely.player.stress = 20;
  const friendly = stateAt(33, { seed: 9 });
  friendly.player.flags.campFriends = true;
  friendly.player.stress = 20;
  const pass = { rank: 1, fieldSize: 34, qualified: 'toi2', score: 600, maxScore: 800 } as FinalizedResult;
  const campSocial = HOOKS.afterContest.find((h) => h.name === 'campSocial');
  let lonelyStress = 0;
  let friendlyStress = 0;
  for (let i = 0; i < 20; i++) {
    lonely.player.flags = {};
    lonely.player.stress = 20;
    friendly.player.stress = 20;
    campSocial!(lonely, pass, CONTESTS.toi1, info, makeCtx(lonely));
    campSocial!(friendly, pass, CONTESTS.toi1, info, makeCtx(friendly));
    lonelyStress += lonely.player.stress;
    friendlyStress += friendly.player.stress;
  }
  assert.ok(friendlyStress < lonelyStress);
  assert.ok(allBilingual(ctx.messages));
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(p)));
});

test('comeback ending: made the team after being cut in an earlier year', () => {
  const s = newGame({ seed: 1 });
  s.player.flags.firstCutYear = 0;
  addQual(s.player, 'ioi', 2);
  assert.equal(evaluateEnding(s).id, 'comeback');
  const t = newGame({ seed: 1, backgroundId: 'science_class' });
  addQual(t.player, 'ioi', 1);
  assert.equal(evaluateEnding(t).id, 'science_ioi');
});

test('every event, ending, background and contest-day event is bilingual', () => {
  for (const e of ENDINGS) {
    assert.ok(bilingual(e), e.id);
    assert.ok(bilingual(e.desc), e.id);
  }
  for (const b of BACKGROUNDS) assert.ok(bilingual(b) && bilingual(b.desc), b.id);
  for (const a of Object.values(ACTIVITIES)) assert.ok(bilingual(a) && bilingual(a.desc), a.zh);
  for (const c of Object.values(CONTESTS)) assert.ok(bilingual(c), c.id);
  for (const ev of SCHEDULE) if (ev.type !== 'contest') assert.ok(bilingual(ev), ev.id ?? ev.type);
  const keys = new Set(['id', 'weight', 'zh', 'en', 'minutesLost', 'stress', 'extraMinutes', 'at']);
  for (const e of CONTEST_DAY_EVENTS) {
    assert.ok(bilingual(e), e.id);
    if (e.at !== undefined) assert.ok(Number.isFinite(e.at) || (Array.isArray(e.at) && e.at.length === 2 && e.at.every(Number.isFinite)), e.id);
    assert.ok(Object.keys(e).every((k) => keys.has(k)), e.id);
    assert.ok(e.weight! > 0);
  }
  // Fire every random event on a varied player and check what they say.
  for (const ev of RANDOM_EVENTS) {
    const s = newGame({ seed: 4, backgroundId: 'science_class' });
    s.player.rating = 1500;
    const ctx = makeCtx(s);
    ev.apply(s.player, ctx);
    assert.ok(ctx.messages.length > 0 && allBilingual(ctx.messages), ev.id);
  }
});

test('autoplayed games with new content complete and survive a JSON round-trip', () => {
  for (const backgroundId of ['science_class', 'early_coder'] as const) {
    const play = (roundTrip: boolean) => {
      let s = newGame({ seed: 77, backgroundId });
      while (!s.ending) {
        advanceWeek(s, autoPlan(s));
        if (roundTrip && s.week % 7 === 0) s = JSON.parse(JSON.stringify(s));
      }
      return s;
    };
    const a = play(false);
    const b = play(true);
    assert.equal(a.week, TOTAL_WEEKS);
    assert.ok(ENDINGS.some((e) => e.id === a.ending!.id));
    assert.deepEqual(a.player, b.player);
    assert.deepEqual(a.results, b.results);
    for (const entry of a.log) assert.ok(allBilingual(entry.messages));
  }
});
