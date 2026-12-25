import type { CheckBatch } from '../../../core/contest/stressTypes.ts';
import type { PrelimProblem } from './index.ts';

// Bridges in the Rain
const bridgesS1Single: CheckBatch['rows'] = [
  { input: 'N=7 D=1 · (1,3,1,2) (4,5,1,2) (3,4,1,2) (3,5,1,2)', expected: '6', logic: '22', boundary: '22' },
  { input: 'N=3 D=1 · (1,3,1,2) (1,2,1,2) (2,3,1,2) (1,2,1,2) (1,2,1,2) (1,3,1,2) (1,3,1,2)', expected: '3', logic: '48', boundary: '48' },
  { input: 'N=8 D=1 · (1,5,1,2) (5,7,1,2) (5,6,1,2) (6,7,1,2) (2,5,1,2) (1,7,1,2) (4,6,1,2) (7,8,1,2) (7,8,1,2)', expected: '21', logic: '111', boundary: '111' },
  { input: 'N=4 D=1 · (1,4,1,2) (2,3,1,2) (2,4,1,2) (3,4,1,2) (1,3,1,2) (2,4,1,2) (2,4,1,2)', expected: '6', logic: '70', boundary: '70' },
  { input: 'N=5 D=1 · (4,5,1,2) (4,5,1,2) (1,4,1,2) (3,5,1,2) (1,5,1,2) (4,5,1,2) (4,5,1,2)', expected: '6', logic: '58', boundary: '58' },
  { input: 'N=3 D=1 · (1,2,1,2) (2,3,1,2) (1,2,1,2)', expected: '3', logic: '12', boundary: '12' },
  { input: 'N=5 D=1 · (2,5,1,2) (4,5,1,2) (1,2,1,2) (2,4,1,2) (3,5,1,2) (2,3,1,2)', expected: '10', logic: '51', boundary: '51' },
  { input: 'N=3 D=1 · (2,3,1,2) (1,2,1,2) (1,2,1,2)', expected: '3', logic: '12', boundary: '12' },
  { input: 'N=2 D=1 · (1,2,1,2)', expected: '1' },
  { input: 'N=5 D=1 · (4,5,1,2) (2,3,1,2) (1,2,1,2) (3,4,1,2) (3,5,1,2) (4,5,1,2) (1,5,1,2)', expected: '10', logic: '85', boundary: '85' },
  { input: 'N=6 D=1 · (2,6,1,2)', expected: '1' },
  { input: 'N=5 D=1 · (3,4,1,2) (1,5,1,2)', expected: '2' },
];
const bridgesS2Single: CheckBatch['rows'] = [
  { input: 'N=8 D=1 · (5,8,1,2) (1,8,1,2)', expected: '3' },
  { input: 'N=8 D=1 · (5,8,1,2) (1,3,1,2) (2,8,1,2) (5,7,1,2) (3,8,1,2) (4,6,1,2) (6,8,1,2) (3,6,1,2)', expected: '28', logic: '92', boundary: '92' },
  { input: 'N=4 D=1 · (1,4,1,2) (1,4,1,2) (2,3,1,2) (3,4,1,2) (1,3,1,2)', expected: '6', logic: '26', boundary: '26' },
  { input: 'N=5 D=1 · (4,5,1,2) (2,5,1,2) (4,5,1,2) (2,5,1,2) (2,3,1,2) (1,3,1,2)', expected: '10', logic: '28', boundary: '28' },
  { input: 'N=5 D=1 · (3,4,1,2) (3,5,1,2) (3,5,1,2)', expected: '3', logic: '12', boundary: '12' },
  { input: 'N=6 D=1 · (1,3,1,2) (4,6,1,2) (3,4,1,2) (1,3,1,2) (1,4,1,2) (1,6,1,2) (1,2,1,2) (5,6,1,2)', expected: '15', logic: '63', boundary: '63' },
  { input: 'N=2 D=1 · (1,2,1,2) (1,2,1,2)', expected: '1', logic: '5', boundary: '5' },
  { input: 'N=5 D=1 · (4,5,1,2) (2,4,1,2)', expected: '3' },
  { input: 'N=6 D=1 · (5,6,1,2) (4,5,1,2) (2,4,1,2) (4,6,1,2) (3,6,1,2)', expected: '10', logic: '26', boundary: '26' },
  { input: 'N=2 D=1 · (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2)', expected: '1', logic: '21', boundary: '21' },
  { input: 'N=8 D=1 · (5,6,1,2) (6,8,1,2) (7,8,1,2) (5,8,1,2) (3,7,1,2) (7,8,1,2) (2,4,1,2) (2,4,1,2) (3,4,1,2)', expected: '21', logic: '66', boundary: '66' },
  { input: 'N=5 D=1 · (4,5,1,2) (3,4,1,2) (2,5,1,2) (1,5,1,2)', expected: '10' },
];
const bridgesS3Open: CheckBatch['rows'] = [
  { input: 'N=6 D=6 · (1,5,6,7) (4,5,5,7) (5,6,4,7) (1,3,5,7) (2,4,4,7) (3,5,4,7) (1,4,5,7)', expected: '0 0 0 4 15 15', logic: '0 0 0 4 51 87', boundary: '0 0 0 4 51 87' },
  { input: 'N=5 D=4 · (1,3,4,5) (2,5,2,5) (4,5,4,5) (2,4,2,5)', expected: '0 3 3 4', logic: '0 3 3 13', boundary: '0 3 3 13' },
  { input: 'N=8 D=7 · (7,8,3,8) (7,8,7,8)', expected: '0 0 1 1 1 1 1', logic: '0 0 1 1 1 1 5', boundary: '0 0 1 1 1 1 5' },
  { input: 'N=7 D=3 · (3,6,3,4) (1,3,1,4) (2,6,2,4) (3,7,2,4) (4,5,1,4) (5,7,1,4) (3,6,2,4)', expected: '4 21 21', logic: '4 21 70', boundary: '4 21 70' },
  { input: 'N=7 D=4 · (6,7,1,5) (1,6,2,5) (3,6,4,5) (5,7,3,5) (5,7,1,5) (5,6,2,5) (2,3,1,5) (2,5,3,5)', expected: '4 7 15 15', logic: '4 23 47 101', boundary: '4 23 47 101' },
  { input: 'N=7 D=6 · (2,5,6,7) (6,7,3,7) (1,3,3,7) (6,7,5,7) (2,5,1,7) (1,6,1,7) (3,7,3,7) (3,6,3,7) (6,7,3,7)', expected: '2 2 7 7 7 7', logic: '2 2 55 55 59 63', boundary: '2 2 55 55 59 63' },
  { input: 'N=5 D=7 · (4,5,7,8) (3,4,3,8) (2,4,1,8) (2,4,2,8) (1,3,3,8)', expected: '1 1 6 6 6 6 10', logic: '1 5 15 15 15 15 26', boundary: '1 5 15 15 15 15 26' },
  { input: 'N=5 D=3 · (3,5,2,4) (1,5,2,4) (4,5,1,4) (1,3,2,4) (4,5,1,4) (4,5,2,4) (4,5,1,4) (1,3,3,4)', expected: '1 6 6', logic: '9 70 86', boundary: '9 70 86' },
  { input: 'N=4 D=2 · (3,4,1,3) (2,3,1,3) (3,4,1,3)', expected: '3 3', logic: '12 12', boundary: '12 12' },
  { input: 'N=2 D=4 · (1,2,4,5) (1,2,3,5) (1,2,4,5) (1,2,4,5)', expected: '0 0 1 1', logic: '0 0 1 13', boundary: '0 0 1 13' },
  { input: 'N=2 D=2 · (1,2,1,3) (1,2,2,3)', expected: '1 1', logic: '1 5', boundary: '1 5' },
  { input: 'N=7 D=2 · (4,6,2,3) (2,3,2,3) (4,7,1,3) (2,6,1,3)', expected: '2 10' },
];
const bridgesS3Single: CheckBatch['rows'] = [
  { input: 'N=2 D=1 · (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2)', expected: '1', logic: '33', boundary: '33' },
  { input: 'N=6 D=1 · (3,4,1,2) (5,6,1,2)', expected: '2' },
  { input: 'N=3 D=1 · (2,3,1,2) (1,2,1,2) (2,3,1,2) (1,2,1,2) (2,3,1,2) (2,3,1,2)', expected: '3', logic: '39', boundary: '39' },
  { input: 'N=4 D=1 · (2,4,1,2) (1,4,1,2) (1,4,1,2)', expected: '3', logic: '12', boundary: '12' },
  { input: 'N=3 D=1 · (1,2,1,2) (2,3,1,2)', expected: '3' },
  { input: 'N=4 D=1 · (1,2,1,2) (2,3,1,2) (1,4,1,2)', expected: '6' },
  { input: 'N=8 D=1 · (7,8,1,2) (1,4,1,2)', expected: '2' },
  { input: 'N=6 D=1 · (3,4,1,2) (3,4,1,2)', expected: '1', logic: '5', boundary: '5' },
  { input: 'N=2 D=1 · (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2)', expected: '1', logic: '25', boundary: '25' },
  { input: 'N=3 D=1 · (1,2,1,2) (1,3,1,2) (2,3,1,2) (2,3,1,2) (2,3,1,2)', expected: '3', logic: '30', boundary: '30' },
  { input: 'N=5 D=1 · (1,4,1,2) (2,3,1,2) (2,3,1,2) (2,5,1,2) (1,5,1,2) (1,3,1,2) (2,3,1,2) (4,5,1,2)', expected: '10', logic: '89', boundary: '89' },
  { input: 'N=3 D=1 · (2,3,1,2) (2,3,1,2)', expected: '1', logic: '5', boundary: '5' },
];
const bridgesS4Open: CheckBatch['rows'] = [
  { input: 'N=3 D=4 · (1,3,3,5) (1,2,3,5) (2,3,3,5) (2,3,2,5) (1,3,3,5) (2,3,1,5) (1,2,1,5) (2,3,1,5) (1,2,4,5)', expected: '3 3 3 3', logic: '12 16 57 66' },
  { input: 'N=2 D=4 · (1,2,4,5) (1,2,1,5) (1,2,2,5) (1,2,3,5)', expected: '1 1 1 1', logic: '1 5 9 13' },
  { input: 'N=5 D=7 · (2,4,4,8) (4,5,1,8) (2,4,1,8) (3,5,5,8) (2,5,5,8) (1,4,7,8) (4,5,6,8)', expected: '3 3 3 3 6 6 10', logic: '3 3 3 12 31 47 60' },
  { input: 'N=4 D=4 · (3,4,2,5) (2,4,2,5) (3,4,4,5) (1,4,4,5) (2,3,4,5) (1,3,1,5) (1,2,2,5) (2,3,2,5) (1,2,2,5)', expected: '1 6 6 6', logic: '1 54 54 95' },
  { input: 'N=6 D=3 · (1,6,1,4) (1,2,2,4) (2,3,2,4) (2,4,1,4) (5,6,3,4)', expected: '2 10 15' },
  { input: 'N=5 D=6 · (1,4,3,7) (3,5,6,7) (1,5,6,7) (4,5,6,7)', expected: '0 0 1 1 1 6', logic: '0 0 1 1 1 22' },
  { input: 'N=7 D=6 · (6,7,2,7) (4,5,3,7) (5,7,3,7) (2,4,1,7) (1,3,6,7) (4,5,3,7) (1,7,5,7) (3,5,5,7) (5,6,1,7)', expected: '2 4 10 10 21 21', logic: '2 4 60 60 95 144' },
  { input: 'N=4 D=3 · (3,4,2,4) (2,4,2,4) (1,4,3,4) (3,4,1,4) (1,2,2,4)', expected: '1 6 6', logic: '1 15 38' },
  { input: 'N=2 D=7 · (1,2,4,8) (1,2,5,8) (1,2,5,8) (1,2,6,8)', expected: '0 0 0 1 1 1 1', logic: '0 0 0 1 9 13 13' },
  { input: 'N=3 D=7 · (1,2,5,8) (1,3,7,8) (1,3,7,8) (2,3,3,8)', expected: '0 0 1 1 3 3 3', logic: '0 0 1 1 3 3 21' },
  { input: 'N=8 D=3 · (2,5,2,4) (3,6,2,4)', expected: '0 2 2' },
  { input: 'N=6 D=4 · (3,6,1,5) (5,6,4,5) (5,6,3,5)', expected: '1 1 3 3', logic: '1 1 3 12' },
];
const bridgesS4Changes: CheckBatch['rows'] = [
  { input: 'N=3 D=6 · (1,2,5,6) (1,3,2,5) (1,3,3,6) (1,2,3,5)', expected: '0 1 3 3 3 0', logic: '0 1 7 7 3 0', boundary: '0 1 3 3 3 3' },
  { input: 'N=2 D=6 · (1,2,3,5) (1,2,6,7) (1,2,4,7) (1,2,3,7) (1,2,4,5) (1,2,4,6)', expected: '0 0 1 1 1 1', logic: '0 0 5 17 9 9' },
  { input: 'N=8 D=3 · (2,8,1,3)', expected: '1 1 0', boundary: '1 1 1' },
  { input: 'N=2 D=5 · (1,2,3,6) (1,2,5,6) (1,2,4,5) (1,2,1,6) (1,2,5,6) (1,2,2,4) (1,2,2,6) (1,2,1,6)', expected: '1 1 1 1 1', logic: '5 13 17 17 21' },
  { input: 'N=8 D=7 · (4,6,4,5) (5,8,4,5) (7,8,6,8) (5,8,7,8) (6,7,4,6)', expected: '0 0 0 4 1 1 3', boundary: '0 0 0 4 4 3 3' },
  { input: 'N=3 D=2 · (2,3,1,3) (2,3,2,3) (1,2,2,3) (2,3,2,3) (2,3,1,2) (1,3,2,3) (1,3,1,2) (1,3,2,3) (1,3,2,3)', expected: '3 3', logic: '7 43' },
  { input: 'N=3 D=3 · (2,3,3,4) (1,3,3,4) (1,2,3,4) (1,3,2,4) (1,3,2,3) (2,3,3,4) (2,3,3,4) (1,3,3,4)', expected: '0 1 3', logic: '0 5 48' },
  { input: 'N=4 D=5 · (3,4,3,6) (3,4,3,4) (3,4,3,6) (1,3,3,4)', expected: '0 0 3 1 1', logic: '0 0 11 5 5', boundary: '0 0 3 3 1' },
  { input: 'N=7 D=4 · (5,7,2,3) (5,6,2,3) (6,7,2,3) (4,5,2,3) (3,5,4,5) (1,2,4,5)', expected: '0 6 0 2', logic: '0 15 0 2', boundary: '0 6 6 2' },
  { input: 'N=3 D=7 · (2,3,1,5) (1,3,7,8) (1,2,7,8) (2,3,3,6) (2,3,2,3)', expected: '1 1 1 1 1 0 3', logic: '1 5 5 5 1 0 3', boundary: '1 1 1 1 1 1 3' },
  { input: 'N=3 D=3 · (1,2,1,3) (2,3,2,4)', expected: '1 3 1', boundary: '1 3 3' },
  { input: 'N=8 D=4 · (5,8,3,5) (5,8,4,5)', expected: '0 0 1 1', logic: '0 0 1 5' },
];
const bridgesS4Single: CheckBatch['rows'] = [
  { input: 'N=5 D=1 · (4,5,1,2) (3,5,1,2) (4,5,1,2) (4,5,1,2) (4,5,1,2) (1,5,1,2)', expected: '6', logic: '33' },
  { input: 'N=8 D=1 · (7,8,1,2) (5,8,1,2) (1,6,1,2) (6,8,1,2) (6,8,1,2) (3,6,1,2)', expected: '15', logic: '40' },
  { input: 'N=7 D=1 · (5,7,1,2) (1,4,1,2) (5,7,1,2) (6,7,1,2) (5,7,1,2) (5,7,1,2) (6,7,1,2)', expected: '4', logic: '35' },
  { input: 'N=4 D=1 · (1,4,1,2) (3,4,1,2) (2,4,1,2) (2,4,1,2) (2,4,1,2) (3,4,1,2) (2,3,1,2)', expected: '6', logic: '70' },
  { input: 'N=8 D=1 · (6,7,1,2) (1,5,1,2) (7,8,1,2) (3,5,1,2) (1,8,1,2) (3,5,1,2)', expected: '15', logic: '51' },
  { input: 'N=8 D=1 · (2,4,1,2) (2,7,1,2) (2,8,1,2) (4,8,1,2) (6,8,1,2) (6,7,1,2) (4,8,1,2)', expected: '10', logic: '76' },
  { input: 'N=5 D=1 · (3,5,1,2) (4,5,1,2)', expected: '3' },
  { input: 'N=7 D=1 · (2,6,1,2) (6,7,1,2)', expected: '3' },
  { input: 'N=4 D=1 · (2,3,1,2) (3,4,1,2) (2,3,1,2) (3,4,1,2) (3,4,1,2) (2,3,1,2) (2,3,1,2) (1,4,1,2)', expected: '6', logic: '51' },
  { input: 'N=2 D=1 · (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2)', expected: '1', logic: '13' },
  { input: 'N=4 D=1 · (3,4,1,2) (2,3,1,2) (1,2,1,2) (2,4,1,2) (1,2,1,2) (2,4,1,2) (2,4,1,2) (1,4,1,2) (2,3,1,2)', expected: '6', logic: '102' },
  { input: 'N=2 D=1 · (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2) (1,2,1,2)', expected: '1', logic: '21' },
];

const bridges: PrelimProblem = {
  id: 'bridges', label: 'E', day: 0, name: { zh: '雨季的吊橋', en: 'Bridges in the Rain' },
  topics: [{ id: 'ds', w: 0.55 }, { id: 'graph', w: 0.45 }], primary: 'ds', secondary: 'graph',
  difficulty: 70, readMinutes: 6, testKind: 'tree', testCosts: { script: 4, reference: 15 },
  limits: {
    zh: '2 ≤ N ≤ 100,000，1 ≤ M,D ≤ 100,000。每座橋 [u,v,l,r] 滿足 1 ≤ u < v ≤ N，1 ≤ l < r ≤ D+1。同一對聚落可有多座橋。',
    en: '2 ≤ N ≤ 100,000 and 1 ≤ M,D ≤ 100,000. Bridge [u,v,l,r] has 1 ≤ u < v ≤ N and 1 ≤ l < r ≤ D+1. Parallel bridges are allowed.',
  },
  subtasks: [
    {
      points: 12, req: 29, brute: false, writeMinutes: 12, shape: 'all', complexity: 'normal',
      rule: { zh: 'D = 1', en: 'D = 1' },
      covers: [], dependencies: [],
      checks: [
        { id: 'single', sources: [], generator: 2, execute: 1, rows: bridgesS1Single },
      ],
    },
    {
      points: 17, req: 35, brute: true, writeMinutes: 18, shape: 'all', complexity: 'simple',
      rule: { zh: 'N、M、D 均不超過 300', en: 'N, M, D ≤ 300' },
      covers: [], dependencies: [{ from: 0, insight: 4 }],
      checks: [
        { id: 'single', sources: [0], generator: 2, execute: 1, rows: bridgesS2Single },
      ],
    },
    {
      points: 26, req: 48, brute: false, writeMinutes: 25, shape: 'all', complexity: 'normal',
      rule: { zh: '所有橋的 r = D+1', en: 'Every r equals D+1' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'open', sources: [1], generator: 3, execute: 2, rows: bridgesS3Open },
        { id: 'single', sources: [0], generator: 2, execute: 1, rows: bridgesS3Single },
      ],
    },
    {
      points: 45, req: 70, brute: false, writeMinutes: 49, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 6 }],
      checks: [
        { id: 'open', sources: [1, 2], generator: 3, execute: 2, rows: bridgesS4Open },
        { id: 'changes', sources: [1], generator: 8, execute: 4, rows: bridgesS4Changes },
        { id: 'single', sources: [0], generator: 2, execute: 1, rows: bridgesS4Single },
      ],
    },
  ],
};

// Last Delivery
const parcelsS1Basic: CheckBatch['rows'] = [
  { input: '{"a":[2,2],"K":1}', expected: '4' },
  { input: '{"a":[2,2,2],"K":1}', expected: '6' },
  { input: '{"a":[2,2,2,2],"K":1}', expected: '8' },
  { input: '{"a":[2,2,2,2,2],"K":1}', expected: '10' },
  { input: '{"a":[2,2,2,2,2,2],"K":1}', expected: '12' },
  { input: '{"a":[2,2,2,2,2,2,2],"K":1}', expected: '14' },
  { input: '{"a":[2,2,2,2,2,2,2,2],"K":1}', expected: '16' },
  { input: '{"a":[2,2,2,2,2],"K":2}', expected: '6', logic: '4' },
];
const parcelsS1Edge: CheckBatch['rows'] = [
  { input: '{"a":[2,2],"K":1}', expected: '4' },
  { input: '{"a":[2,2,2],"K":1}', expected: '6' },
  { input: '{"a":[2,2,2,2],"K":1}', expected: '8' },
  { input: '{"a":[2,2,2,2,2],"K":1}', expected: '10' },
  { input: '{"a":[2,2,2,2,2,2],"K":1}', expected: '12' },
  { input: '{"a":[2,2,2,2,2,2,2],"K":1}', expected: '14' },
  { input: '{"a":[2,2,2,2,2,2,2,2],"K":1}', expected: '16' },
  { input: '{"a":[4,9,5],"K":2}', expected: '13', boundary: '9' },
];
const parcelsS2Basic: CheckBatch['rows'] = [
  { input: '{"a":[2,2],"K":1}', expected: '4' },
  { input: '{"a":[2,2,2],"K":1}', expected: '6' },
  { input: '{"a":[2,2,2,2],"K":1}', expected: '8' },
  { input: '{"a":[2,2,2,2,2],"K":1}', expected: '10' },
  { input: '{"a":[2,2,2,2,2,2],"K":1}', expected: '12' },
  { input: '{"a":[2,2,2,2,2,2,2],"K":1}', expected: '14' },
  { input: '{"a":[2,2,2,2,2,2,2,2],"K":1}', expected: '16' },
  { input: '{"a":[2,2,2,2,2],"K":2}', expected: '6', logic: '4', boundary: '4' },
];

const parcels: PrelimProblem = {
  id: 'parcels', label: 'E', day: 0, name: { zh: '末班貨車', en: 'Last Delivery' },
  topics: [{ id: 'greedy', w: 0.7 }, { id: 'math', w: 0.3 }], primary: 'greedy', secondary: 'math',
  difficulty: 57, readMinutes: 6, testKind: 'pairs', testCosts: { script: 2, reference: 14 },
  limits: {
    zh: '1 ≤ K ≤ N ≤ 200,000 · 1 ≤ aᵢ ≤ 10⁹',
    en: '1 ≤ K ≤ N ≤ 200,000 · 1 ≤ aᵢ ≤ 10⁹',
  },
  subtasks: [
    {
      points: 14, req: 29, brute: true, writeMinutes: 13, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 14', en: 'N ≤ 14' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 4, execute: 2, rows: parcelsS1Basic },
        { id: 'edge', sources: [], generator: 9, execute: 2, rows: parcelsS1Edge },
      ],
    },
    {
      points: 17, req: 40, brute: false, writeMinutes: 21, shape: 'all', complexity: 'normal',
      rule: { zh: '所有箱子一樣重', en: 'Equal weights' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 4, execute: 2, rows: parcelsS2Basic },
      ],
    },
    {
      points: 22, req: 49, brute: false, writeMinutes: 31, shape: 'all', complexity: 'tricky',
      rule: { zh: 'N ≤ 1,000', en: 'N ≤ 1,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 4, execute: 2, rows: parcelsS1Basic },
        { id: 'edge', sources: [0], generator: 9, execute: 2, rows: parcelsS1Edge },
      ],
    },
    {
      points: 47, req: 57, brute: false, writeMinutes: 42, shape: 'all', complexity: 'tricky',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 4, execute: 2, rows: parcelsS1Basic },
        { id: 'edge', sources: [0], generator: 9, execute: 2, rows: parcelsS1Edge },
      ],
    },
  ],
};

// Gallery Walk
const galleryS1Basic: CheckBatch['rows'] = [
  { input: '{"a":[1,2],"q":[[1,2]]}', expected: '[2]' },
  { input: '{"a":[1,2,3],"q":[[1,3]]}', expected: '[3]' },
  { input: '{"a":[1,2,3,4],"q":[[1,4]]}', expected: '[4]' },
  { input: '{"a":[1,2,3,4,5],"q":[[1,5]]}', expected: '[5]' },
  { input: '{"a":[1,2,3,4,5,6],"q":[[1,6]]}', expected: '[6]' },
  { input: '{"a":[1,2,3,4,5,6,7],"q":[[1,7]]}', expected: '[7]' },
  { input: '{"a":[1,2,3,4,5,6,7,8],"q":[[1,8]]}', expected: '[8]' },
  { input: '{"a":[3,2,3],"q":[[1,3]]}', expected: '[2]', logic: '[3]' },
];
const galleryS1Edge: CheckBatch['rows'] = [
  { input: '{"a":[1,2],"q":[[1,2]]}', expected: '[2]' },
  { input: '{"a":[1,2,3],"q":[[1,3]]}', expected: '[3]' },
  { input: '{"a":[1,2,3,4],"q":[[1,4]]}', expected: '[4]' },
  { input: '{"a":[1,2,3,4,5],"q":[[1,5]]}', expected: '[5]' },
  { input: '{"a":[1,2,3,4,5,6],"q":[[1,6]]}', expected: '[6]' },
  { input: '{"a":[1,2,3,4,5,6,7],"q":[[1,7]]}', expected: '[7]' },
  { input: '{"a":[1,2,3,4,5,6,7,8],"q":[[1,8]]}', expected: '[8]' },
  { input: '{"a":[2,3,2,4],"q":[[2,3],[2,4]]}', expected: '[2,3]', boundary: '[1,2]' },
];
const galleryS2Basic: CheckBatch['rows'] = [
  { input: '{"a":[1,2],"q":[[1,2]]}', expected: '[2]' },
  { input: '{"a":[1,2,3],"q":[[1,3]]}', expected: '[3]' },
  { input: '{"a":[1,2,3,4],"q":[[1,4]]}', expected: '[4]' },
  { input: '{"a":[1,2,3,4,5],"q":[[1,5]]}', expected: '[5]' },
  { input: '{"a":[1,2,3,4,5,6],"q":[[1,6]]}', expected: '[6]' },
  { input: '{"a":[1,2,3,4,5,6,7],"q":[[1,7]]}', expected: '[7]' },
  { input: '{"a":[1,2,3,4,5,6,7,8],"q":[[1,8]]}', expected: '[8]' },
  { input: '{"a":[3,2,3],"q":[[1,3]]}', expected: '[2]', logic: '[3]', boundary: '[3]' },
];

const gallery: PrelimProblem = {
  id: 'gallery', label: 'E', day: 0, name: { zh: '走廊策展人', en: 'Gallery Walk' },
  topics: [{ id: 'ds', w: 1 }], primary: 'ds', secondary: 'ds',
  difficulty: 64, readMinutes: 7, testKind: 'sequence', testCosts: { script: 2, reference: 14 },
  limits: {
    zh: '1 ≤ N, Q ≤ 200,000 · 1 ≤ aᵢ ≤ 10⁹ · 1 ≤ L ≤ R ≤ N',
    en: '1 ≤ N, Q ≤ 200,000 · 1 ≤ aᵢ ≤ 10⁹ · 1 ≤ L ≤ R ≤ N',
  },
  subtasks: [
    {
      points: 10, req: 36, brute: true, writeMinutes: 16, shape: 'all', complexity: 'simple',
      rule: { zh: 'N, Q ≤ 12', en: 'N, Q ≤ 12' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 4, execute: 2, rows: galleryS1Basic },
        { id: 'edge', sources: [], generator: 9, execute: 2, rows: galleryS1Edge },
      ],
    },
    {
      points: 14, req: 46, brute: false, writeMinutes: 23, shape: 'all', complexity: 'normal',
      rule: { zh: '每人都從第 1 幅開始', en: 'Every query starts at 1' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 4, execute: 2, rows: galleryS2Basic },
      ],
    },
    {
      points: 18, req: 56, brute: false, writeMinutes: 37, shape: 'all', complexity: 'intricate',
      rule: { zh: 'N, Q ≤ 1,500', en: 'N, Q ≤ 1,500' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 4, execute: 2, rows: galleryS1Basic },
        { id: 'edge', sources: [0], generator: 9, execute: 2, rows: galleryS1Edge },
      ],
    },
    {
      points: 58, req: 64, brute: false, writeMinutes: 54, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 1, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 4, execute: 2, rows: galleryS1Basic },
        { id: 'edge', sources: [0], generator: 9, execute: 2, rows: galleryS1Edge },
      ],
    },
  ],
};

// Subsea Cable
const islandsS1Basic: CheckBatch['rows'] = [
  { input: '{"n":2,"edges":[[1,2,1]]}', expected: '1' },
  { input: '{"n":3,"edges":[[1,2,1],[2,3,1]]}', expected: '4' },
  { input: '{"n":4,"edges":[[1,2,1],[2,3,1],[3,4,1]]}', expected: '10' },
  { input: '{"n":5,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1]]}', expected: '20' },
  { input: '{"n":6,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1]]}', expected: '35' },
  { input: '{"n":7,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1]]}', expected: '56' },
  { input: '{"n":8,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1],[7,8,1]]}', expected: '84' },
  { input: '{"n":4,"edges":[[1,2,1],[1,3,1],[1,4,1]]}', expected: '9', logic: '3', boundary: '3' },
];
const islandsS3Basic: CheckBatch['rows'] = [
  { input: '{"n":2,"edges":[[1,2,1]]}', expected: '1' },
  { input: '{"n":3,"edges":[[1,2,1],[2,3,1]]}', expected: '4' },
  { input: '{"n":4,"edges":[[1,2,1],[2,3,1],[3,4,1]]}', expected: '10' },
  { input: '{"n":5,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1]]}', expected: '20' },
  { input: '{"n":6,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1]]}', expected: '35' },
  { input: '{"n":7,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1]]}', expected: '56' },
  { input: '{"n":8,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1],[7,8,1]]}', expected: '84' },
  { input: '{"n":4,"edges":[[1,2,1],[1,3,1],[1,4,1]]}', expected: '9', logic: '3' },
];
const islandsS3Edge: CheckBatch['rows'] = [
  { input: '{"n":2,"edges":[[1,2,1]]}', expected: '1' },
  { input: '{"n":3,"edges":[[1,2,1],[2,3,1]]}', expected: '4' },
  { input: '{"n":4,"edges":[[1,2,1],[2,3,1],[3,4,1]]}', expected: '10' },
  { input: '{"n":5,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1]]}', expected: '20' },
  { input: '{"n":6,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1]]}', expected: '35' },
  { input: '{"n":7,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1]]}', expected: '56' },
  { input: '{"n":8,"edges":[[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1],[7,8,1]]}', expected: '84' },
  { input: '{"n":3,"edges":[[1,2,4],[2,3,7]]}', expected: '22', boundary: '4' },
];

const islands: PrelimProblem = {
  id: 'islands', label: 'E', day: 0, name: { zh: '海底電纜', en: 'Subsea Cable' },
  topics: [{ id: 'graph', w: 0.7 }, { id: 'math', w: 0.3 }], primary: 'graph', secondary: 'math',
  difficulty: 68, readMinutes: 7, testKind: 'tree', testCosts: { script: 2, reference: 14 },
  limits: {
    zh: '2 ≤ N ≤ 200,000 · 1 ≤ w ≤ 10⁹',
    en: '2 ≤ N ≤ 200,000 · 1 ≤ w ≤ 10⁹',
  },
  subtasks: [
    {
      points: 9, req: 38, brute: true, writeMinutes: 18, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 10，每條電纜長度為 1', en: 'N ≤ 10, Unit lengths only' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 4, execute: 2, rows: islandsS1Basic },
      ],
    },
    {
      points: 13, req: 49, brute: false, writeMinutes: 28, shape: 'all', complexity: 'normal',
      rule: { zh: '每條電纜長度為 1', en: 'Unit lengths only' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0], generator: 4, execute: 2, rows: islandsS1Basic },
      ],
    },
    {
      points: 16, req: 60, brute: false, writeMinutes: 38, shape: 'all', complexity: 'intricate',
      rule: { zh: 'N ≤ 1,500', en: 'N ≤ 1,500' },
      covers: [0], dependencies: [],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 4, execute: 2, rows: islandsS3Basic },
        { id: 'edge', sources: [], generator: 9, execute: 2, rows: islandsS3Edge },
      ],
    },
    {
      points: 62, req: 68, brute: false, writeMinutes: 62, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 4, execute: 2, rows: islandsS3Basic },
        { id: 'edge', sources: [], generator: 9, execute: 2, rows: islandsS3Edge },
      ],
    },
  ],
};

// Charging Docks
const robotsS1Basic: CheckBatch['rows'] = [
  { input: '{"m":2,"options":[[1],[2]]}', expected: '2' },
  { input: '{"m":3,"options":[[1],[2],[3]]}', expected: '3' },
  { input: '{"m":4,"options":[[1],[2],[3],[4]]}', expected: '4' },
  { input: '{"m":5,"options":[[1],[2],[3],[4],[5]]}', expected: '5' },
  { input: '{"m":6,"options":[[1],[2],[3],[4],[5],[6]]}', expected: '6' },
  { input: '{"m":7,"options":[[1],[2],[3],[4],[5],[6],[7]]}', expected: '7' },
  { input: '{"m":8,"options":[[1],[2],[3],[4],[5],[6],[7],[8]]}', expected: '8' },
  { input: '{"m":2,"options":[[1],[1]]}', expected: '1', logic: '2', boundary: '2' },
];
const robotsS3Basic: CheckBatch['rows'] = [
  { input: '{"m":2,"options":[[1],[2]]}', expected: '2' },
  { input: '{"m":3,"options":[[1],[2],[3]]}', expected: '3' },
  { input: '{"m":4,"options":[[1],[2],[3],[4]]}', expected: '4' },
  { input: '{"m":5,"options":[[1],[2],[3],[4],[5]]}', expected: '5' },
  { input: '{"m":6,"options":[[1],[2],[3],[4],[5],[6]]}', expected: '6' },
  { input: '{"m":7,"options":[[1],[2],[3],[4],[5],[6],[7]]}', expected: '7' },
  { input: '{"m":8,"options":[[1],[2],[3],[4],[5],[6],[7],[8]]}', expected: '8' },
  { input: '{"m":2,"options":[[1],[1]]}', expected: '1', logic: '2' },
];
const robotsS3Edge: CheckBatch['rows'] = [
  { input: '{"m":2,"options":[[1],[2]]}', expected: '2' },
  { input: '{"m":3,"options":[[1],[2],[3]]}', expected: '3' },
  { input: '{"m":4,"options":[[1],[2],[3],[4]]}', expected: '4' },
  { input: '{"m":5,"options":[[1],[2],[3],[4],[5]]}', expected: '5' },
  { input: '{"m":6,"options":[[1],[2],[3],[4],[5],[6]]}', expected: '6' },
  { input: '{"m":7,"options":[[1],[2],[3],[4],[5],[6],[7]]}', expected: '7' },
  { input: '{"m":8,"options":[[1],[2],[3],[4],[5],[6],[7],[8]]}', expected: '8' },
  { input: '{"m":2,"options":[[2,1],[2]]}', expected: '2', boundary: '1' },
];

const robots: PrelimProblem = {
  id: 'robots', label: 'E', day: 0, name: { zh: '充電插座', en: 'Charging Docks' },
  topics: [{ id: 'graph', w: 0.7 }, { id: 'ds', w: 0.3 }], primary: 'graph', secondary: 'ds',
  difficulty: 70, readMinutes: 8, testKind: 'tree', testCosts: { script: 2, reference: 14 },
  limits: {
    zh: '1 ≤ N, M ≤ 20,000，清單總長 ≤ 100,000',
    en: '1 ≤ N, M ≤ 20,000, at most 100,000 entries in total',
  },
  subtasks: [
    {
      points: 7, req: 42, brute: true, writeMinutes: 20, shape: 'all', complexity: 'simple',
      rule: { zh: 'N, M ≤ 10，每台至多相容一個插座', en: 'N, M ≤ 10, At most one option per robot' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 4, execute: 2, rows: robotsS1Basic },
      ],
    },
    {
      points: 11, req: 52, brute: false, writeMinutes: 29, shape: 'all', complexity: 'normal',
      rule: { zh: '每台至多相容一個插座', en: 'At most one option per robot' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0], generator: 4, execute: 2, rows: robotsS1Basic },
      ],
    },
    {
      points: 17, req: 61, brute: false, writeMinutes: 41, shape: 'all', complexity: 'intricate',
      rule: { zh: 'N, M ≤ 300', en: 'N, M ≤ 300' },
      covers: [0], dependencies: [],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 4, execute: 2, rows: robotsS3Basic },
        { id: 'edge', sources: [], generator: 9, execute: 2, rows: robotsS3Edge },
      ],
    },
    {
      points: 65, req: 70, brute: false, writeMinutes: 69, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 4, execute: 2, rows: robotsS3Basic },
        { id: 'edge', sources: [], generator: 9, execute: 2, rows: robotsS3Edge },
      ],
    },
  ],
};

export const E = [bridges, parcels, gallery, islands, robots];
