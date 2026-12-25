import { preview } from '../international.tsx';
import { nextSeed, startApio } from './paper.ts';

preview({
  name: 'APIO', description: '單場國際排名',
  levels: [58, 64, 68, 74, 80, 86, 92], defaultLevel: 74,
  nextSeed, start: startApio,
});
