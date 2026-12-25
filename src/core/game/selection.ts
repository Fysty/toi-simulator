// TOI selection glue (複選 / 第二階段 / 決選): finalizing a cohort camp with
// its selection scores and announcing the 決選. The selection maths is in
// ../selection.ts.
import { CONTESTS } from '../../data/contests.ts';
import { selectionCut } from '../../data/hooks.ts';
import { finalizeContest } from '../contestSession.ts';
import { favourForNationalTeam } from '../parents.ts';
import { addQual, clampPlayer } from '../player.ts';
import { sessionDef } from '../region.ts';
import {
  computeApio, computePrelim, computeStage2, decideFinal, finalPending,
  type ApioResult, type PrelimResult, type Stage2Result,
} from '../selection.ts';
import type { ContestDef, Ctx, FinalizedResult, GameState, Session, WeekInfo } from '../types.ts';

// ---------- TOI selection (複選 / 第二階段 / 決選), see selection.ts ----------
/**
 * Finalize a finished session, with the selection scores of a cohort camp
 * (一階: 複選 rank and the top-12 cut; 二階: the 第二階段 parts so far, the
 * team waits for the 決選). Pure: the result screen previews it.
 * APIO medal eligibility also depends on the cohort. Return the simulated
 * scores so finishSession can commit the same draw after the preview.
 */
export function finalizeWithSelection(
  state: GameState,
  s: Session,
  def: ContestDef,
  year = s.year,
): { r: FinalizedResult; prelim?: PrelimResult; stage2?: Stage2Result; apio?: ApioResult } {
  const r = finalizeContest(s, def);
  if (def.id === 'apio' && finalPending(state, year)) {
    const apio = computeApio(state.selection!, s, r.score, state.rng, CONTESTS.toi2.cohortGrowth);
    r.apioTeamRank = apio.rank;
    if (!apio.eligible) r.award = null;
    return { r, apio };
  }
  const stage = s.cohort?.stage;
  if (stage === 'toi1') {
    const res = computePrelim(state, s, state.player, def);
    if (res) {
      const sum = res.summary;
      Object.assign(r, {
        mockRank: r.rank,
        rank: sum.rank,
        fieldSize: sum.size,
        cutoff: sum.cutoff,
        gap: sum.gap,
        qualified: res.inside ? def.qualifies!.id : null,
        selection: sum,
      });
      return { r, prelim: res };
    }
  }
  if (stage === 'toi2') {
    const res = computeStage2(state, s, state.player);
    if (res) {
      Object.assign(r, { cutoff: null, gap: null, qualified: null, pendingFinal: true, selection: res.summary });
      return { r, stage2: res };
    }
  }
  return { r };
}

/** The finished pending contest's result as it will be applied (pure; for the result screen). */
export function pendingResult(state: GameState) {
  const s = state.pendingContest;
  if (!s?.finished) throw new Error('Contest is not finished');
  return finalizeWithSelection(state, s, sessionDef(state, s)).r;
}

export const fmt1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

/** 決選: rank this year's 二階 cohort, pick the team, record and announce it. */
export function announceFinal(state: GameState, info: WeekInfo, ctx: Ctx, week: number) {
  const p = state.player;
  const f = decideFinal(state);
  const qualified = f.inside ? 'ioi' : null;
  state.results.push({
    week,
    year: info.year,
    contestId: 'toiFinal',
    score: f.score,
    maxScore: 100,
    rank: f.rank,
    fieldSize: f.size,
    award: null,
    qualified,
    gap: f.gap,
    review: null,
    selection: f,
  });
  const me = f.rows.find((x) => x.you)!;
  ctx.say(
    `📋 TOI 決選結果公布：複選 ${fmt1(me.prelim)} × 40% + 第二階段 ${fmt1(me.stage2)} × 60% = ${fmt1(f.score)} 分，第 ${f.rank} / ${f.size} 名${f.apio ? '' : '（沒有 APIO 成績，第二階段以模擬競試 80%、平時 20% 計）'}。`,
    `📋 TOI final selection: stage 1 ${fmt1(me.prelim)} × 40% + stage 2 ${fmt1(me.stage2)} × 60% = ${fmt1(f.score)}, rank ${f.rank} / ${f.size}${f.apio ? '' : ' (no APIO result: stage 2 is mocks 80%, homework 20%)'}.`,
    'contest',
    'toi_final',
  );
  if (qualified) {
    addQual(p, 'ioi', info.year);
    p.motivation += 15;
    favourForNationalTeam(p);
    ctx.say(`🇹🇼 入選國手！取得「${CONTESTS.ioi.zh}」資格。`, `🇹🇼 You made the national team: you are going to the ${CONTESTS.ioi.en}!`, 'good', 'national_team');
  } else {
    p.motivation -= 6;
    ctx.say(
      `前 ${f.topK} 名入選國手，國手線 ${fmt1(f.cutoff)} 分，你差 ${fmt1(f.gap ?? 0)} 分。`,
      `The top ${f.topK} make the team. The line was ${fmt1(f.cutoff)}: you were ${fmt1(f.gap ?? 0)} short.`,
      'bad',
    );
    selectionCut(state, info, ctx);
  }
  clampPlayer(p);
}
