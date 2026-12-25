import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../src/core/game.ts';
import { weekInfo, TOTAL_WEEKS } from '../src/core/calendar.ts';
import { addQual } from '../src/core/player.ts';
import { RANDOM_EVENTS } from '../src/data/events.ts';
import { BLOG_EVENTS } from '../src/data/blogEvents.ts';

const bilingual = (m) => typeof m?.zh === 'string' && m.zh.length > 0 && typeof m?.en === 'string' && m.en.length > 0;
const hasCJK = (s) => /[\u4e00-\u9fff]/.test(s);

function makeCtx(state, focus = 'dp') {
  const messages = [];
  return { rng: state.rng, focus, state, messages, say: (zh, en, tone) => messages.push({ zh, en, tone }) };
}

test('blog events: unique ids, none clashing with the other random events', () => {
  const ids = BLOG_EVENTS.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  const others = RANDOM_EVENTS.filter((e) => !BLOG_EVENTS.includes(e)).map((e) => e.id);
  for (const id of ids) assert.ok(!others.includes(id), `${id} clashes with events.ts`);
  for (const e of BLOG_EVENTS) assert.ok(RANDOM_EVENTS.includes(e), `${e.id} is not in RANDOM_EVENTS`);
  assert.ok(BLOG_EVENTS.length >= 5 && BLOG_EVENTS.length <= 10);
});

test('blog events: when() works on a fresh game in every week, and each can fire somewhere', () => {
  const fired = new Set();
  const s = newGame({ seed: 3, backgroundId: 'ordinary' });
  s.player.rating = 1700;
  s.player.stress = 60;
  for (let y = 0; y < 3; y++) for (const q of ['nhspc', 'toi1', 'toi2']) addQual(s.player, q, y);
  for (let y = 0; y < 3; y++) {
    for (const id of ['regional', 'nhspc']) {
      s.results.push({ week: 0, year: y, contestId: id, score: 0, maxScore: 100, rank: 5, fieldSize: 40, award: null, qualified: null, gap: null, review: null });
    }
  }
  const fresh = newGame({ seed: 3, backgroundId: 'ordinary' });
  for (let w = 0; w < TOTAL_WEEKS; w++) {
    const info = weekInfo(w);
    for (const e of BLOG_EVENTS) {
      if (!e.when) continue;
      assert.equal(typeof e.when(fresh, info), 'boolean', e.id);
      if (e.when(s, info)) fired.add(e.id);
    }
  }
  for (const e of BLOG_EVENTS) assert.ok(!e.when || fired.has(e.id), `${e.id} can never fire`);
});

test('blog events: apply() on a fresh game says bilingual text and keeps stats finite', () => {
  for (const e of BLOG_EVENTS) {
    assert.ok(e.weight > 0 && e.weight <= 8, e.id);
    const s = newGame({ seed: 4, backgroundId: 'ordinary' });
    const ctx = makeCtx(s);
    e.apply(s.player, ctx);
    assert.ok(ctx.messages.length > 0, e.id);
    for (const m of ctx.messages) {
      assert.ok(bilingual(m), e.id);
      assert.ok(hasCJK(m.zh), `${e.id}: zh text is not Chinese`);
      assert.ok(['good', 'bad', 'info', 'muted'].includes(m.tone), `${e.id}: tone ${m.tone}`);
    }
    const p = s.player;
    for (const k of ['energy', 'stress', 'motivation', 'grades', 'speed', 'debug', 'impl']) assert.ok(Number.isFinite(p[k]), `${e.id}: ${k}`);
    assert.ok(JSON.stringify(s), e.id);
  }
});

test('blog events: no real names, handles or brands in the text', () => {
  const banned = [/wiwiho/i, /Codeforces/i, /AtCoder/i, /Discord/i, /師大/, /NTNU/i, /CMS\b/, /Ubuntu/i];
  for (const e of BLOG_EVENTS) {
    const s = newGame({ seed: 4, backgroundId: 'ordinary' });
    const ctx = makeCtx(s);
    e.apply(s.player, ctx);
    for (const m of ctx.messages) for (const re of banned) assert.ok(!re.test(m.zh) && !re.test(m.en), `${e.id}: ${re}`);
  }
});
