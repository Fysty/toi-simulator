import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { CONTESTS } from '../src/data/contests.js';
import { PROBLEM_NAMES } from '../src/data/problemNames.js';
import { TOPIC_IDS } from '../src/data/topics.js';
import { generateProblems, effectiveSkill, compactProblem, runApcs, pickProblemName, APCS_IMPL } from '../src/core/contest.js';
import { startContest, startNextRound, autoFinish, finalizeContest, contestReview } from '../src/core/contestSession.js';
import { createPlayer } from '../src/core/player.js';

const APCS_LIKE = { problemsPerDay: 4, difficulty: [6, 60], subtasks: [1, 2] };
const DEFS = { ...CONTESTS, apcsLike: APCS_LIKE, single: { problemsPerDay: 3, difficulty: [10, 50], subtasks: [1, 1] } };

test('no problem ever has fewer than 2 subtasks (every def, many seeds)', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rng = createRng(seed);
    for (const [id, def] of Object.entries(DEFS)) {
      for (const pr of generateProblems(def, rng)) {
        assert.ok(pr.subtasks.length >= 2, `${id} seed ${seed}: ${pr.subtasks.length} subtasks`);
        assert.equal(pr.subtasks.reduce((a, s) => a + s.points, 0), 100);
        assert.ok(pr.subtasks.every((s) => s.points > 0 && s.points < 100));
        assert.ok(pr.subtasks[0].brute);
      }
    }
  }
});

const strong = (seed) => {
  const p = createPlayer({ rng: createRng(seed) });
  for (const id of TOPIC_IDS) p.skills[id] = 40;
  return p;
};

test('APCS implementation problems have at least 2 subtasks', () => {
  assert.ok(APCS_IMPL.subtasks[0] >= 2);
  for (let seed = 1; seed <= 50; seed++) {
    assert.ok(generateProblems(APCS_IMPL, createRng(seed)).every((pr) => pr.subtasks.length >= 2));
  }
  const p = createPlayer({ rng: createRng(1) });
  const r = runApcs(p, createRng(9));
  assert.ok(r.implScore >= 0 && r.implScore <= 400);
});

test('topics: 1–3 distinct ids, weights sum to 1, sorted, primary is the top one', () => {
  const counts = [0, 0, 0];
  let n = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const rng = createRng(seed);
    for (const def of Object.values(CONTESTS)) {
      for (const pr of generateProblems(def, rng)) {
        const ids = pr.topics.map((t) => t.id);
        assert.ok(ids.length >= 1 && ids.length <= 3);
        assert.equal(new Set(ids).size, ids.length);
        assert.ok(ids.every((id) => TOPIC_IDS.includes(id)));
        assert.ok(Math.abs(pr.topics.reduce((a, t) => a + t.w, 0) - 1) < 1e-9);
        assert.ok(pr.topics.every((t) => t.w > 0));
        for (let i = 1; i < ids.length; i++) assert.ok(pr.topics[i - 1].w >= pr.topics[i].w);
        assert.equal(pr.primary, ids[0]);
        const c = compactProblem(pr);
        assert.equal(c.primary, pr.primary);
        assert.deepEqual(c.topics, pr.topics);
        counts[ids.length - 1]++;
        n++;
      }
    }
  }
  const [one, two, three] = counts.map((c) => c / n);
  assert.ok(one > 0.12 && one < 0.38, `single ${one}`);
  assert.ok(two > 0.38 && two < 0.62, `two ${two}`);
  assert.ok(three > 0.12 && three < 0.38, `three ${three}`);
});

test('effectiveSkill is the weighted blend of the problem topics', () => {
  const skills = Object.fromEntries(TOPIC_IDS.map((id) => [id, 0]));
  Object.assign(skills, { dp: 60, graph: 20, ds: 40, impl: 0 });
  const e = { skills, form: 0, stress: 0 };
  const pr = { primary: 'dp', topics: [{ id: 'dp', w: 0.5 }, { id: 'graph', w: 0.3 }, { id: 'ds', w: 0.2 }] };
  assert.ok(Math.abs(effectiveSkill(e, pr, { brute: false }) - (30 + 6 + 8)) < 1e-9);
  // Brute force still leans on implementation.
  const e2 = { ...e, skills: { ...skills, impl: 80 } };
  assert.ok(Math.abs(effectiveSkill(e2, pr, { brute: true }) - (0.5 * 44 + 40)) < 1e-9);
  // Old saves (no topics) still work.
  assert.ok(Math.abs(effectiveSkill(e, { primary: 'dp', secondary: 'graph' }, {}) - (42 + 6)) < 1e-9);
});

test('names are unique within every contest, across days and camp rounds', () => {
  const p = strong(3);
  for (let seed = 1; seed <= 25; seed++) {
    for (const def of Object.values(CONTESTS)) {
      const rng = createRng(seed * 31);
      const staged = (def.dayGap ?? 0) > 0;
      const s = startContest(def, p, rng, { staged });
      while (!s.finished) {
        autoFinish(s, rng);
        if (s.awaitingRound) startNextRound(s, p, rng);
      }
      const names = s.problemsByDay.flat().map((pr) => pr.name.zh);
      const en = s.problemsByDay.flat().map((pr) => pr.name.en);
      assert.equal(new Set(names).size, names.length, `${def.id}: ${names.join(',')}`);
      assert.equal(new Set(en).size, en.length, `${def.id} en`);
      assert.deepEqual(new Set(s.usedNames), new Set(names));
      assert.ok(JSON.parse(JSON.stringify(s)).usedNames.length === names.length);
      const r = finalizeContest(s, def);
      assert.ok(r.days.flatMap((d) => d.problems).every((c) => c.name.zh && c.topics.length));
    }
  }
});

test('the name fallback works with a tiny pool', () => {
  const pool = [{ zh: '甲', en: 'A' }, { zh: '乙', en: 'B', tags: ['dp'] }];
  const used = new Set();
  const def = { problemsPerDay: 11, difficulty: [10, 90], subtasks: [2, 4] };
  const day0 = generateProblems(def, createRng(4), 0, { used, names: pool });
  const day1 = generateProblems(def, createRng(5), 1, { used, names: pool });
  const all = [...day0, ...day1].map((pr) => pr.name);
  assert.equal(new Set(all.map((n) => n.zh)).size, 22);
  assert.equal(new Set(all.map((n) => n.en)).size, 22);
  assert.ok(all.some((n) => / II$/.test(n.zh) && / II$/.test(n.en)));
  assert.equal(used.size, 22);
  // Empty pool still names problems.
  assert.ok(pickProblemName(createRng(1), [{ id: 'dp', w: 1 }], new Set(), []).zh);
});

test('tagged titles are preferred when they fit the topics', () => {
  const pool = [{ zh: '樹', en: 'Tree', tags: ['graph'] }, ...Array.from({ length: 5 }, (_, i) => ({ zh: `x${i}`, en: `x${i}`, tags: ['string'] }))];
  let hits = 0;
  const rng = createRng(2);
  for (let i = 0; i < 400; i++) if (pickProblemName(rng, [{ id: 'graph', w: 1 }], new Set(), pool).zh === '樹') hits++;
  // Fit weight 6 vs 5 × 0.4: about 75%.
  assert.ok(hits > 250, `hits ${hits}`);
  assert.ok(PROBLEM_NAMES.every((n) => n.zh && n.en));
});

test('the review splits lost points across topics and is deterministic', () => {
  const p = strong(5);
  const run = (seed) => {
    const rng = createRng(seed);
    const s = autoFinish(startContest(CONTESTS.nhspc, p, rng), rng);
    return { s, r: finalizeContest(s, CONTESTS.nhspc) };
  };
  const a = run(11);
  const b = run(11);
  assert.deepEqual(a.r, b.r);
  assert.deepEqual(a.s.problemsByDay, b.s.problemsByDay);
  const rev = contestReview(a.s);
  if (rev) {
    assert.match(rev.zh, /輸在/);
    assert.ok(rev.topics.length >= 1 && rev.topics.length <= 2);
    assert.equal(rev.topics[0], rev.topic);
  }
  // Hand-made session: a lost 50/50 dp+graph problem splits evenly.
  const skills = Object.fromEntries(TOPIC_IDS.map((id) => [id, 100]));
  const pr = { primary: 'dp', topics: [{ id: 'dp', w: 0.5 }, { id: 'graph', w: 0.5 }], subtasks: [{ points: 40, req: 1, brute: true }, { points: 60, req: 1 }] };
  const s = { entity: { skills, form: 0, stress: 0 }, baseStress: 0, problemsByDay: [[pr]], days: [{ detail: [{ solved: [false, false], hack: 0 }] }] };
  const r = contestReview(s);
  assert.deepEqual(r.topics, ['dp', 'graph']);
  assert.equal(r.points, 100);
  assert.match(r.zh, /動態規劃和圖論/);
});
