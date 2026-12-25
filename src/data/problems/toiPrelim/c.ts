import type { CheckBatch } from '../../../core/contest/stressTypes.ts';
import type { PrelimProblem } from './index.ts';

// One Sound Engineer
const soundS1Touch: CheckBatch['rows'] = [
  { input: 'C=1 · (0,3,5) (3,6,7) (12,13,10) (11,15,2) (2,4,14) (7,11,11)', expected: '35', logic: '25', boundary: '26' },
  { input: 'C=1 · (0,3,7) (3,6,11) (12,17,3) (1,3,5)', expected: '14', boundary: '10' },
  { input: 'C=2 · (0,3,5) (5,8,15) (8,11,9) (1,4,12) (12,18,3) (5,8,16) (11,12,5)', expected: '26', logic: '21', boundary: '25' },
  { input: 'C=1 · (0,3,5) (4,5,14) (4,6,3) (2,7,3)', expected: '19', logic: '14' },
  { input: 'C=0 · (0,3,11) (4,9,10) (6,12,7) (12,17,9) (11,12,3) (12,15,6) (14,16,15) (3,5,10)', expected: '43', logic: '39', boundary: '34' },
  { input: 'C=0 · (0,3,6) (3,8,2) (6,12,12) (10,12,12) (6,8,6) (2,7,3) (12,15,9)', expected: '33', logic: '24', boundary: '29' },
  { input: 'C=0 · (0,3,2) (3,5,2) (10,14,1) (9,12,5)', expected: '9', logic: '7' },
  { input: 'C=2 · (0,3,12) (6,7,8) (9,14,15) (2,8,3) (9,12,2) (1,4,12) (6,8,3) (5,8,16)', expected: '35', logic: '27', boundary: '22' },
  { input: 'C=1 · (0,3,1) (3,4,7) (3,8,5)', expected: '7', boundary: '1' },
  { input: 'C=1 · (0,3,3) (4,7,16) (8,11,6) (6,9,15) (12,16,16)', expected: '41', logic: '34' },
  { input: 'C=1 · (1,3,5) (4,6,7) (1,6,10)', expected: '12', logic: '10' },
  { input: 'C=1 · (0,3,16) (5,6,6) (5,8,8) (9,11,11) (0,6,1)', expected: '35', logic: '33', boundary: '33' },
];
const soundS2Touch: CheckBatch['rows'] = [
  { input: 'C=2 · (0,3,16) (4,10,15) (2,3,4) (12,16,5) (8,11,13) (8,13,3) (2,4,4) (5,8,3)', expected: '29' },
  { input: 'C=3 · (0,3,3) (6,11,13) (10,12,4) (2,6,14) (11,14,10) (11,15,7) (13,17,8)', expected: '24' },
  { input: 'C=0 · (0,3,16) (3,5,8) (5,7,3) (12,18,4)', expected: '31', logic: '23' },
  { input: 'C=2 · (0,3,12) (5,6,3) (5,7,3) (13,18,6)', expected: '21', logic: '18' },
  { input: 'C=0 · (0,3,10) (2,4,4) (0,4,1) (0,2,8) (9,11,3) (4,8,10)', expected: '25', logic: '23' },
  { input: 'C=1 · (0,3,8) (5,9,15) (7,11,7) (1,5,13)', expected: '23' },
  { input: 'C=2 · (0,3,3) (6,8,1) (14,17,10) (14,19,2)', expected: '14' },
  { input: 'C=2 · (0,3,8) (4,6,12) (3,7,2) (12,18,10) (7,11,10) (10,16,14)', expected: '26' },
  { input: 'C=1 · (0,3,9) (4,9,11) (13,15,15)', expected: '35', logic: '26' },
  { input: 'C=2 · (0,3,1) (4,9,11) (0,3,10)', expected: '11' },
  { input: 'C=1 · (1,3,5) (4,6,7) (1,6,10)', expected: '12', logic: '10' },
  { input: 'C=2 · (0,3,13) (4,9,6) (14,19,9) (2,8,16)', expected: '25' },
];
const soundS2Profit: CheckBatch['rows'] = [
  { input: 'C=1 · (0,3,8) (5,6,16) (2,3,5) (14,20,3) (14,17,11)', expected: '35' },
  { input: 'C=3 · (0,3,14) (6,7,8) (1,6,12) (9,12,4) (4,9,13) (0,6,12) (4,7,8) (1,2,1)', expected: '22', logic: '18' },
  { input: 'C=2 · (0,3,7) (6,7,15) (4,9,13) (8,13,12) (14,16,5)', expected: '27' },
  { input: 'C=1 · (0,3,16) (3,5,4) (0,4,9) (3,9,7) (14,19,1)', expected: '17' },
  { input: 'C=3 · (0,3,15) (7,11,16) (2,3,5)', expected: '31' },
  { input: 'C=0 · (0,3,1) (3,5,9) (6,12,15) (6,8,12) (12,13,2) (11,15,8) (2,7,2)', expected: '30', logic: '29' },
  { input: 'C=2 · (0,3,6) (4,10,12) (8,11,5) (9,14,15)', expected: '21' },
  { input: 'C=3 · (0,3,1) (6,10,13) (11,14,11) (13,18,15) (7,10,7) (9,13,3)', expected: '29', logic: '16' },
  { input: 'C=2 · (0,3,2) (5,9,1) (3,7,11) (6,7,16) (11,12,3) (0,5,9) (2,6,6) (10,11,16)', expected: '34' },
  { input: 'C=2 · (0,3,7) (5,6,15) (3,7,14) (10,11,13) (0,5,16) (12,18,9) (12,18,14) (3,5,1)', expected: '36', logic: '30' },
  { input: 'C=1 · (0,1,3) (0,5,12) (3,4,5)', expected: '12' },
  { input: 'C=0 · (0,1,1000000000) (1,2,1000000000) (2,3,1000000000)', expected: '3000000000', logic: '2000000000', boundary: '2000000000' },
];
const soundS3Touch: CheckBatch['rows'] = [
  { input: 'C=1 · (0,3,1) (3,5,1) (9,11,1) (0,4,1)', expected: '2' },
  { input: 'C=2 · (0,3,1) (4,6,1) (14,16,1) (5,8,1)', expected: '3', logic: '2', boundary: '2' },
  { input: 'C=2 · (0,3,1) (6,12,1) (4,6,1)', expected: '2' },
  { input: 'C=2 · (0,3,1) (6,12,1) (10,15,1) (8,10,1)', expected: '2' },
  { input: 'C=3 · (0,3,1) (5,6,1) (5,8,1) (2,4,1) (7,9,1) (0,6,1) (11,12,1) (1,5,1)', expected: '2' },
  { input: 'C=0 · (0,3,1) (2,8,1) (7,8,1) (11,13,1) (0,2,1) (12,15,1)', expected: '3' },
  { input: 'C=1 · (0,3,1) (4,5,1) (8,11,1) (7,12,1) (10,14,1) (3,8,1) (10,14,1) (14,19,1)', expected: '4', logic: '3', boundary: '3' },
  { input: 'C=2 · (0,3,1) (6,10,1) (6,9,1) (14,17,1) (13,17,1) (3,5,1) (13,18,1) (10,14,1)', expected: '3' },
  { input: 'C=0 · (0,3,1) (3,4,1) (4,5,1)', expected: '3', logic: '2', boundary: '2' },
  { input: 'C=3 · (0,3,1) (5,8,1) (1,2,1)', expected: '2', logic: '1', boundary: '1' },
  { input: 'C=1 · (1,3,1) (4,6,1) (1,6,1)', expected: '2', logic: '1', boundary: '1' },
  { input: 'C=2 · (0,3,1) (5,6,1) (4,5,1) (3,6,1)', expected: '2', logic: '1', boundary: '1' },
];
const soundS4Touch: CheckBatch['rows'] = [
  { input: 'C=0 · (0,3,16) (2,4,1) (2,8,4) (14,16,11) (14,17,1)', expected: '27' },
  { input: 'C=1 · (0,3,6) (5,10,2) (6,8,13) (12,17,8) (11,17,5) (8,14,9) (9,12,6)', expected: '27', boundary: '25' },
  { input: 'C=0 · (0,3,6) (2,5,11) (5,9,13) (12,16,14) (6,9,6) (9,11,7) (2,3,10) (4,9,13)', expected: '45', logic: '37', boundary: '40' },
  { input: 'C=1 · (0,3,1) (3,6,5) (2,8,7) (7,13,5)', expected: '10', logic: '7', boundary: '6' },
  { input: 'C=2 · (0,3,2) (5,10,16) (5,11,15) (10,15,10)', expected: '18', logic: '16' },
  { input: 'C=2 · (0,3,16) (4,6,12) (4,7,5) (13,15,13) (9,11,2) (0,3,14)', expected: '31', logic: '29' },
  { input: 'C=3 · (0,3,15) (7,11,1) (14,20,14) (6,9,11)', expected: '40', logic: '29' },
  { input: 'C=0 · (0,3,11) (2,5,16) (0,3,11) (12,14,9) (10,12,6) (4,5,3) (3,6,4)', expected: '31', logic: '25', boundary: '29' },
  { input: 'C=0 · (0,3,9) (3,9,11) (5,7,15)', expected: '24' },
  { input: 'C=3 · (0,3,6) (7,13,12) (6,10,5) (13,14,12) (9,15,3) (14,16,16)', expected: '27', logic: '22', boundary: '23' },
  { input: 'C=1 · (1,3,5) (4,6,7) (1,6,10)', expected: '12', logic: '10' },
  { input: 'C=1 · (0,3,3) (4,5,8) (9,10,8) (14,15,8) (11,12,14) (4,10,13) (6,11,16)', expected: '41', logic: '30' },
];
const soundS4EqualPoints: CheckBatch['rows'] = [
  { input: 'C=1 · (0,3,1) (3,8,1) (14,17,1) (14,16,1) (7,12,1) (7,13,1) (12,16,1) (8,14,1)', expected: '3' },
  { input: 'C=2 · (0,3,1) (6,8,1) (8,11,1) (11,12,1) (14,17,1) (0,3,1)', expected: '4', logic: '3' },
  { input: 'C=0 · (0,3,1) (3,6,1) (9,14,1) (14,18,1) (11,16,1)', expected: '4', logic: '2' },
  { input: 'C=0 · (0,3,1) (4,10,1) (12,13,1) (0,3,1) (0,6,1) (2,4,1)', expected: '3' },
  { input: 'C=0 · (0,3,1) (4,8,1) (9,15,1)', expected: '3' },
  { input: 'C=0 · (0,3,1) (4,6,1) (6,7,1) (10,15,1)', expected: '4', logic: '3' },
  { input: 'C=1 · (0,3,1) (3,9,1) (3,4,1) (14,16,1) (10,15,1) (10,16,1) (4,5,1)', expected: '3', logic: '2' },
  { input: 'C=3 · (0,3,1) (7,8,1) (6,10,1) (6,12,1) (6,11,1) (12,17,1) (1,2,1)', expected: '3' },
  { input: 'C=3 · (0,3,1) (7,10,1) (8,10,1)', expected: '2' },
  { input: 'C=2 · (0,3,1) (4,10,1) (5,10,1)', expected: '2', logic: '1' },
  { input: 'C=1 · (0,3,1) (4,10,1) (8,10,1) (9,13,1)', expected: '2' },
  { input: 'C=2 · (0,3,1) (6,10,1) (1,7,1) (11,15,1) (12,17,1) (5,6,1)', expected: '3', logic: '2' },
];
const soundS4Profit: CheckBatch['rows'] = [
  { input: 'C=3 · (0,3,8) (7,11,11) (9,12,9)', expected: '19' },
  { input: 'C=3 · (0,3,6) (7,12,13) (13,19,6) (2,6,11) (2,6,2) (12,16,13) (11,16,3) (14,15,7)', expected: '24', boundary: '19' },
  { input: 'C=2 · (0,3,11) (6,11,7) (13,15,16) (8,12,11) (14,19,7)', expected: '34', logic: '27' },
  { input: 'C=1 · (0,3,9) (5,7,8) (2,3,11) (5,8,3) (4,10,12) (3,8,2) (11,17,4)', expected: '27', logic: '23', boundary: '21' },
  { input: 'C=3 · (0,3,12) (7,10,15) (14,20,12) (2,3,15) (14,17,12) (3,6,9)', expected: '42', boundary: '39' },
  { input: 'C=1 · (0,3,15) (5,8,4) (1,6,4)', expected: '19' },
  { input: 'C=0 · (0,3,16) (3,5,3) (7,8,13) (7,10,16)', expected: '35', logic: '32', boundary: '32' },
  { input: 'C=3 · (0,3,13) (7,8,5) (3,9,14) (13,15,12) (0,1,15) (3,5,9) (1,4,16) (12,13,3)', expected: '33', logic: '32', boundary: '23' },
  { input: 'C=2 · (0,3,11) (6,7,16) (8,10,15) (2,6,7) (12,17,12)', expected: '39' },
  { input: 'C=0 · (0,3,16) (2,4,1) (12,18,14)', expected: '30' },
  { input: 'C=1 · (0,1,3) (0,5,12) (3,4,5)', expected: '12', boundary: '8' },
  { input: 'C=3 · (0,3,10) (6,12,9) (7,8,3) (14,18,5)', expected: '19', logic: '18', boundary: '18' },
];

const sound: PrelimProblem = {
  id: 'sound', label: 'C', day: 0, name: { zh: '全校只有一位音控', en: 'One Sound Engineer' },
  topics: [{ id: 'dp', w: 0.65 }, { id: 'greedy', w: 0.2 }, { id: 'ds', w: 0.15 }], primary: 'dp', secondary: 'greedy',
  difficulty: 52, readMinutes: 5, testKind: 'pairs', testCosts: { script: 3, reference: 10 },
  limits: {
    zh: '1 ≤ N ≤ 200,000，0 ≤ C ≤ 10⁹。每場以 [s,e,v] 表示，0 ≤ s < e ≤ 10⁹，1 ≤ v ≤ 10⁹，輸入順序任意。',
    en: '1 ≤ N ≤ 200,000 and 0 ≤ C ≤ 10⁹. Acts [s,e,v] arrive in any order with 0 ≤ s < e ≤ 10⁹ and 1 ≤ v ≤ 10⁹.',
  },
  subtasks: [
    {
      points: 10, req: 21, brute: true, writeMinutes: 10, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 16', en: 'N ≤ 16' },
      covers: [], dependencies: [],
      checks: [
        { id: 'touch', sources: [1], generator: 3, execute: 2, rows: soundS1Touch },
      ],
    },
    {
      points: 25, req: 33, brute: false, writeMinutes: 17, shape: 'all', complexity: 'normal',
      rule: { zh: 'N ≤ 2,000', en: 'N ≤ 2,000' },
      covers: [0], dependencies: [],
      checks: [
        { id: 'touch', sources: [0], generator: 3, execute: 2, rows: soundS2Touch },
        { id: 'profit', sources: [0], generator: 4, execute: 2, rows: soundS2Profit },
      ],
    },
    {
      points: 20, req: 40, brute: false, writeMinutes: 20, shape: 'all', complexity: 'normal',
      rule: { zh: '所有 vᵢ = 1', en: 'All vᵢ = 1' },
      covers: [], dependencies: [],
      checks: [
        { id: 'touch', sources: [0, 1], generator: 3, execute: 2, rows: soundS3Touch },
      ],
    },
    {
      points: 45, req: 52, brute: false, writeMinutes: 47, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 1, insight: 6 }, { from: 2, insight: 2 }],
      checks: [
        { id: 'touch', sources: [0, 1], generator: 3, execute: 2, rows: soundS4Touch },
        { id: 'equal-points', sources: [1, 2], generator: 2, execute: 2, rows: soundS4EqualPoints },
        { id: 'profit', sources: [0, 1], generator: 4, execute: 2, rows: soundS4Profit },
      ],
    },
  ],
};

// Print Deadline
const pressesS1Basic: CheckBatch['rows'] = [
  { input: '{"t":[2],"K":4}', expected: '8' },
  { input: '{"t":[3],"K":4}', expected: '12' },
  { input: '{"t":[4],"K":4}', expected: '16' },
  { input: '{"t":[5],"K":4}', expected: '20' },
  { input: '{"t":[6],"K":4}', expected: '24' },
  { input: '{"t":[7],"K":4}', expected: '28' },
  { input: '{"t":[8],"K":4}', expected: '32' },
  { input: '{"t":[3,3],"K":5}', expected: '9', logic: '6' },
];
const pressesS1Edge: CheckBatch['rows'] = [
  { input: '{"t":[2],"K":4}', expected: '8' },
  { input: '{"t":[3],"K":4}', expected: '12' },
  { input: '{"t":[4],"K":4}', expected: '16' },
  { input: '{"t":[5],"K":4}', expected: '20' },
  { input: '{"t":[6],"K":4}', expected: '24' },
  { input: '{"t":[7],"K":4}', expected: '28' },
  { input: '{"t":[8],"K":4}', expected: '32' },
  { input: '{"t":[3,5],"K":8}', expected: '15', boundary: '18' },
];
const pressesS2Basic: CheckBatch['rows'] = [
  { input: '{"t":[2],"K":4}', expected: '8' },
  { input: '{"t":[3],"K":4}', expected: '12' },
  { input: '{"t":[4],"K":4}', expected: '16' },
  { input: '{"t":[5],"K":4}', expected: '20' },
  { input: '{"t":[6],"K":4}', expected: '24' },
  { input: '{"t":[7],"K":4}', expected: '28' },
  { input: '{"t":[8],"K":4}', expected: '32' },
  { input: '{"t":[3,3],"K":5}', expected: '9', logic: '6', boundary: '6' },
];

const presses: PrelimProblem = {
  id: 'presses', label: 'C', day: 0, name: { zh: '趕印校刊', en: 'Print Deadline' },
  topics: [{ id: 'math', w: 0.7 }, { id: 'greedy', w: 0.3 }], primary: 'math', secondary: 'greedy',
  difficulty: 47, readMinutes: 4, testKind: 'pairs', testCosts: { script: 2, reference: 9 },
  limits: {
    zh: '1 ≤ N ≤ 200,000 · 1 ≤ K, tᵢ ≤ 10⁸',
    en: '1 ≤ N ≤ 200,000 · 1 ≤ K, tᵢ ≤ 10⁸',
  },
  subtasks: [
    {
      points: 14, req: 23, brute: true, writeMinutes: 10, shape: 'all', complexity: 'simple',
      rule: { zh: 'N, K ≤ 12', en: 'N, K ≤ 12' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 3, execute: 1, rows: pressesS1Basic },
        { id: 'edge', sources: [], generator: 6, execute: 1, rows: pressesS1Edge },
      ],
    },
    {
      points: 18, req: 30, brute: false, writeMinutes: 14, shape: 'all', complexity: 'normal',
      rule: { zh: '印刷機速度相同', en: 'Identical presses' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 3, execute: 1, rows: pressesS2Basic },
      ],
    },
    {
      points: 22, req: 39, brute: false, writeMinutes: 22, shape: 'all', complexity: 'normal',
      rule: { zh: 'N, K ≤ 2,000', en: 'N, K ≤ 2,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 1, rows: pressesS1Basic },
        { id: 'edge', sources: [0], generator: 6, execute: 1, rows: pressesS1Edge },
      ],
    },
    {
      points: 46, req: 47, brute: false, writeMinutes: 32, shape: 'all', complexity: 'tricky',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 1, rows: pressesS1Basic },
        { id: 'edge', sources: [0], generator: 6, execute: 1, rows: pressesS1Edge },
      ],
    },
  ],
};

// Tide Log
const tideS1Basic: CheckBatch['rows'] = [
  { input: '{"a":[4,1,2],"K":3}', expected: '1' },
  { input: '{"a":[5,1,3],"K":4}', expected: '1' },
  { input: '{"a":[6,1,4],"K":5}', expected: '1' },
  { input: '{"a":[7,1,5],"K":6}', expected: '1' },
  { input: '{"a":[8,1,6],"K":7}', expected: '1' },
  { input: '{"a":[9,1,7],"K":8}', expected: '1' },
  { input: '{"a":[10,1,8],"K":9}', expected: '1' },
  { input: '{"a":[2,3,4],"K":5}', expected: '1', logic: '0' },
];
const tideS1Edge: CheckBatch['rows'] = [
  { input: '{"a":[4,1,2],"K":3}', expected: '1' },
  { input: '{"a":[5,1,3],"K":4}', expected: '1' },
  { input: '{"a":[6,1,4],"K":5}', expected: '1' },
  { input: '{"a":[7,1,5],"K":6}', expected: '1' },
  { input: '{"a":[8,1,6],"K":7}', expected: '1' },
  { input: '{"a":[9,1,7],"K":8}', expected: '1' },
  { input: '{"a":[10,1,8],"K":9}', expected: '1' },
  { input: '{"a":[1,-1,1,-1,1,-1],"K":0}', expected: '9', boundary: '5' },
];
const tideS2Basic: CheckBatch['rows'] = [
  { input: '{"a":[4,1,2],"K":3}', expected: '1' },
  { input: '{"a":[5,1,3],"K":4}', expected: '1' },
  { input: '{"a":[6,1,4],"K":5}', expected: '1' },
  { input: '{"a":[7,1,5],"K":6}', expected: '1' },
  { input: '{"a":[8,1,6],"K":7}', expected: '1' },
  { input: '{"a":[9,1,7],"K":8}', expected: '1' },
  { input: '{"a":[10,1,8],"K":9}', expected: '1' },
  { input: '{"a":[2,3,4],"K":5}', expected: '1', logic: '0', boundary: '0' },
];

const tide: PrelimProblem = {
  id: 'tide', label: 'C', day: 0, name: { zh: '潮間帶觀測', en: 'Tide Log' },
  topics: [{ id: 'ds', w: 0.7 }, { id: 'math', w: 0.3 }], primary: 'ds', secondary: 'math',
  difficulty: 54, readMinutes: 5, testKind: 'sequence', testCosts: { script: 2, reference: 9 },
  limits: {
    zh: '1 ≤ N ≤ 200,000 · |aᵢ|, |K| ≤ 10⁹',
    en: '1 ≤ N ≤ 200,000 · |aᵢ|, |K| ≤ 10⁹',
  },
  subtasks: [
    {
      points: 12, req: 28, brute: true, writeMinutes: 13, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 14', en: 'N ≤ 14' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 3, execute: 1, rows: tideS1Basic },
        { id: 'edge', sources: [], generator: 6, execute: 1, rows: tideS1Edge },
      ],
    },
    {
      points: 19, req: 39, brute: false, writeMinutes: 23, shape: 'all', complexity: 'normal',
      rule: { zh: '變化量皆為正數', en: 'All changes are positive' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 3, execute: 1, rows: tideS2Basic },
      ],
    },
    {
      points: 18, req: 45, brute: false, writeMinutes: 28, shape: 'all', complexity: 'tricky',
      rule: { zh: 'N ≤ 2,000', en: 'N ≤ 2,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 1, rows: tideS1Basic },
        { id: 'edge', sources: [0], generator: 6, execute: 1, rows: tideS1Edge },
      ],
    },
    {
      points: 51, req: 54, brute: false, writeMinutes: 39, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 1, rows: tideS1Basic },
        { id: 'edge', sources: [0], generator: 6, execute: 1, rows: tideS1Edge },
      ],
    },
  ],
};

// One Pass
const gatesS1Basic: CheckBatch['rows'] = [
  { input: '{"board":[".."]}', expected: '1' },
  { input: '{"board":["..."]}', expected: '1' },
  { input: '{"board":["...."]}', expected: '1' },
  { input: '{"board":["....."]}', expected: '1' },
  { input: '{"board":["......"]}', expected: '1' },
  { input: '{"board":["......."]}', expected: '1' },
  { input: '{"board":["........"]}', expected: '1' },
  { input: '{"board":["..",".."]}', expected: '2', logic: '4', boundary: '4' },
];
const gatesS3Basic: CheckBatch['rows'] = [
  { input: '{"board":[".."]}', expected: '1' },
  { input: '{"board":["..."]}', expected: '1' },
  { input: '{"board":["...."]}', expected: '1' },
  { input: '{"board":["....."]}', expected: '1' },
  { input: '{"board":["......"]}', expected: '1' },
  { input: '{"board":["......."]}', expected: '1' },
  { input: '{"board":["........"]}', expected: '1' },
  { input: '{"board":["..",".."]}', expected: '2', logic: '4' },
];
const gatesS3Edge: CheckBatch['rows'] = [
  { input: '{"board":[".."]}', expected: '1' },
  { input: '{"board":["..."]}', expected: '1' },
  { input: '{"board":["...."]}', expected: '1' },
  { input: '{"board":["....."]}', expected: '1' },
  { input: '{"board":["......"]}', expected: '1' },
  { input: '{"board":["......."]}', expected: '1' },
  { input: '{"board":["........"]}', expected: '1' },
  { input: '{"board":[".##.","...."]}', expected: '2', boundary: '4' },
];

const gates: PrelimProblem = {
  id: 'gates', label: 'C', day: 0, name: { zh: '一張通行證', en: 'One Pass' },
  topics: [{ id: 'dp', w: 0.7 }, { id: 'graph', w: 0.3 }], primary: 'dp', secondary: 'graph',
  difficulty: 60, readMinutes: 6, testKind: 'tree', testCosts: { script: 2, reference: 9 },
  limits: {
    zh: '1 ≤ N, M ≤ 2,000',
    en: '1 ≤ N, M ≤ 2,000',
  },
  subtasks: [
    {
      points: 10, req: 33, brute: true, writeMinutes: 15, shape: 'all', complexity: 'simple',
      rule: { zh: 'N, M ≤ 8，沒有封鎖格', en: 'N, M ≤ 8, No blocked cells' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 3, execute: 1, rows: gatesS1Basic },
      ],
    },
    {
      points: 13, req: 42, brute: false, writeMinutes: 22, shape: 'all', complexity: 'normal',
      rule: { zh: '沒有封鎖格', en: 'No blocked cells' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0], generator: 3, execute: 1, rows: gatesS1Basic },
      ],
    },
    {
      points: 20, req: 51, brute: false, writeMinutes: 33, shape: 'all', complexity: 'intricate',
      rule: { zh: 'N, M ≤ 60', en: 'N, M ≤ 60' },
      covers: [0], dependencies: [],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 1, rows: gatesS3Basic },
        { id: 'edge', sources: [], generator: 6, execute: 1, rows: gatesS3Edge },
      ],
    },
    {
      points: 57, req: 60, brute: false, writeMinutes: 50, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 1, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 1, rows: gatesS3Basic },
        { id: 'edge', sources: [], generator: 6, execute: 1, rows: gatesS3Edge },
      ],
    },
  ],
};

// Reflective Track
const paintS1Basic: CheckBatch['rows'] = [
  { input: '{"ranges":[[0,2]]}', expected: '2' },
  { input: '{"ranges":[[0,3]]}', expected: '3' },
  { input: '{"ranges":[[0,4]]}', expected: '4' },
  { input: '{"ranges":[[0,5]]}', expected: '5' },
  { input: '{"ranges":[[0,6]]}', expected: '6' },
  { input: '{"ranges":[[0,7]]}', expected: '7' },
  { input: '{"ranges":[[0,8]]}', expected: '8' },
  { input: '{"ranges":[[0,4],[0,4]]}', expected: '0', logic: '4' },
];
const paintS1Edge: CheckBatch['rows'] = [
  { input: '{"ranges":[[0,2]]}', expected: '2' },
  { input: '{"ranges":[[0,3]]}', expected: '3' },
  { input: '{"ranges":[[0,4]]}', expected: '4' },
  { input: '{"ranges":[[0,5]]}', expected: '5' },
  { input: '{"ranges":[[0,6]]}', expected: '6' },
  { input: '{"ranges":[[0,7]]}', expected: '7' },
  { input: '{"ranges":[[0,8]]}', expected: '8' },
  { input: '{"ranges":[[4,10],[6,13]]}', expected: '5', boundary: '9' },
];
const paintS2Basic: CheckBatch['rows'] = [
  { input: '{"ranges":[[0,2]]}', expected: '2' },
  { input: '{"ranges":[[0,3]]}', expected: '3' },
  { input: '{"ranges":[[0,4]]}', expected: '4' },
  { input: '{"ranges":[[0,5]]}', expected: '5' },
  { input: '{"ranges":[[0,6]]}', expected: '6' },
  { input: '{"ranges":[[0,7]]}', expected: '7' },
  { input: '{"ranges":[[0,8]]}', expected: '8' },
  { input: '{"ranges":[[0,4],[0,4]]}', expected: '0', logic: '4', boundary: '4' },
];

const paint: PrelimProblem = {
  id: 'paint', label: 'C', day: 0, name: { zh: '反光跑道', en: 'Reflective Track' },
  topics: [{ id: 'geometry', w: 0.7 }, { id: 'ds', w: 0.3 }], primary: 'geometry', secondary: 'ds',
  difficulty: 64, readMinutes: 6, testKind: 'pairs', testCosts: { script: 2, reference: 9 },
  limits: {
    zh: '1 ≤ N ≤ 300,000 · 0 ≤ L < R ≤ 10⁹',
    en: '1 ≤ N ≤ 300,000 · 0 ≤ L < R ≤ 10⁹',
  },
  subtasks: [
    {
      points: 9, req: 34, brute: true, writeMinutes: 16, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 12', en: 'N ≤ 12' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 3, execute: 1, rows: paintS1Basic },
        { id: 'edge', sources: [], generator: 6, execute: 1, rows: paintS1Edge },
      ],
    },
    {
      points: 12, req: 47, brute: false, writeMinutes: 27, shape: 'all', complexity: 'normal',
      rule: { zh: '所有區間都從 0 開始', en: 'All intervals start at zero' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 3, execute: 1, rows: paintS2Basic },
      ],
    },
    {
      points: 19, req: 54, brute: false, writeMinutes: 36, shape: 'all', complexity: 'intricate',
      rule: { zh: 'N ≤ 2,000', en: 'N ≤ 2,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 1, rows: paintS1Basic },
        { id: 'edge', sources: [0], generator: 6, execute: 1, rows: paintS1Edge },
      ],
    },
    {
      points: 60, req: 64, brute: false, writeMinutes: 54, shape: 'all', complexity: 'intricate',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 3, execute: 1, rows: paintS1Basic },
        { id: 'edge', sources: [0], generator: 6, execute: 1, rows: paintS1Edge },
      ],
    },
  ],
};

export const C = [sound, presses, tide, gates, paint];
