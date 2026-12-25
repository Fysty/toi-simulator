// 實作 is a general skill (user's notes: 「實作應該是 general skill，像是除錯、手速」):
// player.impl next to speed and debug, not a topic. It makes every subtask
// faster to write and less likely to WA, carries brute-force subtasks and the
// APCS 實作 exam, grows from coding activities, and old saves move
// skills.impl over to it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/core/rng.ts';
import { createPlayer } from '../../src/core/player.ts';
import { TOPICS, TOPIC_IDS, TOPIC_BY_ID } from '../../src/data/topics.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { generateProblems, runApcs, solveMinutes, bugChance, effectiveSkill, makeNpc, playerEntity } from '../../src/core/contest.ts';
import { performActivity } from '../../src/core/activities.ts';
import { newGame, advanceWeek, migrateSave, SAVE_VERSION } from '../../src/core/game.ts';
import { statsSnapshot, statDelta, statLabel, topicNames, localizer } from '../../src/core/history.ts';
import { play } from '../support/games.ts';
import { readFixture } from '../support/fixtures.ts';
import type { ActivityId, Cohort, Ctx, GameState, Skills, TopicId, TopicMix } from '../../src/core/types.ts';

// The topic id 實作 had in old saves.
const OLD_TOPIC = 'impl' as string as TopicId;

test('實作 is not a topic: no topic, prereq or generated problem names it', () => {
  assert.ok(!(TOPIC_IDS as string[]).includes('impl'));
  for (const t of TOPICS) assert.ok(!(t.prereq as string[]).includes('impl'), t.id);
  for (let seed = 1; seed <= 40; seed++) {
    for (const def of Object.values(CONTESTS)) {
      for (const pr of generateProblems(def, createRng(seed))) {
        assert.ok(pr.topics!.every((t) => (t.id as string) !== 'impl'), `${def.id} seed ${seed}`);
      }
    }
  }
  // Old saves' problems still get a name.
  assert.equal(TOPIC_BY_ID[OLD_TOPIC].zh, '實作');
  const { L, tr } = localizer('zh');
  assert.equal(topicNames({ topics: [{ id: OLD_TOPIC, w: 0.6 }, { id: 'dp', w: 0.4 }] }, L, tr), '實作・動態規劃');
});

test('a new player has impl as a stat; backgrounds add to it', () => {
  const p = createPlayer({ rng: createRng(1) });
  assert.equal(p.impl, 8);
  assert.equal('impl' in p.skills, false);
  assert.equal(createPlayer({ rng: createRng(1), backgroundId: 'early_coder' }).impl, 28);
  assert.equal(createPlayer({ rng: createRng(1), backgroundId: 'science_class' }).impl, 14);
  assert.equal(playerEntity(p).impl, 8);
  const npc = makeNpc(createRng(2), { mean: 50, sd: 10 });
  assert.ok(npc.impl >= 0 && npc.impl <= 100);
  assert.equal('impl' in npc.skills, false);
});

test('impl makes every subtask faster and less likely to WA', () => {
  const base = { skills: Object.fromEntries(TOPIC_IDS.map((id) => [id, 40])) as Skills, speed: 40, debug: 40, stress: 20, form: 0 };
  const lo = { ...base, impl: 10 };
  const hi = { ...base, impl: 90 };
  assert.ok(bugChance(hi) < bugChance(lo));
  let n = 0;
  for (const pr of generateProblems(CONTESTS.toi1, createRng(5))) {
    for (const sub of pr.subtasks) {
      const effLo = effectiveSkill(lo, pr, sub);
      const effHi = effectiveSkill(hi, pr, sub);
      if (!sub.brute) assert.equal(effHi, effLo, 'impl does not change what a topic subtask needs');
      // Same effective skill: impl alone makes it faster.
      assert.ok(solveMinutes(hi, sub, effLo) < solveMinutes(lo, sub, effLo));
      n++;
    }
  }
  assert.ok(n > 10);
  // Moderate: at most about ±25% time and ±30% WA.
  const mid = { ...base, impl: 50 };
  const sub = { req: 40, points: 25 };
  assert.ok(solveMinutes(hi, sub, 40) > 0.7 * solveMinutes(mid, sub, 40));
  assert.ok(bugChance(hi) > 0.65 * bugChance(mid));
  // The brute-force subtask leans on impl.
  const pr: TopicMix = { topics: [{ id: 'dp', w: 1 }] };
  assert.ok(effectiveSkill(hi, pr, { brute: true }) > effectiveSkill(lo, pr, { brute: true }));
  // A legacy 'impl' problem topic (an old saved session) reads the stat.
  assert.equal(effectiveSkill({ ...hi, stress: 0 }, { topics: [{ id: OLD_TOPIC, w: 1 }] }, { brute: false }), 90);
});

test('coding activities grow impl; reading a book does not', () => {
  const gain = (id: ActivityId) => {
    const p = createPlayer({ rng: createRng(2) });
    p.flags.trainingClass = true;
    p.flags.scienceClass = true;
    const before = p.impl;
    performActivity(p, id, { rng: createRng(3), focus: 'dp', say() {} } as unknown as Ctx);
    return p.impl - before;
  };
  for (const id of ['judge', 'virtual', 'stresstest', 'project'] as const) assert.ok(gain(id) > 0, id);
  assert.equal(gain('book'), 0);
  assert.ok(gain('stresstest') > gain('judge'));
});

test('the APCS 實作 level follows the impl stat', () => {
  const avg = (impl: number) => {
    let sum = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const p = createPlayer({ rng: createRng(seed) });
      for (const id of TOPIC_IDS) p.skills[id] = 25;
      p.impl = impl;
      sum += runApcs(p, createRng(seed * 7)).implLevel;
    }
    return sum / 30;
  };
  assert.ok(avg(70) > avg(5) + 0.5, `${avg(70)} vs ${avg(5)}`);
  // The concept test reads topic skills only.
  const p = createPlayer({ rng: createRng(1) });
  for (const id of TOPIC_IDS) p.skills[id] = 60;
  const conceptAt = (impl: number) => runApcs({ ...p, impl }, createRng(4)).conceptLevel;
  assert.equal(conceptAt(0), conceptAt(100));
});

test('history records impl as a stat, with a label', () => {
  const p = createPlayer({ rng: createRng(1) });
  const a = statsSnapshot(p);
  assert.equal(a.impl, 8);
  assert.equal('impl' in a.skills, false);
  const b = structuredClone(a);
  b.impl = 9.5;
  assert.deepEqual(statDelta(a, b), [{ key: 'impl', d: 1.5 }]);
  assert.deepEqual(statLabel('impl'), { zh: '實作', en: 'Impl' });
  assert.equal(statLabel('skills.impl').zh, '實作'); // legacy key
});

test('a stale focus of impl (an old remembered plan) studies a real topic', () => {
  const s = newGame({ seed: 3 });
  advanceWeek(s, { plan: ['judge', 'judge'], focus: OLD_TOPIC });
  for (const v of Object.values(s.player.skills)) assert.ok(Number.isFinite(v));
  assert.equal('impl' in s.player.skills, false);
  assert.ok(TOPIC_IDS.includes(s.log.at(-1)!.focus!));
});

// A version 3 save in the old shape: skills.impl everywhere.
function oldShape(s: GameState) {
  const o = JSON.parse(JSON.stringify(s));
  o.version = 3;
  const back = (x: { skills: Record<string, number>; impl?: number }) => {
    x.skills.impl = x.impl!;
    delete x.impl;
  };
  back(o.player);
  back(o.startStats);
  for (const e of o.log) if (e.stats) back(e.stats);
  for (const sess of [o.pendingContest, o.roundContest]) {
    if (!sess) continue;
    back(sess.entity);
    if (sess.run) back(sess.run.me);
    sess.focus = 'impl';
  }
  for (const n of o.selection?.npcs ?? []) back(n.e);
  return o;
}

test('save migration 3 → 4 moves skills.impl to impl, without rng', () => {
  assert.ok(SAVE_VERSION >= 4);
  const s = newGame({ seed: 11, backgroundId: 'early_coder' });
  while (!s.pendingContest) advanceWeek(s, { plan: ['judge', 'judge', 'judge', 'judge'], focus: 'dp' }, { interactiveContests: true });
  s.player.impl = 33.3;
  const old = oldShape(s);
  old.player.skills.impl = 33.3;
  old.pendingContest.entity.skills.impl = 21;
  old.pendingContest.run.me.skills.impl = 22;
  const m = migrateSave(old);
  assert.equal(m.version, SAVE_VERSION);
  assert.deepEqual(m.rng, s.rng);
  assert.equal(m.player.impl, 33.3);
  assert.equal('impl' in m.player.skills, false);
  assert.equal(m.startStats!.impl, s.startStats!.impl);
  assert.equal('impl' in m.startStats!.skills, false);
  for (const [i, e] of m.log.entries()) {
    assert.equal(e.stats!.impl, s.log[i].stats!.impl);
    assert.equal('impl' in e.stats!.skills, false);
  }
  assert.equal(m.pendingContest!.entity.impl, 21);
  assert.equal(m.pendingContest!.run!.me.impl, 22);
  assert.equal('impl' in m.pendingContest!.run!.me.skills, false);
  assert.equal(m.pendingContest!.focus, null);
  // A current-shape save migrates to itself.
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))), m);
});

test('a camp cohort saved in version 3 gets impl on every NPC', () => {
  const s = newGame({ seed: 5 });
  s.selection = { v: 1, year: 0, phase: 'toi1', npcs: [{ id: 0, luck: [0, 0], e: { skills: { dp: 50, impl: 44 }, speed: 50, debug: 50, stress: 40, form: 0 } }] } as unknown as Cohort;
  const m = migrateSave({ ...JSON.parse(JSON.stringify(s)), version: 3 });
  assert.equal(m.selection!.npcs[0].e.impl, 44);
  assert.equal('impl' in m.selection!.npcs[0].e.skills, false);
});

for (const name of ['e06b001-between-camp-rounds', 'e06b001-mid-contest-wa', '61f9a49-between-camp-rounds', '61f9a49-mid-contest-wa'] as const) {
  test(`old fixture ${name} moves impl over and plays to the end`, () => {
    const raw = JSON.parse(readFixture(name));
    const oldImpl = raw.player.skills.impl;
    const s = migrateSave(raw);
    assert.equal(s.player.impl, oldImpl);
    assert.equal('impl' in s.player.skills, false);
    const sess = s.pendingContest ?? s.roundContest;
    assert.equal(typeof sess!.entity.impl, 'number');
    assert.equal('impl' in sess!.entity.skills, false);
    if (sess!.focus != null) assert.ok(TOPIC_IDS.includes(sess!.focus));
    const end = play(s, 'grinder', 6);
    assert.ok(end.ending);
    for (const v of [end.player.impl, end.player.speed, ...Object.values(end.player.skills)]) assert.ok(Number.isFinite(v));
    assert.equal('impl' in end.player.skills, false);
  });
}
