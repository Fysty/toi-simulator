import type { CheckBatch } from '../../../core/contest/stressTypes.ts';
import type { PrelimProblem } from './index.ts';

// Lantern Procession
const lanternS1Valid: CheckBatch['rows'] = [
  { input: '1 2 3', expected: '1 2 3', valid: '1 3 2' },
  { input: '1 2 3 4', expected: '1 2 3 4', valid: '1 3 2 4' },
  { input: '1 2 3 4 5', expected: '1 2 3 4 5', valid: '1 4 2 5 3' },
  { input: '1 2 3 4 5 6', expected: '1 2 3 4 5 6', valid: '1 4 2 5 3 6' },
  { input: '1 2 3 4 5 6 7', expected: '1 2 3 4 5 6 7', valid: '1 5 2 6 3 7 4' },
  { input: '1 2 3 4 5 6 7 8', expected: '1 2 3 4 5 6 7 8', valid: '1 5 2 6 3 7 4 8' },
  { input: '1 2 3', expected: '1 2 3', valid: '1 3 2' },
  { input: '1 2 3 4', expected: '1 2 3 4', valid: '1 3 2 4' },
  { input: '1 2 3 4 5', expected: '1 2 3 4 5', valid: '1 4 2 5 3' },
  { input: '1 2 3 4 5 6', expected: '1 2 3 4 5 6', valid: '1 4 2 5 3 6' },
  { input: '1 2 3 4 5 6 7', expected: '1 2 3 4 5 6 7', valid: '1 5 2 6 3 7 4' },
  { input: '1 2 3 4 5 6 7 8', expected: '1 2 3 4 5 6 7 8', valid: '1 5 2 6 3 7 4 8', boundary: '5 2 6 3 7 4 8', logic: '5 2 6 3 7 4 8' },
];
const lanternS2Valid: CheckBatch['rows'] = [
  { input: '1 2 1 2', expected: '3 4 1 2', valid: '1 2 3 4' },
  { input: '2 1 2 2 1 1 1 2', expected: '8 7 4 6 3 5 1 2', valid: '1 2 3 5 4 6 8 7' },
  { input: '1 1 2 2', expected: '2 4 1 3', valid: '1 3 2 4' },
  { input: '2 1 2 1 1', expected: '5 3 4 1 2', valid: '2 1 4 3 5', logic: '1 4 3 5 2', boundary: '1 4 3 5 2' },
  { input: '1 2 2 1 1 2', expected: '5 6 4 3 1 2', valid: '1 2 4 3 5 6' },
  { input: '1 2 1 2 2 1', expected: '6 5 3 4 1 2', valid: '1 2 3 4 6 5' },
  { input: '2 1 1 2 1 1 2', expected: '6 7 5 4 3 1 2', valid: '2 1 3 4 5 7 6', logic: '1 3 4 5 7 6 2', boundary: '1 3 4 5 7 6 2' },
  { input: '2 1 1 1 2 1 2', expected: '6 7 4 5 3 1 2', valid: '2 1 3 5 4 7 6', logic: '1 3 5 4 7 6 2', boundary: '1 3 5 4 7 6 2' },
  { input: '2 1 2 1', expected: '3 4 1 2', valid: '1 2 3 4' },
  { input: '2 2 1 1', expected: '2 4 1 3', valid: '1 3 2 4' },
  { input: '1 1 2 2 3', expected: '2 4 1 3 5', valid: '1 4 2 5 3' },
  { input: '2 1 1', expected: '3 1 2', valid: '2 1 3', logic: '1 3 2', boundary: '1 3 2' },
];
const lanternS3Valid: CheckBatch['rows'] = [
  { input: '4 3 2 1 3 1 2', expected: '5 7 6 2 3 4 1', valid: '2 4 5 6 3 1 7' },
  { input: '2 2 1 1', expected: '2 4 1 3', valid: '1 3 2 4' },
  { input: '1 1 2 1 2 1 2 2', expected: '6 8 4 7 2 5 1 3', valid: '1 3 2 5 4 7 6 8' },
  { input: '1 2 1', expected: '3 2 1', valid: '1 2 3', logic: '2 3 1', boundary: '2 3 1' },
  { input: '1 3 1 2 2 3', expected: '3 6 5 1 2 4', valid: '1 6 3 4 2 5' },
  { input: '4 3 1 5 1 2 2', expected: '5 7 3 6 1 2 4', valid: '3 1 5 2 6 4 7' },
  { input: '2 1 2 1 1 2', expected: '6 5 3 4 1 2', valid: '1 2 3 4 6 5' },
  { input: '1 1 1 2 2 2 1', expected: '7 6 3 5 2 4 1', valid: '1 4 2 5 3 6 7', logic: '4 2 5 3 6 7 1', boundary: '4 2 5 3 6 7 1' },
  { input: '3 2 1', expected: '1 2 3', valid: '1 3 2' },
  { input: '2 1 1', expected: '3 1 2', valid: '2 1 3', logic: '1 3 2', boundary: '1 3 2' },
  { input: '1 1 2 2 3', expected: '2 4 1 3 5', valid: '1 4 2 5 3' },
  { input: '2 2 3 1 1', expected: '2 5 1 4 3', valid: '1 5 2 3 4' },
];
const lanternS4Valid: CheckBatch['rows'] = [
  { input: '2 2 1 1', expected: '2 4 1 3', valid: '1 3 2 4' },
  { input: '2 1 3 4', expected: '1 2 3 4', valid: '1 3 2 4' },
  { input: '1 1 2 2 3 4 5', expected: '2 4 1 3 5 6 7', valid: '1 5 2 6 3 7 4' },
  { input: '1 2 4 3', expected: '1 2 3 4', valid: '1 3 2 4' },
  { input: '4 2 1 1 3 3 2', expected: '7 4 6 2 3 5 1', valid: '2 5 7 6 3 1 4' },
  { input: '4 3 2 1', expected: '1 2 3 4', valid: '1 3 2 4' },
  { input: '2 1 1 1 2 2 1', expected: '7 6 4 5 3 1 2', valid: '2 1 3 5 4 6 7', logic: '1 3 5 4 6 7 2', boundary: '1 3 5 4 6 7 2' },
  { input: '4 2 1 1 3 3 2', expected: '7 4 6 2 3 5 1', valid: '2 5 7 6 3 1 4' },
  { input: '1 1 2 4 2 3', expected: '2 5 1 3 4 6', valid: '1 5 2 4 3 6' },
  { input: '4 3 2 4 3 1 1 2', expected: '4 5 8 7 1 2 3 6', valid: '1 3 4 8 2 6 5 7' },
  { input: '1 1 2 2 3', expected: '2 4 1 3 5', valid: '1 4 2 5 3' },
  { input: '1 2 3 4 2 3 1', expected: '7 5 6 1 2 3 4', valid: '1 3 7 6 2 4 5' },
];
const lanternS4Tight: CheckBatch['rows'] = [
  { input: '2 1 2 2 2 1 1 2 1 2 2 1 1 2 1 1 1 1 2', expected: '18 19 17 14 16 11 15 10 13 8 12 5 9 4 7 3 6 1 2', valid: '2 1 6 3 7 4 9 5 12 8 13 10 15 11 16 14 17 19 18', logic: '1 6 3 7 4 9 5 12 8 13 10 15 11 16 14 17 19 18 2', boundary: '1 6 3 7 4 9 5 12 8 13 10 15 11 16 14 17 19 18 2' },
  { input: '1 1 2', expected: '2 3 1', valid: '1 3 2', logic: '3 2 1', boundary: '3 2 1' },
  { input: '2 2 2 1 1 1 1', expected: '7 3 6 2 5 1 4', valid: '4 1 5 2 6 3 7', logic: '1 5 2 6 3 7 4', boundary: '1 5 2 6 3 7 4' },
  { input: '1 2 1 1 2 2 1 1 1 2 2', expected: '9 11 8 10 7 6 4 5 3 2 1', valid: '1 2 3 5 4 6 7 10 8 11 9', logic: '2 3 5 4 6 7 10 8 11 9 1', boundary: '2 3 5 4 6 7 10 8 11 9 1' },
  { input: '2 2 1 1 2 2 1 1 2 2 1 1 1 2 1 1 2 2 1', expected: '19 18 16 17 15 14 13 10 12 9 11 6 8 5 7 2 4 1 3', valid: '3 1 4 2 7 5 8 6 11 9 12 10 13 14 15 17 16 18 19', logic: '1 4 2 7 5 8 6 11 9 12 10 13 14 15 17 16 18 19 3', boundary: '1 4 2 7 5 8 6 11 9 12 10 13 14 15 17 16 18 19 3' },
  { input: '1 2 2 1 1 1 1 1 1 2 2 2 1 2 2 2 1', expected: '17 16 13 15 9 14 8 12 7 11 6 10 5 3 4 2 1', valid: '1 2 4 3 5 10 6 11 7 12 8 14 9 15 13 16 17', logic: '2 4 3 5 10 6 11 7 12 8 14 9 15 13 16 17 1', boundary: '2 4 3 5 10 6 11 7 12 8 14 9 15 13 16 17 1' },
  { input: '1 1 1 1 2 2 1 2 2 1 2 2 1 2 1', expected: '15 14 13 12 10 11 7 9 4 8 3 6 2 5 1', valid: '1 5 2 6 3 8 4 9 7 11 10 12 13 14 15', logic: '5 2 6 3 8 4 9 7 11 10 12 13 14 15 1', boundary: '5 2 6 3 8 4 9 7 11 10 12 13 14 15 1' },
  { input: '2 1 1 1 1 1 2 1 2 2 2', expected: '8 11 6 10 5 9 4 7 3 1 2', valid: '2 1 3 7 4 9 5 10 6 11 8', logic: '1 3 7 4 9 5 10 6 11 8 2', boundary: '1 3 7 4 9 5 10 6 11 8 2' },
  { input: '1 2 1 2 2 1 1 2 2 1 1', expected: '11 9 10 8 7 5 6 4 3 2 1', valid: '1 2 3 4 6 5 7 8 10 9 11', logic: '2 3 4 6 5 7 8 10 9 11 1', boundary: '2 3 4 6 5 7 8 10 9 11 1' },
  { input: '2 1 1 2 1 1 2 2 1 2 2 1 1', expected: '13 11 12 10 9 8 6 7 5 4 3 1 2', valid: '2 1 3 4 5 7 6 8 9 10 12 11 13', logic: '1 3 4 5 7 6 8 9 10 12 11 13 2', boundary: '1 3 4 5 7 6 8 9 10 12 11 13 2' },
  { input: '2 2 1 1 1', expected: '5 2 4 1 3', valid: '3 1 4 2 5', logic: '1 4 2 5 3', boundary: '1 4 2 5 3' },
  { input: '1 2 2 1 1 2 2 1 1 2 1 1 2 2 1 2 1', expected: '17 16 15 14 12 13 11 10 9 7 8 6 5 3 4 2 1', valid: '1 2 4 3 5 6 8 7 9 10 11 13 12 14 15 16 17', logic: '2 4 3 5 6 8 7 9 10 11 13 12 14 15 16 17 1', boundary: '2 4 3 5 6 8 7 9 10 11 13 12 14 15 16 17 1' },
];

const lantern: PrelimProblem = {
  id: 'lantern', label: 'B', day: 0, name: { zh: '提燈出巡', en: 'Lantern Procession' },
  topics: [{ id: 'adhoc', w: 0.6 }, { id: 'greedy', w: 0.4 }], primary: 'adhoc', secondary: 'greedy',
  difficulty: 42, readMinutes: 4, testKind: 'checker', testCosts: { script: 9, reference: 0 },
  limits: {
    zh: '3 ≤ N ≤ 200,000，1 ≤ aᵢ ≤ N。每一色最多出現 ⌈N/2⌉ 次，保證有解。',
    en: '3 ≤ N ≤ 200,000 and 1 ≤ aᵢ ≤ N. Each color occurs at most ⌈N/2⌉ times. A solution exists.',
  },
  subtasks: [
    {
      points: 10, req: 10, brute: false, writeMinutes: 4, shape: 'all', complexity: 'simple',
      rule: { zh: '燈色互不相同', en: 'All colors distinct' },
      covers: [], dependencies: [],
      checks: [
        { id: 'valid', sources: [], generator: 3, execute: 2, rows: lanternS1Valid },
      ],
    },
    {
      points: 20, req: 22, brute: false, writeMinutes: 8, shape: 'all', complexity: 'simple',
      rule: { zh: '恰有兩種燈色', en: 'Exactly two colors' },
      covers: [], dependencies: [],
      checks: [
        { id: 'valid', sources: [], generator: 3, execute: 2, rows: lanternS2Valid },
      ],
    },
    {
      points: 20, req: 26, brute: true, writeMinutes: 11, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 8', en: 'N ≤ 8' },
      covers: [], dependencies: [],
      checks: [
        { id: 'valid', sources: [], generator: 3, execute: 2, rows: lanternS3Valid },
      ],
    },
    {
      points: 50, req: 42, brute: false, writeMinutes: 22, shape: 'all', complexity: 'normal',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 1, insight: 4 }],
      checks: [
        { id: 'valid', sources: [], generator: 3, execute: 2, rows: lanternS4Valid },
        { id: 'tight', sources: [], generator: 4, execute: 2, rows: lanternS4Tight },
      ],
    },
  ],
};

// Picnic Vouchers
const picnicS1Basic: CheckBatch['rows'] = [
  { input: '{"a":[2,3],"K":6}', expected: '1' },
  { input: '{"a":[3,4],"K":8}', expected: '1' },
  { input: '{"a":[4,5],"K":10}', expected: '1' },
  { input: '{"a":[5,6],"K":12}', expected: '1' },
  { input: '{"a":[6,7],"K":14}', expected: '1' },
  { input: '{"a":[7,8],"K":16}', expected: '1' },
  { input: '{"a":[8,9],"K":18}', expected: '1' },
  { input: '{"a":[2,2,2],"K":5}', expected: '3', logic: '1' },
];
const picnicS1Edge: CheckBatch['rows'] = [
  { input: '{"a":[2,3],"K":6}', expected: '1' },
  { input: '{"a":[3,4],"K":8}', expected: '1' },
  { input: '{"a":[4,5],"K":10}', expected: '1' },
  { input: '{"a":[5,6],"K":12}', expected: '1' },
  { input: '{"a":[6,7],"K":14}', expected: '1' },
  { input: '{"a":[7,8],"K":16}', expected: '1' },
  { input: '{"a":[8,9],"K":18}', expected: '1' },
  { input: '{"a":[2,3,5,6],"K":8}', expected: '4', boundary: '2' },
];
const picnicS2Basic: CheckBatch['rows'] = [
  { input: '{"a":[2,3],"K":6}', expected: '1' },
  { input: '{"a":[3,4],"K":8}', expected: '1' },
  { input: '{"a":[4,5],"K":10}', expected: '1' },
  { input: '{"a":[5,6],"K":12}', expected: '1' },
  { input: '{"a":[6,7],"K":14}', expected: '1' },
  { input: '{"a":[7,8],"K":16}', expected: '1' },
  { input: '{"a":[8,9],"K":18}', expected: '1' },
  { input: '{"a":[2,2,2],"K":5}', expected: '3', logic: '1', boundary: '1' },
];

const picnic: PrelimProblem = {
  id: 'picnic', label: 'B', day: 0, name: { zh: '野餐券', en: 'Picnic Vouchers' },
  topics: [{ id: 'greedy', w: 1 }], primary: 'greedy', secondary: 'greedy',
  difficulty: 42, readMinutes: 4, testKind: 'pairs', testCosts: { script: 2, reference: 7 },
  limits: {
    zh: '2 ≤ N ≤ 200,000 · 1 ≤ K, aᵢ ≤ 10⁹',
    en: '2 ≤ N ≤ 200,000 · 1 ≤ K, aᵢ ≤ 10⁹',
  },
  subtasks: [
    {
      points: 15, req: 18, brute: true, writeMinutes: 8, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 12', en: 'N ≤ 12' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 2, execute: 1, rows: picnicS1Basic },
        { id: 'edge', sources: [], generator: 4, execute: 1, rows: picnicS1Edge },
      ],
    },
    {
      points: 22, req: 27, brute: false, writeMinutes: 12, shape: 'all', complexity: 'simple',
      rule: { zh: '只有兩種價格以內', en: 'At most two distinct prices' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 2, execute: 1, rows: picnicS2Basic },
      ],
    },
    {
      points: 21, req: 34, brute: false, writeMinutes: 16, shape: 'all', complexity: 'normal',
      rule: { zh: 'N ≤ 3,000', en: 'N ≤ 3,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: picnicS1Basic },
        { id: 'edge', sources: [0], generator: 4, execute: 1, rows: picnicS1Edge },
      ],
    },
    {
      points: 42, req: 42, brute: false, writeMinutes: 24, shape: 'all', complexity: 'normal',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: picnicS1Basic },
        { id: 'edge', sources: [0], generator: 4, execute: 1, rows: picnicS1Edge },
      ],
    },
  ],
};

// Night Duty
const restS1Basic: CheckBatch['rows'] = [
  { input: '{"a":[0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[1,1]}', expected: '1', logic: '2' },
];
const restS1Edge: CheckBatch['rows'] = [
  { input: '{"a":[0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[5,8,6]}', expected: '11', boundary: '8' },
];
const restS2Basic: CheckBatch['rows'] = [
  { input: '{"a":[0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[0,0,0,0,0,0,0,0,1]}', expected: '1' },
  { input: '{"a":[1,1]}', expected: '1', logic: '2', boundary: '2' },
];

const rest: PrelimProblem = {
  id: 'rest', label: 'B', day: 0, name: { zh: '輪值表', en: 'Night Duty' },
  topics: [{ id: 'dp', w: 1 }], primary: 'dp', secondary: 'dp',
  difficulty: 48, readMinutes: 4, testKind: 'sequence', testCosts: { script: 2, reference: 7 },
  limits: {
    zh: '1 ≤ N ≤ 300,000 · 0 ≤ aᵢ ≤ 10⁹',
    en: '1 ≤ N ≤ 300,000 · 0 ≤ aᵢ ≤ 10⁹',
  },
  subtasks: [
    {
      points: 13, req: 23, brute: true, writeMinutes: 10, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 16', en: 'N ≤ 16' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 2, execute: 1, rows: restS1Basic },
        { id: 'edge', sources: [], generator: 4, execute: 1, rows: restS1Edge },
      ],
    },
    {
      points: 17, req: 30, brute: false, writeMinutes: 14, shape: 'all', complexity: 'normal',
      rule: { zh: '每晚都只有 0 或 1 點', en: 'Rewards are 0 or 1' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 2, execute: 1, rows: restS2Basic },
      ],
    },
    {
      points: 23, req: 38, brute: false, writeMinutes: 21, shape: 'all', complexity: 'normal',
      rule: { zh: 'N ≤ 2,000', en: 'N ≤ 2,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: restS1Basic },
        { id: 'edge', sources: [0], generator: 4, execute: 1, rows: restS1Edge },
      ],
    },
    {
      points: 47, req: 48, brute: false, writeMinutes: 29, shape: 'all', complexity: 'tricky',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 1, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: restS1Basic },
        { id: 'edge', sources: [0], generator: 4, execute: 1, rows: restS1Edge },
      ],
    },
  ],
};

// Fireworks
const skylineS1Basic: CheckBatch['rows'] = [
  { input: '{"h":[1,2]}', expected: '1' },
  { input: '{"h":[1,2,3]}', expected: '2' },
  { input: '{"h":[1,2,3,4]}', expected: '3' },
  { input: '{"h":[1,2,3,4,5]}', expected: '4' },
  { input: '{"h":[1,2,3,4,5,6]}', expected: '5' },
  { input: '{"h":[1,2,3,4,5,6,7]}', expected: '6' },
  { input: '{"h":[1,2,3,4,5,6,7,8]}', expected: '7' },
  { input: '{"h":[2,2,3]}', expected: '3', logic: '2' },
];
const skylineS1Edge: CheckBatch['rows'] = [
  { input: '{"h":[1,2]}', expected: '1' },
  { input: '{"h":[1,2,3]}', expected: '2' },
  { input: '{"h":[1,2,3,4]}', expected: '3' },
  { input: '{"h":[1,2,3,4,5]}', expected: '4' },
  { input: '{"h":[1,2,3,4,5,6]}', expected: '5' },
  { input: '{"h":[1,2,3,4,5,6,7]}', expected: '6' },
  { input: '{"h":[1,2,3,4,5,6,7,8]}', expected: '7' },
  { input: '{"h":[6,2,3,8]}', expected: '5', boundary: '2' },
];
const skylineS2Basic: CheckBatch['rows'] = [
  { input: '{"h":[1,2]}', expected: '1' },
  { input: '{"h":[1,2,3]}', expected: '2' },
  { input: '{"h":[1,2,3,4]}', expected: '3' },
  { input: '{"h":[1,2,3,4,5]}', expected: '4' },
  { input: '{"h":[1,2,3,4,5,6]}', expected: '5' },
  { input: '{"h":[1,2,3,4,5,6,7]}', expected: '6' },
  { input: '{"h":[1,2,3,4,5,6,7,8]}', expected: '7' },
  { input: '{"h":[2,2,3]}', expected: '3', logic: '2', boundary: '2' },
];

const skyline: PrelimProblem = {
  id: 'skyline', label: 'B', day: 0, name: { zh: '看見煙火', en: 'Fireworks' },
  topics: [{ id: 'ds', w: 1 }], primary: 'ds', secondary: 'ds',
  difficulty: 53, readMinutes: 5, testKind: 'sequence', testCosts: { script: 2, reference: 7 },
  limits: {
    zh: '1 ≤ N ≤ 500,000 · 1 ≤ hᵢ ≤ 10⁹',
    en: '1 ≤ N ≤ 500,000 · 1 ≤ hᵢ ≤ 10⁹',
  },
  subtasks: [
    {
      points: 12, req: 26, brute: true, writeMinutes: 12, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 20', en: 'N ≤ 20' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 2, execute: 1, rows: skylineS1Basic },
        { id: 'edge', sources: [], generator: 4, execute: 1, rows: skylineS1Edge },
      ],
    },
    {
      points: 15, req: 34, brute: false, writeMinutes: 16, shape: 'all', complexity: 'normal',
      rule: { zh: '高度不遞減', en: 'Nondecreasing heights' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 2, execute: 1, rows: skylineS2Basic },
      ],
    },
    {
      points: 20, req: 44, brute: false, writeMinutes: 24, shape: 'all', complexity: 'tricky',
      rule: { zh: 'N ≤ 3,000', en: 'N ≤ 3,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: skylineS1Basic },
        { id: 'edge', sources: [0], generator: 4, execute: 1, rows: skylineS1Edge },
      ],
    },
    {
      points: 53, req: 53, brute: false, writeMinutes: 36, shape: 'all', complexity: 'tricky',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: skylineS1Basic },
        { id: 'edge', sources: [0], generator: 4, execute: 1, rows: skylineS1Edge },
      ],
    },
  ],
};

// Badge Hunt
const badgesS1Basic: CheckBatch['rows'] = [
  { input: '{"S":"AAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"ABA","T":"AC"}', expected: '0', logic: '3', boundary: '3' },
];
const badgesS3Basic: CheckBatch['rows'] = [
  { input: '{"S":"AAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"ABA","T":"AC"}', expected: '0', logic: '3' },
];
const badgesS3Edge: CheckBatch['rows'] = [
  { input: '{"S":"AAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AAAAAAAAB","T":"AB"}', expected: '2' },
  { input: '{"S":"AACBBBA","T":"AAB"}', expected: '4', boundary: '2' },
];

const badges: PrelimProblem = {
  id: 'badges', label: 'B', day: 0, name: { zh: '尋找隊徽', en: 'Badge Hunt' },
  topics: [{ id: 'string', w: 0.7 }, { id: 'ds', w: 0.3 }], primary: 'string', secondary: 'ds',
  difficulty: 57, readMinutes: 5, testKind: 'sequence', testCosts: { script: 2, reference: 7 },
  limits: {
    zh: '1 ≤ |T| ≤ N = |S| ≤ 300,000 · A–Z',
    en: '1 ≤ |T| ≤ N = |S| ≤ 300,000 · A–Z',
  },
  subtasks: [
    {
      points: 10, req: 30, brute: true, writeMinutes: 13, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 12，T 沒有重複字母', en: 'N ≤ 12, Distinct letters in T' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 2, execute: 1, rows: badgesS1Basic },
      ],
    },
    {
      points: 15, req: 38, brute: false, writeMinutes: 19, shape: 'all', complexity: 'normal',
      rule: { zh: 'T 沒有重複字母', en: 'Distinct letters in T' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0], generator: 2, execute: 1, rows: badgesS1Basic },
      ],
    },
    {
      points: 18, req: 48, brute: false, writeMinutes: 28, shape: 'all', complexity: 'tricky',
      rule: { zh: 'N ≤ 1,500', en: 'N ≤ 1,500' },
      covers: [0], dependencies: [],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: badgesS3Basic },
        { id: 'edge', sources: [], generator: 4, execute: 1, rows: badgesS3Edge },
      ],
    },
    {
      points: 57, req: 57, brute: false, writeMinutes: 41, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: badgesS3Basic },
        { id: 'edge', sources: [], generator: 4, execute: 1, rows: badgesS3Edge },
      ],
    },
  ],
};

export const B = [lantern, picnic, rest, skyline, badges];
