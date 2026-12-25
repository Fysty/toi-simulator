import type { CheckBatch } from '../../../core/contest/stressTypes.ts';
import type { PrelimProblem } from './index.ts';

// First Aid on the Ridge
const ridgeS1Line: CheckBatch['rows'] = [
  { input: 'N=4 · kits=[3] · (1,2,2) (2,3,8) (3,4,8)', expected: '10 8 0 8' },
  { input: 'N=3 · kits=[2,3] · (1,2,3) (2,3,5)', expected: '3 0 0', logic: '3 0 5', boundary: '3 0 5' },
  { input: 'N=9 · kits=[4,3,9,6] · (1,2,6) (2,3,2) (3,4,10) (4,5,8) (5,6,10) (6,7,7) (7,8,10) (8,9,9)', expected: '8 2 0 0 8 0 7 9 0', logic: '18 12 10 0 8 18 25 35 44', boundary: '18 12 10 0 8 18 25 35 44' },
  { input: 'N=5 · kits=[1] · (1,2,2) (2,3,1) (3,4,2) (4,5,7)', expected: '0 2 3 5 12' },
  { input: 'N=8 · kits=[2,8,6,7,5,4,3,1] · (1,2,7) (2,3,8) (3,4,4) (4,5,4) (5,6,6) (6,7,8) (7,8,8)', expected: '0 0 0 0 0 0 0 0', logic: '7 0 8 12 16 22 30 38', boundary: '7 0 8 12 16 22 30 38' },
  { input: 'N=9 · kits=[1,5,8,7,4,6,9,2] · (1,2,4) (2,3,9) (3,4,1) (4,5,9) (5,6,8) (6,7,4) (7,8,5) (8,9,4)', expected: '0 0 1 0 0 0 0 0 0', logic: '0 4 13 14 23 31 35 40 44', boundary: '0 4 13 14 23 31 35 40 44' },
  { input: 'N=3 · kits=[3,1] · (1,2,2) (2,3,7)', expected: '0 2 0', logic: '9 7 0', boundary: '9 7 0' },
  { input: 'N=9 · kits=[1,6,5,8,7,9] · (1,2,7) (2,3,10) (3,4,7) (4,5,1) (5,6,3) (6,7,10) (7,8,4) (8,9,5)', expected: '0 7 8 1 0 0 0 0 0', logic: '0 7 17 24 25 28 38 42 47', boundary: '0 7 17 24 25 28 38 42 47' },
  { input: 'N=9 · kits=[1,8,2,5,4,6,9,7] · (1,2,5) (2,3,4) (3,4,1) (4,5,7) (5,6,3) (6,7,3) (7,8,9) (8,9,5)', expected: '0 0 1 0 0 0 0 0 0', logic: '0 5 9 10 17 20 23 32 37', boundary: '0 5 9 10 17 20 23 32 37' },
  { input: 'N=5 · kits=[1,3,5,2] · (1,2,4) (2,3,10) (3,4,6) (4,5,4)', expected: '0 0 0 4 0', logic: '0 4 14 20 24', boundary: '0 4 14 20 24' },
  { input: 'N=5 · kits=[3,5,2,1,4] · (1,2,7) (2,3,1) (3,4,7) (4,5,8)', expected: '0 0 0 0 0', logic: '8 1 0 7 15', boundary: '8 1 0 7 15' },
  { input: 'N=3 · kits=[3] · (1,2,9) (2,3,3)', expected: '12 3 0' },
];
const ridgeS2Line: CheckBatch['rows'] = [
  { input: 'N=2 · kits=[1,2] · (1,2,7)', expected: '0 0', logic: '0 7', boundary: '0 7' },
  { input: 'N=3 · kits=[2,3] · (1,2,10) (2,3,10)', expected: '10 0 0', logic: '10 0 10', boundary: '10 0 10' },
  { input: 'N=6 · kits=[4,2,3,5] · (1,2,4) (2,3,9) (3,4,1) (4,5,5) (5,6,9)', expected: '4 0 0 0 0 9', logic: '14 10 1 0 5 14', boundary: '14 10 1 0 5 14' },
  { input: 'N=4 · kits=[2,3] · (1,2,3) (2,3,3) (3,4,10)', expected: '3 0 0 10', logic: '3 0 3 13', boundary: '3 0 3 13' },
  { input: 'N=9 · kits=[9,7,5,6,1,3,4] · (1,2,9) (2,3,4) (3,4,8) (4,5,3) (5,6,3) (6,7,3) (7,8,2) (8,9,9)', expected: '0 4 0 0 0 0 0 2 0', logic: '41 32 28 20 17 14 11 9 0', boundary: '41 32 28 20 17 14 11 9 0' },
  { input: 'N=2 · kits=[1,2] · (1,2,8)', expected: '0 0', logic: '0 8', boundary: '0 8' },
  { input: 'N=3 · kits=[3] · (1,2,6) (2,3,7)', expected: '13 7 0' },
  { input: 'N=2 · kits=[1,2] · (1,2,5)', expected: '0 0', logic: '0 5', boundary: '0 5' },
  { input: 'N=4 · kits=[4,2,3] · (1,2,5) (2,3,3) (3,4,1)', expected: '5 0 0 0', logic: '9 4 1 0', boundary: '9 4 1 0' },
  { input: 'N=9 · kits=[5,2,6,8,9,7] · (1,2,2) (2,3,9) (3,4,6) (4,5,9) (5,6,4) (6,7,4) (7,8,6) (8,9,1)', expected: '2 0 9 9 0 0 0 0 0', logic: '26 24 15 9 0 4 8 14 15', boundary: '26 24 15 9 0 4 8 14 15' },
  { input: 'N=9 · kits=[3] · (1,2,4) (2,3,7) (3,4,8) (4,5,3) (5,6,8) (6,7,2) (7,8,8) (8,9,5)', expected: '11 7 0 8 11 19 21 29 34' },
  { input: 'N=6 · kits=[5,6,2,1,4,3] · (1,2,7) (2,3,1) (3,4,7) (4,5,3) (5,6,9)', expected: '0 0 0 0 0 0', logic: '18 11 10 3 0 9', boundary: '18 11 10 3 0 9' },
];
const ridgeS3One: CheckBatch['rows'] = [
  { input: 'N=5 · kits=[1,3,2] · (1,2,1) (1,3,1) (3,4,1) (2,5,1)', expected: '0 0 0 1 1', logic: '0 1 1 2 2', boundary: '0 1 1 2 2' },
  { input: 'N=2 · kits=[2,1] · (1,2,1)', expected: '0 0', logic: '1 0', boundary: '1 0' },
  { input: 'N=9 · kits=[8,5,6,2,3,4,1,7,9] · (1,2,1) (1,3,1) (2,4,1) (1,5,1) (1,6,1) (5,7,1) (2,8,1) (3,9,1)', expected: '0 0 0 0 0 0 0 0 0', logic: '2 1 3 2 3 3 4 0 4', boundary: '2 1 3 2 3 3 4 0 4' },
  { input: 'N=8 · kits=[3,7,8,1,4] · (1,2,1) (2,3,1) (1,4,1) (4,5,1) (5,6,1) (2,7,1) (1,8,1)', expected: '0 1 0 0 1 2 0 0', logic: '2 1 0 3 4 5 2 3', boundary: '2 1 0 3 4 5 2 3' },
  { input: 'N=9 · kits=[2,5,1,4,9,7,8] · (1,2,1) (1,3,1) (1,4,1) (3,5,1) (1,6,1) (1,7,1) (4,8,1) (1,9,1)', expected: '0 0 1 0 0 1 0 0 0', logic: '1 0 2 2 3 2 2 3 2', boundary: '1 0 2 2 3 2 2 3 2' },
  { input: 'N=5 · kits=[4,2,3] · (1,2,1) (2,3,1) (3,4,1) (1,5,1)', expected: '1 0 0 0 2', logic: '3 2 1 0 4', boundary: '3 2 1 0 4' },
  { input: 'N=9 · kits=[2,8,7,1,4,5] · (1,2,1) (2,3,1) (3,4,1) (2,5,1) (5,6,1) (2,7,1) (2,8,1) (3,9,1)', expected: '0 0 1 0 0 1 0 0 2', logic: '1 0 1 2 1 2 1 1 2', boundary: '1 0 1 2 1 2 1 1 2' },
  { input: 'N=8 · kits=[1,4,5] · (1,2,1) (1,3,1) (3,4,1) (1,5,1) (3,6,1) (2,7,1) (1,8,1)', expected: '0 1 1 0 0 2 2 1', logic: '0 1 1 2 1 2 2 1', boundary: '0 1 1 2 1 2 2 1' },
  { input: 'N=7 · kits=[3] · (1,2,1) (1,3,1) (1,4,1) (2,5,1) (1,6,1) (6,7,1)', expected: '1 2 0 2 3 2 3' },
  { input: 'N=7 · kits=[1,7] · (1,2,1) (1,3,1) (2,4,1) (3,5,1) (4,6,1) (6,7,1)', expected: '0 1 1 2 2 1 0', logic: '0 1 1 2 2 3 4', boundary: '0 1 1 2 2 3 4' },
  { input: 'N=4 · kits=[2,4] · (1,2,1) (1,3,1) (1,4,1)', expected: '1 0 2 0', logic: '1 0 2 2', boundary: '1 0 2 2' },
  { input: 'N=6 · kits=[3,5,1,6] · (1,2,1) (1,3,1) (1,4,1) (3,5,1) (2,6,1)', expected: '0 1 0 1 0 0', logic: '1 2 0 2 1 3', boundary: '1 2 0 2 1 3' },
];
const ridgeS4Line: CheckBatch['rows'] = [
  { input: 'N=8 · kits=[5,6,8,1,4,2] · (1,2,7) (2,3,8) (3,4,7) (4,5,3) (5,6,1) (6,7,3) (7,8,2)', expected: '0 0 7 0 0 0 2 0', logic: '25 18 10 3 0 1 4 6' },
  { input: 'N=2 · kits=[2,1] · (1,2,9)', expected: '0 0', logic: '9 0' },
  { input: 'N=7 · kits=[7,3] · (1,2,3) (2,3,1) (3,4,4) (4,5,5) (5,6,10) (6,7,4)', expected: '4 1 0 4 9 4 0', logic: '27 24 23 19 14 4 0' },
  { input: 'N=8 · kits=[3,8,4,1,6,7,2,5] · (1,2,7) (2,3,3) (3,4,7) (4,5,8) (5,6,4) (6,7,1) (7,8,6)', expected: '0 0 0 0 0 0 0 0', logic: '10 3 0 7 15 19 20 26' },
  { input: 'N=4 · kits=[3,1] · (1,2,7) (2,3,5) (3,4,7)', expected: '0 5 0 7', logic: '12 5 0 7' },
  { input: 'N=7 · kits=[1] · (1,2,8) (2,3,9) (3,4,3) (4,5,2) (5,6,4) (6,7,7)', expected: '0 8 17 20 22 26 33' },
  { input: 'N=5 · kits=[4,5,1,3,2] · (1,2,2) (2,3,3) (3,4,4) (4,5,8)', expected: '0 0 0 0 0', logic: '9 7 4 0 8' },
  { input: 'N=5 · kits=[5,1] · (1,2,5) (2,3,4) (3,4,2) (4,5,4)', expected: '0 5 6 4 0', logic: '15 10 6 4 0' },
  { input: 'N=7 · kits=[1,5,3,2,6] · (1,2,2) (2,3,2) (3,4,2) (4,5,3) (5,6,7) (6,7,1)', expected: '0 0 0 2 0 0 1', logic: '0 2 4 6 9 16 17' },
  { input: 'N=5 · kits=[5,1] · (1,2,2) (2,3,10) (3,4,2) (4,5,5)', expected: '0 2 7 5 0', logic: '19 17 7 5 0' },
  { input: 'N=6 · kits=[5,3] · (1,2,7) (2,3,6) (3,4,6) (4,5,8) (5,6,10)', expected: '13 6 0 6 0 10', logic: '27 20 14 8 0 10' },
  { input: 'N=5 · kits=[2,1,5,3,4] · (1,2,3) (2,3,1) (3,4,10) (4,5,3)', expected: '0 0 0 0 0', logic: '3 0 1 11 14' },
];
const ridgeS4One: CheckBatch['rows'] = [
  { input: 'N=9 · kits=[3,7,9,8,6,4,1,2,5] · (1,2,1) (2,3,1) (2,4,1) (4,5,1) (4,6,1) (4,7,1) (5,8,1) (4,9,1)', expected: '0 0 0 0 0 0 0 0 0', logic: '2 1 0 2 3 3 3 4 3' },
  { input: 'N=9 · kits=[8,6,9,7,1,4,2,3,5] · (1,2,1) (1,3,1) (3,4,1) (3,5,1) (1,6,1) (1,7,1) (6,8,1) (3,9,1)', expected: '0 0 0 0 0 0 0 0 0', logic: '2 3 3 4 4 1 3 0 4' },
  { input: 'N=2 · kits=[1,2] · (1,2,1)', expected: '0 0', logic: '0 1' },
  { input: 'N=6 · kits=[5,4] · (1,2,1) (2,3,1) (3,4,1) (4,5,1) (4,6,1)', expected: '3 2 1 0 0 1', logic: '4 3 2 1 0 2' },
  { input: 'N=6 · kits=[3,1,4,5,6,2] · (1,2,1) (1,3,1) (3,4,1) (1,5,1) (4,6,1)', expected: '0 0 0 0 0 0', logic: '1 2 0 1 2 2' },
  { input: 'N=4 · kits=[1,4] · (1,2,1) (1,3,1) (1,4,1)', expected: '0 1 1 0', logic: '0 1 1 1' },
  { input: 'N=8 · kits=[2,4,6,7,3] · (1,2,1) (2,3,1) (3,4,1) (1,5,1) (3,6,1) (1,7,1) (5,8,1)', expected: '1 0 0 0 2 0 0 3', logic: '1 0 1 2 2 2 2 3' },
  { input: 'N=8 · kits=[5,8,2,6,3,4] · (1,2,1) (1,3,1) (1,4,1) (2,5,1) (4,6,1) (2,7,1) (6,8,1)', expected: '1 0 0 0 0 0 1 0', logic: '2 1 3 3 0 4 2 5' },
  { input: 'N=7 · kits=[1] · (1,2,1) (1,3,1) (1,4,1) (4,5,1) (2,6,1) (1,7,1)', expected: '0 1 1 1 2 2 1' },
  { input: 'N=6 · kits=[1,2,6,3,4] · (1,2,1) (2,3,1) (2,4,1) (1,5,1) (1,6,1)', expected: '0 0 0 0 1 0', logic: '0 1 2 2 1 1' },
  { input: 'N=6 · kits=[6,3,2] · (1,2,1) (1,3,1) (2,4,1) (4,5,1) (2,6,1)', expected: '1 0 0 1 2 0', logic: '2 1 3 2 3 0' },
  { input: 'N=7 · kits=[7,4,6] · (1,2,1) (1,3,1) (2,4,1) (1,5,1) (1,6,1) (1,7,1)', expected: '1 1 2 0 2 0 0', logic: '1 2 2 3 2 2 0' },
];
const ridgeS4Fork: CheckBatch['rows'] = [
  { input: 'N=9 · kits=[1,7,8,2,5] · (1,2,9) (1,3,10) (1,4,1) (1,5,7) (1,6,3) (4,7,9) (7,8,9) (8,9,3)', expected: '0 0 10 1 0 3 0 0 3', logic: '0 9 10 1 7 3 10 19 22' },
  { input: 'N=5 · kits=[3,5,4] · (1,2,10) (1,3,8) (1,4,4) (3,5,3)', expected: '4 14 0 0 0', logic: '8 18 0 12 3', boundary: '8 18 0 0 0' },
  { input: 'N=4 · kits=[1] · (1,2,3) (1,3,1) (1,4,3)', expected: '0 3 1 3' },
  { input: 'N=6 · kits=[2,4] · (1,2,6) (1,3,5) (1,4,9) (2,5,2) (3,6,3)', expected: '6 0 11 0 2 14', logic: '6 0 11 15 2 14' },
  { input: 'N=6 · kits=[1,3,4] · (1,2,4) (1,3,10) (1,4,8) (3,5,1) (2,6,3)', expected: '0 4 0 0 1 7', logic: '0 4 10 8 11 7' },
  { input: 'N=8 · kits=[6,2,3,7,5,1,4,8] · (1,2,3) (1,3,2) (1,4,9) (1,5,3) (2,6,7) (2,7,3) (7,8,3)', expected: '0 0 0 0 0 0 0 0', logic: '10 7 12 19 13 0 10 13' },
  { input: 'N=4 · kits=[4,2,1] · (1,2,2) (1,3,10) (1,4,8)', expected: '0 0 10 0', logic: '8 10 18 0' },
  { input: 'N=8 · kits=[7,5,2,8] · (1,2,10) (1,3,10) (1,4,6) (3,5,6) (1,6,10) (3,7,5) (4,8,9)', expected: '10 0 5 9 0 20 0 0', logic: '15 25 5 21 11 25 0 30' },
  { input: 'N=8 · kits=[4,1] · (1,2,5) (1,3,10) (1,4,10) (4,5,10) (5,6,2) (6,7,3) (1,8,4)', expected: '0 5 10 0 10 12 15 4', logic: '10 15 20 0 10 12 15 14' },
  { input: 'N=4 · kits=[2] · (1,2,10) (1,3,10) (1,4,6)', expected: '10 0 20 16' },
  { input: 'N=5 · kits=[2,5] · (1,2,8) (1,3,1) (1,4,3) (3,5,1)', expected: '2 0 1 5 0', logic: '8 0 9 11 10', boundary: '8 0 1 11 0' },
  { input: 'N=7 · kits=[2,3,6,5] · (1,2,5) (1,3,2) (1,4,6) (1,5,7) (5,6,3) (1,7,9)', expected: '2 0 0 8 0 0 11', logic: '5 0 7 11 12 15 14', boundary: '5 0 0 11 0 0 14' },
];

const ridge: PrelimProblem = {
  id: 'ridge', label: 'D', day: 0, name: { zh: '山徑上的藥箱', en: 'First Aid on the Ridge' },
  topics: [{ id: 'graph', w: 0.8 }, { id: 'ds', w: 0.2 }], primary: 'graph', secondary: 'ds',
  difficulty: 53, readMinutes: 5, testKind: 'tree', testCosts: { script: 3, reference: 14 },
  limits: {
    zh: '2 ≤ N ≤ 200,000。kits 是 1 到 N 之間互異的編號，至少一個。步道 [u,v,w] 需時 1 ≤ w ≤ 10⁹ 分鐘。',
    en: '2 ≤ N ≤ 200,000. List kits contains one or more distinct hut numbers from 1 to N. Trail [u,v,w] takes 1 ≤ w ≤ 10⁹ minutes.',
  },
  subtasks: [
    {
      points: 15, req: 23, brute: false, writeMinutes: 9, shape: 'all', complexity: 'simple',
      rule: { zh: '步道恰好依序連接 1、2、…、N', en: 'Trails form the path 1, 2, …, N' },
      covers: [], dependencies: [],
      checks: [
        { id: 'line', sources: [1], generator: 2, execute: 2, shape: 'chain', rows: ridgeS1Line },
      ],
    },
    {
      points: 20, req: 30, brute: true, writeMinutes: 12, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 1,500', en: 'N ≤ 1,500' },
      covers: [], dependencies: [],
      checks: [
        { id: 'line', sources: [0], generator: 2, execute: 2, shape: 'chain', rows: ridgeS2Line },
      ],
    },
    {
      points: 25, req: 39, brute: false, writeMinutes: 16, shape: 'all', complexity: 'normal',
      rule: { zh: '每條步道都只要 1 分鐘', en: 'Every trail takes one minute' },
      covers: [], dependencies: [],
      checks: [
        { id: 'one', sources: [1], generator: 4, execute: 2, rows: ridgeS3One },
      ],
    },
    {
      points: 40, req: 53, brute: false, writeMinutes: 52, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 6 }, { from: 1, insight: 2 }],
      checks: [
        { id: 'line', sources: [0, 1], generator: 2, execute: 2, shape: 'chain', rows: ridgeS4Line },
        { id: 'one', sources: [1, 2], generator: 4, execute: 2, rows: ridgeS4One },
        { id: 'fork', sources: [1], generator: 8, execute: 3, rows: ridgeS4Fork },
      ],
    },
  ],
};

// Campus Relay
const relayS1Basic: CheckBatch['rows'] = [
  { input: '{"n":2,"edges":[[1,2,1]]}', expected: '1' },
  { input: '{"n":3,"edges":[[1,2,1],[2,3,1]]}', expected: '2' },
  { input: '{"n":4,"edges":[[1,2,1],[2,3,1],[3,4,1]]}', expected: '3' },
  { input: '{"n":5,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1]]}', expected: '4' },
  { input: '{"n":6,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1]]}', expected: '5' },
  { input: '{"n":7,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1]]}', expected: '6' },
  { input: '{"n":8,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1],[7,8,1]]}', expected: '7' },
  { input: '{"n":3,"edges":[[1,3,1],[1,2,1],[2,3,1]]}', expected: '2', logic: '1' },
];
const relayS1Edge: CheckBatch['rows'] = [
  { input: '{"n":2,"edges":[[1,2,1]]}', expected: '1' },
  { input: '{"n":3,"edges":[[1,2,1],[2,3,1]]}', expected: '2' },
  { input: '{"n":4,"edges":[[1,2,1],[2,3,1],[3,4,1]]}', expected: '3' },
  { input: '{"n":5,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1]]}', expected: '4' },
  { input: '{"n":6,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1]]}', expected: '5' },
  { input: '{"n":7,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1]]}', expected: '6' },
  { input: '{"n":8,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1],[7,8,1]]}', expected: '7' },
  { input: '{"n":4,"edges":[[1,2,1],[2,4,2],[3,4,9]]}', expected: '3', boundary: '9' },
];
const relayS2Basic: CheckBatch['rows'] = [
  { input: '{"n":2,"edges":[[1,2,1]]}', expected: '1' },
  { input: '{"n":3,"edges":[[1,2,1],[2,3,1]]}', expected: '2' },
  { input: '{"n":4,"edges":[[1,2,1],[2,3,1],[3,4,1]]}', expected: '3' },
  { input: '{"n":5,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1]]}', expected: '4' },
  { input: '{"n":6,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1]]}', expected: '5' },
  { input: '{"n":7,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1]]}', expected: '6' },
  { input: '{"n":8,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1],[7,8,1]]}', expected: '7' },
  { input: '{"n":3,"edges":[[1,3,1],[1,2,1],[2,3,1]]}', expected: '2', logic: '1', boundary: '1' },
];

const relay: PrelimProblem = {
  id: 'relay', label: 'D', day: 0, name: { zh: '校園接力', en: 'Campus Relay' },
  topics: [{ id: 'graph', w: 0.7 }, { id: 'dp', w: 0.3 }], primary: 'graph', secondary: 'dp',
  difficulty: 51, readMinutes: 5, testKind: 'tree', testCosts: { script: 2, reference: 11 },
  limits: {
    zh: '2 ≤ N ≤ 200,000 · M ≤ 400,000 · 1 ≤ u < v ≤ N · 1 ≤ w ≤ 10⁶',
    en: '2 ≤ N ≤ 200,000 · M ≤ 400,000 · 1 ≤ u < v ≤ N · 1 ≤ w ≤ 10⁶',
  },
  subtasks: [
    {
      points: 12, req: 26, brute: true, writeMinutes: 12, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 10, M ≤ 12', en: 'N ≤ 10, M ≤ 12' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 3, execute: 2, rows: relayS1Basic },
        { id: 'edge', sources: [], generator: 7, execute: 2, rows: relayS1Edge },
      ],
    },
    {
      points: 18, req: 35, brute: false, writeMinutes: 17, shape: 'all', complexity: 'normal',
      rule: { zh: '每段都得 1 分', en: 'All legs score 1' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 3, execute: 2, rows: relayS2Basic },
      ],
    },
    {
      points: 24, req: 45, brute: false, writeMinutes: 25, shape: 'all', complexity: 'tricky',
      rule: { zh: 'N, M ≤ 1,000', en: 'N, M ≤ 1,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 2, rows: relayS1Basic },
        { id: 'edge', sources: [0], generator: 7, execute: 2, rows: relayS1Edge },
      ],
    },
    {
      points: 46, req: 51, brute: false, writeMinutes: 37, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 2, rows: relayS1Basic },
        { id: 'edge', sources: [0], generator: 7, execute: 2, rows: relayS1Edge },
      ],
    },
  ],
};

// Overtakes
const overtakesS1Basic: CheckBatch['rows'] = [
  { input: '{"t":[2,1,1]}', expected: '2' },
  { input: '{"t":[2,1,1,1]}', expected: '3' },
  { input: '{"t":[2,1,1,1,1]}', expected: '4' },
  { input: '{"t":[2,1,1,1,1,1]}', expected: '5' },
  { input: '{"t":[2,1,1,1,1,1,1]}', expected: '6' },
  { input: '{"t":[2,1,1,1,1,1,1,1]}', expected: '7' },
  { input: '{"t":[2,1,1,1,1,1,1,1,1]}', expected: '8' },
  { input: '{"t":[2,2]}', expected: '0', logic: '1' },
];
const overtakesS1Edge: CheckBatch['rows'] = [
  { input: '{"t":[2,1,1]}', expected: '2' },
  { input: '{"t":[2,1,1,1]}', expected: '3' },
  { input: '{"t":[2,1,1,1,1]}', expected: '4' },
  { input: '{"t":[2,1,1,1,1,1]}', expected: '5' },
  { input: '{"t":[2,1,1,1,1,1,1]}', expected: '6' },
  { input: '{"t":[2,1,1,1,1,1,1,1]}', expected: '7' },
  { input: '{"t":[2,1,1,1,1,1,1,1,1]}', expected: '8' },
  { input: '{"t":[1,3,5,6,2]}', expected: '3', boundary: '1' },
];
const overtakesS2Basic: CheckBatch['rows'] = [
  { input: '{"t":[2,1,1]}', expected: '2' },
  { input: '{"t":[2,1,1,1]}', expected: '3' },
  { input: '{"t":[2,1,1,1,1]}', expected: '4' },
  { input: '{"t":[2,1,1,1,1,1]}', expected: '5' },
  { input: '{"t":[2,1,1,1,1,1,1]}', expected: '6' },
  { input: '{"t":[2,1,1,1,1,1,1,1]}', expected: '7' },
  { input: '{"t":[2,1,1,1,1,1,1,1,1]}', expected: '8' },
  { input: '{"t":[2,2]}', expected: '0', logic: '1', boundary: '1' },
];

const overtakes: PrelimProblem = {
  id: 'overtakes', label: 'D', day: 0, name: { zh: '山路超車', en: 'Overtakes' },
  topics: [{ id: 'ds', w: 0.7 }, { id: 'math', w: 0.3 }], primary: 'ds', secondary: 'math',
  difficulty: 59, readMinutes: 6, testKind: 'sequence', testCosts: { script: 2, reference: 11 },
  limits: {
    zh: '1 ≤ N ≤ 500,000 · 1 ≤ tᵢ ≤ 10⁹',
    en: '1 ≤ N ≤ 500,000 · 1 ≤ tᵢ ≤ 10⁹',
  },
  subtasks: [
    {
      points: 11, req: 31, brute: true, writeMinutes: 15, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 16', en: 'N ≤ 16' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 3, execute: 2, rows: overtakesS1Basic },
        { id: 'edge', sources: [], generator: 7, execute: 2, rows: overtakesS1Edge },
      ],
    },
    {
      points: 16, req: 42, brute: false, writeMinutes: 21, shape: 'all', complexity: 'normal',
      rule: { zh: '抵達時間只有 1 或 2', en: 'All times are 1 or 2' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 3, execute: 2, rows: overtakesS2Basic },
      ],
    },
    {
      points: 21, req: 51, brute: false, writeMinutes: 33, shape: 'all', complexity: 'tricky',
      rule: { zh: 'N ≤ 2,000', en: 'N ≤ 2,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 2, rows: overtakesS1Basic },
        { id: 'edge', sources: [0], generator: 7, execute: 2, rows: overtakesS1Edge },
      ],
    },
    {
      points: 52, req: 59, brute: false, writeMinutes: 47, shape: 'all', complexity: 'tricky',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 1, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 2, rows: overtakesS1Basic },
        { id: 'edge', sources: [0], generator: 7, execute: 2, rows: overtakesS1Edge },
      ],
    },
  ],
};

// Cargo Limit
const ferrywayS1Basic: CheckBatch['rows'] = [
  { input: '{"n":2,"edges":[[1,2,5]]}', expected: '5' },
  { input: '{"n":3,"edges":[[1,2,5],[2,3,5]]}', expected: '5' },
  { input: '{"n":4,"edges":[[1,2,5],[2,3,5],[3,4,5]]}', expected: '5' },
  { input: '{"n":5,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5]]}', expected: '5' },
  { input: '{"n":6,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5],[5,6,5]]}', expected: '5' },
  { input: '{"n":7,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5],[5,6,5],[6,7,5]]}', expected: '5' },
  { input: '{"n":8,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5],[5,6,5],[6,7,5],[7,8,5]]}', expected: '5' },
  { input: '{"n":4,"edges":[[1,2,5],[3,4,6]]}', expected: '0', logic: '5' },
];
const ferrywayS1Edge: CheckBatch['rows'] = [
  { input: '{"n":2,"edges":[[1,2,5]]}', expected: '5' },
  { input: '{"n":3,"edges":[[1,2,5],[2,3,5]]}', expected: '5' },
  { input: '{"n":4,"edges":[[1,2,5],[2,3,5],[3,4,5]]}', expected: '5' },
  { input: '{"n":5,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5]]}', expected: '5' },
  { input: '{"n":6,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5],[5,6,5]]}', expected: '5' },
  { input: '{"n":7,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5],[5,6,5],[6,7,5]]}', expected: '5' },
  { input: '{"n":8,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5],[5,6,5],[6,7,5],[7,8,5]]}', expected: '5' },
  { input: '{"n":3,"edges":[[1,3,2],[1,2,9],[2,3,7]]}', expected: '7', boundary: '2' },
];
const ferrywayS2Basic: CheckBatch['rows'] = [
  { input: '{"n":2,"edges":[[1,2,5]]}', expected: '5' },
  { input: '{"n":3,"edges":[[1,2,5],[2,3,5]]}', expected: '5' },
  { input: '{"n":4,"edges":[[1,2,5],[2,3,5],[3,4,5]]}', expected: '5' },
  { input: '{"n":5,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5]]}', expected: '5' },
  { input: '{"n":6,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5],[5,6,5]]}', expected: '5' },
  { input: '{"n":7,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5],[5,6,5],[6,7,5]]}', expected: '5' },
  { input: '{"n":8,"edges":[[1,2,5],[2,3,5],[3,4,5],[4,5,5],[5,6,5],[6,7,5],[7,8,5]]}', expected: '5' },
  { input: '{"n":4,"edges":[[1,2,5],[3,4,6]]}', expected: '0', logic: '5', boundary: '5' },
];

const ferryway: PrelimProblem = {
  id: 'ferryway', label: 'D', day: 0, name: { zh: '載重上限', en: 'Cargo Limit' },
  topics: [{ id: 'graph', w: 0.7 }, { id: 'greedy', w: 0.3 }], primary: 'graph', secondary: 'greedy',
  difficulty: 65, readMinutes: 7, testKind: 'tree', testCosts: { script: 2, reference: 11 },
  limits: {
    zh: '2 ≤ N ≤ 200,000 · 0 ≤ M ≤ 400,000 · 1 ≤ w ≤ 10⁹',
    en: '2 ≤ N ≤ 200,000 · 0 ≤ M ≤ 400,000 · 1 ≤ w ≤ 10⁹',
  },
  subtasks: [
    {
      points: 9, req: 35, brute: true, writeMinutes: 17, shape: 'all', complexity: 'simple',
      rule: { zh: 'N, M ≤ 10', en: 'N, M ≤ 10' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 3, execute: 2, rows: ferrywayS1Basic },
        { id: 'edge', sources: [], generator: 7, execute: 2, rows: ferrywayS1Edge },
      ],
    },
    {
      points: 13, req: 47, brute: false, writeMinutes: 27, shape: 'all', complexity: 'normal',
      rule: { zh: '只連接編號相鄰的島', en: 'Edges only between consecutive IDs' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 3, execute: 2, rows: ferrywayS2Basic },
      ],
    },
    {
      points: 20, req: 55, brute: false, writeMinutes: 34, shape: 'all', complexity: 'intricate',
      rule: { zh: 'N, M ≤ 1,500', en: 'N, M ≤ 1,500' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 2, rows: ferrywayS1Basic },
        { id: 'edge', sources: [0], generator: 7, execute: 2, rows: ferrywayS1Edge },
      ],
    },
    {
      points: 58, req: 65, brute: false, writeMinutes: 55, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 2, rows: ferrywayS1Basic },
        { id: 'edge', sources: [0], generator: 7, execute: 2, rows: ferrywayS1Edge },
      ],
    },
  ],
};

// Sound Check
const theatreS1Basic: CheckBatch['rows'] = [
  { input: '{"a":[1,1],"edges":[[1,2]]}', expected: '1' },
  { input: '{"a":[1,1,1],"edges":[[1,2],[2,3]]}', expected: '2' },
  { input: '{"a":[1,1,1,1],"edges":[[1,2],[2,3],[3,4]]}', expected: '2' },
  { input: '{"a":[1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5]]}', expected: '3' },
  { input: '{"a":[1,1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5],[5,6]]}', expected: '3' },
  { input: '{"a":[1,1,1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5],[5,6],[6,7]]}', expected: '4' },
  { input: '{"a":[1,1,1,1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8]]}', expected: '4' },
  { input: '{"a":[2,8,3],"edges":[[1,2],[2,3]]}', expected: '8', logic: '5', boundary: '5' },
];
const theatreS3Basic: CheckBatch['rows'] = [
  { input: '{"a":[1,1],"edges":[[1,2]]}', expected: '1' },
  { input: '{"a":[1,1,1],"edges":[[1,2],[2,3]]}', expected: '2' },
  { input: '{"a":[1,1,1,1],"edges":[[1,2],[2,3],[3,4]]}', expected: '2' },
  { input: '{"a":[1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5]]}', expected: '3' },
  { input: '{"a":[1,1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5],[5,6]]}', expected: '3' },
  { input: '{"a":[1,1,1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5],[5,6],[6,7]]}', expected: '4' },
  { input: '{"a":[1,1,1,1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8]]}', expected: '4' },
  { input: '{"a":[2,8,3],"edges":[[1,2],[2,3]]}', expected: '8', logic: '5' },
];
const theatreS3Edge: CheckBatch['rows'] = [
  { input: '{"a":[1,1],"edges":[[1,2]]}', expected: '1' },
  { input: '{"a":[1,1,1],"edges":[[1,2],[2,3]]}', expected: '2' },
  { input: '{"a":[1,1,1,1],"edges":[[1,2],[2,3],[3,4]]}', expected: '2' },
  { input: '{"a":[1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5]]}', expected: '3' },
  { input: '{"a":[1,1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5],[5,6]]}', expected: '3' },
  { input: '{"a":[1,1,1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5],[5,6],[6,7]]}', expected: '4' },
  { input: '{"a":[1,1,1,1,1,1,1,1],"edges":[[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8]]}', expected: '4' },
  { input: '{"a":[10,4,4,4],"edges":[[1,2],[1,3],[1,4]]}', expected: '12', boundary: '10' },
];

const theatre: PrelimProblem = {
  id: 'theatre', label: 'D', day: 0, name: { zh: '隔音彩排', en: 'Sound Check' },
  topics: [{ id: 'dp', w: 0.7 }, { id: 'graph', w: 0.3 }], primary: 'dp', secondary: 'graph',
  difficulty: 69, readMinutes: 8, testKind: 'tree', testCosts: { script: 2, reference: 11 },
  limits: {
    zh: '1 ≤ N ≤ 200,000 · 1 ≤ aᵢ ≤ 10⁹',
    en: '1 ≤ N ≤ 200,000 · 1 ≤ aᵢ ≤ 10⁹',
  },
  subtasks: [
    {
      points: 8, req: 39, brute: true, writeMinutes: 19, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 12，走廊依序連成 1 至 N 的直線', en: 'N ≤ 12, Path 1 through N in order' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 3, execute: 2, shape: 'chain', rows: theatreS1Basic },
      ],
    },
    {
      points: 12, req: 50, brute: false, writeMinutes: 27, shape: 'all', complexity: 'normal',
      rule: { zh: '走廊依序連成 1 至 N 的直線', en: 'Path 1 through N in order' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0], generator: 3, execute: 2, shape: 'chain', rows: theatreS1Basic },
      ],
    },
    {
      points: 17, req: 58, brute: false, writeMinutes: 40, shape: 'all', complexity: 'intricate',
      rule: { zh: 'N ≤ 500', en: 'N ≤ 500' },
      covers: [0], dependencies: [],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 2, shape: 'chain', rows: theatreS3Basic },
        { id: 'edge', sources: [], generator: 7, execute: 2, rows: theatreS3Edge },
      ],
    },
    {
      points: 63, req: 69, brute: false, writeMinutes: 63, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 1, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 2, shape: 'chain', rows: theatreS3Basic },
        { id: 'edge', sources: [], generator: 7, execute: 2, rows: theatreS3Edge },
      ],
    },
  ],
};

export const D = [ridge, relay, overtakes, ferryway, theatre];
