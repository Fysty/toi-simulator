import { APIO, STYLES, type ApioCard, type Style } from '../../data/problems/apio/cards.ts';
import { pick, shuffle, weightedPick } from '../rng.ts';
import type { Rng, Text } from '../types.ts';
import { apioProblem } from './apioProblem.ts';

const hosts: Text[] = [
  { zh: '台灣', en: 'Taiwan' }, { zh: '印尼', en: 'Indonesia' },
  { zh: '烏茲別克', en: 'Uzbekistan' }, { zh: '中國', en: 'China' },
  { zh: '新加坡', en: 'Singapore' }, { zh: '埃及', en: 'Egypt' },
  { zh: '日本', en: 'Japan' }, { zh: '澳洲', en: 'Australia' },
];

// A year determines the mix of full-solution difficulties, not which
// letter is easiest. Each slot has two candidates per committee style.
const bands = {
  friendly: [0, 0, 2], regular: [0, 1, 3], hard: [1, 2, 3], severe: [2, 3, 3],
} as const;
const pools = [75, 82, 89, 100].map((hi, i, cut) =>
  APIO.filter(c => c.difficulty <= hi && c.difficulty > (cut[i - 1] ?? 0)));

export interface ApioEdition {
  host: Text;
  main: Style;
  secondary: Style;
  level: keyof typeof bands;
}

export function drawApio(rng: Rng, previous: string[] = []) {
  const [main, secondary] = shuffle(rng, [...STYLES]);
  const level = weightedPick<ApioEdition['level']>(rng, [['friendly', 15], ['regular', 40], ['hard', 30], ['severe', 15]]);
  const edition: ApioEdition = { host: { ...pick(rng, hosts) }, main, secondary, level };
  const seen = new Set(previous);
  const selected: ApioCard[] = [];
  const graded = (c: ApioCard) => c.style === 'interactive' || c.style === 'construction';

  // Weight each choice, backtracking only if no final slot fits. Never
  // repeat an input family, or fill the paper with three graded objectives.
  function fill(fresh: boolean): boolean {
    if (selected.length === 3) return true;
    const pool = pools[bands[level][selected.length]].filter(c => {
      if (fresh && seen.has(c.name.zh)) return false;
      if (selected.some(other => other.family === c.family)) return false;
      if (selected.length < 2) return true;
      const trio = [...selected, c];
      const groups = trio.reduce((n, x) => n + x.points.length, 0);
      return groups >= 16 && groups <= 24 && !trio.every(graded) && !trio.every(x => x.primary === c.primary);
    });
    while (pool.length) {
      const card = weightedPick(rng, pool.map(c => [c, c.style === main ? 8 : c.style === secondary ? 4 : 1]));
      selected.push(card);
      if (fill(fresh)) return true;
      selected.pop();
      pool.splice(pool.indexOf(card), 1);
    }
    return false;
  }
  if (!fill(true) && !fill(false)) throw new Error('No valid APIO paper');
  return { edition, problems: shuffle(rng, selected).map(apioProblem) };
}
