import { preview } from '../international.tsx';
import { nextSeed, startIoi } from './paper.ts';

preview({
  name: 'IOI', description: '兩天各 5 小時 · 6 題共 600 分',
  levels: [58, 64, 70, 76, 82, 88, 94], defaultLevel: 76,
  nextSeed, start: startIoi,
});
