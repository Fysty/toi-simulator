import type { CheckBatch } from '../../../core/contest/stressTypes.ts';
import type { PrelimProblem } from './index.ts';

// Stamp Rally
const stampsS1SmallIds: CheckBatch['rows'] = [
  { input: '(1,1) (1,2) (1,2)', expected: '1 2', logic: '1 3', boundary: '1 3' },
  { input: '(1,2) (1,2) (1,2)', expected: '1 1', logic: '1 3', boundary: '1 3' },
  { input: '(1,3) (1,2) (1,2)', expected: '1 2', logic: '1 3', boundary: '1 3' },
  { input: '(1,4) (1,2) (1,2)', expected: '1 2', logic: '1 3', boundary: '1 3' },
  { input: '(1,5) (1,2) (1,2)', expected: '1 2', logic: '1 3', boundary: '1 3' },
  { input: '(1,6) (1,2) (1,2)', expected: '1 2', logic: '1 3', boundary: '1 3' },
  { input: '(1,7) (1,2) (1,2)', expected: '1 2', logic: '1 3', boundary: '1 3' },
  { input: '(1,8) (1,2) (1,2)', expected: '1 2', logic: '1 3', boundary: '1 3' },
  { input: '(1,9) (1,2) (1,2)', expected: '1 2', logic: '1 3', boundary: '1 3' },
  { input: '(1,10) (1,2) (1,2)', expected: '1 2', logic: '1 3', boundary: '1 3' },
  { input: '(1,11) (1,2) (1,2)', expected: '1 2', logic: '1 3', boundary: '1 3' },
  { input: '(1,12) (1,2) (1,2)', expected: '1 2', logic: '1 3', boundary: '1 3' },
];
const stampsS2Sparse: CheckBatch['rows'] = [
  { input: '(3,2) (2,1) (2,2) (3,2) (3,3) (354860306,3) (3,1) (354860306,1)', expected: '3 3', logic: '3 4' },
  { input: '(2,2) (907051136,2) (907051136,1) (907051136,3) (907051136,3)', expected: '907051136 3', logic: '907051136 4' },
  { input: '(3,3) (3,2) (539692958,2) (2,3)', expected: '3 2' },
  { input: '(2,3) (613156804,3) (2,2) (2,1) (613156804,2) (2,1) (4,3) (2,1) (4,2) (3,1)', expected: '2 3', logic: '2 5' },
  { input: '(3,3) (3,3) (4,2)', expected: '3 1', logic: '3 2' },
  { input: '(26428935,1) (4,2) (26428935,2) (4,3) (3,3) (3,1) (26428935,1) (4,2)', expected: '3 2', logic: '4 3', boundary: '26428935 2' },
  { input: '(4,2) (562004659,2) (3,2) (2,3)', expected: '2 1', boundary: '4 1' },
  { input: '(3,2) (3,2) (248437435,2) (248437435,1) (248437435,2) (248437435,3) (2,2) (248437435,1)', expected: '248437435 3', logic: '248437435 5' },
  { input: '(3,2) (2,2) (3,1) (926604710,2) (2,1) (926604710,2) (2,3) (926604710,1) (2,3)', expected: '2 3', logic: '2 4' },
  { input: '(3,2) (3,1) (4,2) (2,1) (3,2) (3,1) (796458923,2)', expected: '3 2', logic: '3 4' },
  { input: '(1000000000,8) (1,7)', expected: '1 1', boundary: '1000000000 1' },
  { input: '(4,2) (4,3) (4,3) (4,1) (29189287,2)', expected: '4 3', logic: '4 4' },
];
const stampsS3SmallIds: CheckBatch['rows'] = [
  { input: '(4,1) (4,2) (3,1) (3,2) (94,1)', expected: '3 2', boundary: '4 2' },
  { input: '(2,3) (3,2) (2,3) (4,1) (486,3) (3,3) (4,1) (4,1) (2,3)', expected: '3 2', logic: '2 3' },
  { input: '(2,2) (2,1) (3,1)', expected: '2 2' },
  { input: '(2,1) (57,1) (4,1) (3,2)', expected: '2 1' },
  { input: '(3,1) (4,2) (479,2) (3,1) (479,1) (2,1)', expected: '479 2', logic: '3 2' },
  { input: '(3,3) (195,2) (2,1) (3,1) (4,3) (195,1) (3,3) (195,2) (2,2) (195,1)', expected: '2 2', logic: '195 4', boundary: '3 2' },
  { input: '(3,1) (3,1) (4,3) (4,1) (3,3) (2,1) (3,2) (2,3) (4,1)', expected: '3 3', logic: '3 4' },
  { input: '(3,1) (2,2) (299,1)', expected: '2 1', boundary: '3 1' },
  { input: '(2,3) (2,3) (4,3) (4,2) (173,2) (3,2) (173,2) (3,2) (173,2) (2,1)', expected: '2 2', logic: '2 3' },
  { input: '(334,1) (4,2) (4,2) (334,1) (334,2) (3,2) (4,3) (4,3) (2,2) (3,3)', expected: '3 2', logic: '4 4', boundary: '334 2' },
  { input: '(9,4) (2,4) (9,4)', expected: '2 1', logic: '9 2', boundary: '9 1' },
  { input: '(3,2) (3,1) (2,3) (4,2) (3,1) (2,1) (3,1) (3,2) (270,2) (4,2)', expected: '2 2', logic: '3 5', boundary: '3 2' },
];
const stampsS4SmallIds: CheckBatch['rows'] = [
  { input: '(136,1) (3,2) (136,1) (3,2) (4,2)', expected: '3 1', logic: '3 2', boundary: '136 1' },
  { input: '(4,3) (3,3) (3,3) (2,1) (69,3)', expected: '2 1', logic: '3 2', boundary: '4 1' },
  { input: '(4,3) (3,2) (380,3)', expected: '3 1', boundary: '4 1' },
  { input: '(4,3) (3,2) (4,3) (473,1)', expected: '3 1', logic: '4 2', boundary: '4 1' },
  { input: '(2,3) (481,3) (481,1)', expected: '481 2' },
  { input: '(3,3) (4,1) (126,1) (126,3) (4,3) (2,1) (126,2) (2,2)', expected: '126 3' },
  { input: '(3,3) (153,3) (4,2) (4,1) (153,3) (2,2) (153,3) (2,2)', expected: '4 2', logic: '153 3' },
  { input: '(2,1) (2,3) (224,1) (224,3) (4,2) (224,2)', expected: '224 3' },
  { input: '(4,2) (2,1) (4,2) (4,3) (197,1) (3,1) (3,1)', expected: '4 2', logic: '4 3' },
  { input: '(2,1) (2,2) (3,2)', expected: '2 2' },
  { input: '(9,4) (2,4) (9,4)', expected: '2 1', logic: '9 2', boundary: '9 1' },
  { input: '(201,3) (2,3) (3,1) (2,3) (3,1)', expected: '2 1', logic: '2 2', boundary: '201 1' },
];
const stampsS4Sparse: CheckBatch['rows'] = [
  { input: '(2,2) (4,2) (2,2) (3,2) (3,2) (3,2) (4,1)', expected: '4 2', logic: '3 3' },
  { input: '(575015564,3) (3,1) (575015564,1) (4,2) (4,2) (3,2) (4,3) (2,3) (2,2) (575015564,2)', expected: '575015564 3', logic: '4 3' },
  { input: '(779413136,3) (4,3) (3,3) (2,2) (779413136,2)', expected: '779413136 2' },
  { input: '(3,3) (2,2) (2,2) (3,3)', expected: '2 1', logic: '2 2', boundary: '3 1' },
  { input: '(4,3) (3,2) (4,1) (3,2)', expected: '4 2', logic: '3 2' },
  { input: '(3,2) (4,3) (3,3) (4,2) (991447831,2) (2,2) (991447831,2)', expected: '3 2' },
  { input: '(4,2) (3,3) (66550334,2) (2,1) (3,3)', expected: '2 1', logic: '3 2', boundary: '4 1' },
  { input: '(483171273,3) (4,2) (3,1) (2,3) (3,3)', expected: '3 2' },
  { input: '(3,1) (3,3) (4,2) (3,3) (3,1) (2,3) (2,2) (691807324,3)', expected: '2 2', logic: '3 4', boundary: '3 2' },
  { input: '(2,2) (4,3) (4,1) (2,1) (3,1) (3,2) (778144550,3)', expected: '2 2' },
  { input: '(1000000000,8) (1,7)', expected: '1 1', boundary: '1000000000 1' },
  { input: '(3,3) (2,2) (3,2) (3,2) (4,3) (4,1) (4,3)', expected: '3 2', logic: '3 3' },
];

const stamps: PrelimProblem = {
  id: 'stamps', label: 'A', day: 0, name: { zh: '集章王', en: 'Stamp Rally' },
  topics: [{ id: 'ds', w: 1 }], primary: 'ds', secondary: 'ds',
  difficulty: 23, readMinutes: 3, testKind: 'pairs', testCosts: { script: 2, reference: 5 },
  limits: {
    zh: '1 ≤ N ≤ 200,000。隊號和攤位號都是 1 到 10⁹ 的整數，紀錄順序任意。',
    en: '1 ≤ N ≤ 200,000. Both IDs are integers from 1 to 10⁹. Visits may arrive in any order.',
  },
  subtasks: [
    {
      points: 12, req: 9, brute: false, writeMinutes: 3, shape: 'all', complexity: 'simple',
      rule: { zh: '只有 1 號隊，攤位號 ≤ 20', en: 'Only team 1 and booth IDs ≤ 20' },
      covers: [], dependencies: [],
      checks: [
        { id: 'small-ids', sources: [1, 2], generator: 2, execute: 1, rows: stampsS1SmallIds },
      ],
    },
    {
      points: 23, req: 14, brute: true, writeMinutes: 5, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 500', en: 'N ≤ 500' },
      covers: [], dependencies: [],
      checks: [
        { id: 'sparse', sources: [], generator: 3, execute: 1, rows: stampsS2Sparse },
      ],
    },
    {
      points: 25, req: 18, brute: false, writeMinutes: 6, shape: 'all', complexity: 'simple',
      rule: { zh: '隊號、攤位號都 ≤ 500', en: 'Both IDs ≤ 500' },
      covers: [0], dependencies: [{ from: 0, insight: 3 }],
      checks: [
        { id: 'small-ids', sources: [1], generator: 2, execute: 1, rows: stampsS3SmallIds },
      ],
    },
    {
      points: 40, req: 23, brute: false, writeMinutes: 8, shape: 'all', complexity: 'simple',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 3 }],
      checks: [
        { id: 'small-ids', sources: [1, 2], generator: 2, execute: 1, rows: stampsS4SmallIds },
        { id: 'sparse', sources: [1], generator: 3, execute: 1, rows: stampsS4Sparse },
      ],
    },
  ],
};

// One Last Lap
const loopS1Basic: CheckBatch['rows'] = [
  { input: '{"lights":"110"}', expected: '2' },
  { input: '{"lights":"1110"}', expected: '3' },
  { input: '{"lights":"11110"}', expected: '4' },
  { input: '{"lights":"111110"}', expected: '5' },
  { input: '{"lights":"1111110"}', expected: '6' },
  { input: '{"lights":"11111110"}', expected: '7' },
  { input: '{"lights":"111111110"}', expected: '8' },
  { input: '{"lights":"11010"}', expected: '2', logic: '3' },
];
const loopS1Edge: CheckBatch['rows'] = [
  { input: '{"lights":"110"}', expected: '2' },
  { input: '{"lights":"1110"}', expected: '3' },
  { input: '{"lights":"11110"}', expected: '4' },
  { input: '{"lights":"111110"}', expected: '5' },
  { input: '{"lights":"1111110"}', expected: '6' },
  { input: '{"lights":"11111110"}', expected: '7' },
  { input: '{"lights":"111111110"}', expected: '8' },
  { input: '{"lights":"1110011"}', expected: '5', boundary: '3' },
];
const loopS2Basic: CheckBatch['rows'] = [
  { input: '{"lights":"110"}', expected: '2' },
  { input: '{"lights":"1110"}', expected: '3' },
  { input: '{"lights":"11110"}', expected: '4' },
  { input: '{"lights":"111110"}', expected: '5' },
  { input: '{"lights":"1111110"}', expected: '6' },
  { input: '{"lights":"11111110"}', expected: '7' },
  { input: '{"lights":"111111110"}', expected: '8' },
  { input: '{"lights":"11010"}', expected: '2', logic: '3', boundary: '3' },
];

const loop: PrelimProblem = {
  id: 'loop', label: 'A', day: 0, name: { zh: '最後一圈', en: 'One Last Lap' },
  topics: [{ id: 'adhoc', w: 1 }], primary: 'adhoc', secondary: 'adhoc',
  difficulty: 21, readMinutes: 2, testKind: 'sequence', testCosts: { script: 2, reference: 4 },
  limits: {
    zh: '1 ≤ N ≤ 200,000',
    en: '1 ≤ N ≤ 200,000',
  },
  subtasks: [
    {
      points: 16, req: 9, brute: true, writeMinutes: 3, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 10', en: 'N ≤ 10' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 2, execute: 1, rows: loopS1Basic },
        { id: 'edge', sources: [], generator: 3, execute: 1, rows: loopS1Edge },
      ],
    },
    {
      points: 25, req: 14, brute: false, writeMinutes: 4, shape: 'all', complexity: 'simple',
      rule: { zh: '最後一盞不亮', en: 'The last lamp is dark' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 2, execute: 1, rows: loopS2Basic },
      ],
    },
    {
      points: 23, req: 16, brute: false, writeMinutes: 5, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 2,000', en: 'N ≤ 2,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: loopS1Basic },
        { id: 'edge', sources: [0], generator: 3, execute: 1, rows: loopS1Edge },
      ],
    },
    {
      points: 36, req: 21, brute: false, writeMinutes: 7, shape: 'all', complexity: 'simple',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 1, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: loopS1Basic },
        { id: 'edge', sources: [0], generator: 3, execute: 1, rows: loopS1Edge },
      ],
    },
  ],
};

// Rehearsal Rooms
const clocksS1Basic: CheckBatch['rows'] = [
  { input: '{"slots":[[0,2],[3,5]]}', expected: '1' },
  { input: '{"slots":[[0,2],[4,6]]}', expected: '1' },
  { input: '{"slots":[[0,2],[5,7]]}', expected: '1' },
  { input: '{"slots":[[0,2],[6,8]]}', expected: '1' },
  { input: '{"slots":[[0,2],[7,9]]}', expected: '1' },
  { input: '{"slots":[[0,2],[8,10]]}', expected: '1' },
  { input: '{"slots":[[0,2],[9,11]]}', expected: '1' },
  { input: '{"slots":[[1,3],[3,5]]}', expected: '1', logic: '2' },
];
const clocksS1Edge: CheckBatch['rows'] = [
  { input: '{"slots":[[0,2],[3,5]]}', expected: '1' },
  { input: '{"slots":[[0,2],[4,6]]}', expected: '1' },
  { input: '{"slots":[[0,2],[5,7]]}', expected: '1' },
  { input: '{"slots":[[0,2],[6,8]]}', expected: '1' },
  { input: '{"slots":[[0,2],[7,9]]}', expected: '1' },
  { input: '{"slots":[[0,2],[8,10]]}', expected: '1' },
  { input: '{"slots":[[0,2],[9,11]]}', expected: '1' },
  { input: '{"slots":[[3,12],[3,5],[7,8],[9,10]]}', expected: '2', boundary: '4' },
];
const clocksS2Basic: CheckBatch['rows'] = [
  { input: '{"slots":[[0,2],[3,5]]}', expected: '1' },
  { input: '{"slots":[[0,2],[4,6]]}', expected: '1' },
  { input: '{"slots":[[0,2],[5,7]]}', expected: '1' },
  { input: '{"slots":[[0,2],[6,8]]}', expected: '1' },
  { input: '{"slots":[[0,2],[7,9]]}', expected: '1' },
  { input: '{"slots":[[0,2],[8,10]]}', expected: '1' },
  { input: '{"slots":[[0,2],[9,11]]}', expected: '1' },
  { input: '{"slots":[[1,3],[3,5]]}', expected: '1', logic: '2', boundary: '2' },
];

const clocks: PrelimProblem = {
  id: 'clocks', label: 'A', day: 0, name: { zh: '借用練團室', en: 'Rehearsal Rooms' },
  topics: [{ id: 'greedy', w: 1 }], primary: 'greedy', secondary: 'greedy',
  difficulty: 27, readMinutes: 3, testKind: 'pairs', testCosts: { script: 2, reference: 4 },
  limits: {
    zh: '1 ≤ N ≤ 200,000 · 0 ≤ start < end ≤ 10⁹',
    en: '1 ≤ N ≤ 200,000 · 0 ≤ start < end ≤ 10⁹',
  },
  subtasks: [
    {
      points: 12, req: 13, brute: true, writeMinutes: 4, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 12', en: 'N ≤ 12' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 2, execute: 1, rows: clocksS1Basic },
        { id: 'edge', sources: [], generator: 3, execute: 1, rows: clocksS1Edge },
      ],
    },
    {
      points: 22, req: 16, brute: false, writeMinutes: 6, shape: 'all', complexity: 'simple',
      rule: { zh: '每團都借 2 分鐘', en: 'All bookings last 2 minutes' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 2, execute: 1, rows: clocksS2Basic },
      ],
    },
    {
      points: 26, req: 21, brute: false, writeMinutes: 8, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 1,000', en: 'N ≤ 1,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: clocksS1Basic },
        { id: 'edge', sources: [0], generator: 3, execute: 1, rows: clocksS1Edge },
      ],
    },
    {
      points: 40, req: 27, brute: false, writeMinutes: 11, shape: 'all', complexity: 'simple',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: clocksS1Basic },
        { id: 'edge', sources: [0], generator: 3, execute: 1, rows: clocksS1Edge },
      ],
    },
  ],
};

// Flag Countdown
const flagsS1Basic: CheckBatch['rows'] = [
  { input: '{"a":[2,4]}', expected: '1' },
  { input: '{"a":[3,6]}', expected: '1' },
  { input: '{"a":[4,8]}', expected: '1' },
  { input: '{"a":[5,10]}', expected: '1' },
  { input: '{"a":[6,12]}', expected: '1' },
  { input: '{"a":[7,14]}', expected: '1' },
  { input: '{"a":[8,16]}', expected: '1' },
  { input: '{"a":[3,3,3]}', expected: '3', logic: '4' },
];
const flagsS1Edge: CheckBatch['rows'] = [
  { input: '{"a":[2,4]}', expected: '1' },
  { input: '{"a":[3,6]}', expected: '1' },
  { input: '{"a":[4,8]}', expected: '1' },
  { input: '{"a":[5,10]}', expected: '1' },
  { input: '{"a":[6,12]}', expected: '1' },
  { input: '{"a":[7,14]}', expected: '1' },
  { input: '{"a":[8,16]}', expected: '1' },
  { input: '{"a":[12,4,7,14]}', expected: '2', boundary: '1' },
];
const flagsS2Basic: CheckBatch['rows'] = [
  { input: '{"a":[2,4]}', expected: '1' },
  { input: '{"a":[3,6]}', expected: '1' },
  { input: '{"a":[4,8]}', expected: '1' },
  { input: '{"a":[5,10]}', expected: '1' },
  { input: '{"a":[6,12]}', expected: '1' },
  { input: '{"a":[7,14]}', expected: '1' },
  { input: '{"a":[8,16]}', expected: '1' },
  { input: '{"a":[3,3,3]}', expected: '3', logic: '4', boundary: '4' },
];

const flags: PrelimProblem = {
  id: 'flags', label: 'A', day: 0, name: { zh: '升旗倒數', en: 'Flag Countdown' },
  topics: [{ id: 'math', w: 1 }], primary: 'math', secondary: 'math',
  difficulty: 30, readMinutes: 3, testKind: 'pairs', testCosts: { script: 2, reference: 4 },
  limits: {
    zh: '2 ≤ N ≤ 300,000 · 1 ≤ aᵢ ≤ 10⁹',
    en: '2 ≤ N ≤ 300,000 · 1 ≤ aᵢ ≤ 10⁹',
  },
  subtasks: [
    {
      points: 15, req: 12, brute: true, writeMinutes: 4, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 10', en: 'N ≤ 10' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 2, execute: 1, rows: flagsS1Basic },
        { id: 'edge', sources: [], generator: 3, execute: 1, rows: flagsS1Edge },
      ],
    },
    {
      points: 20, req: 18, brute: false, writeMinutes: 6, shape: 'all', complexity: 'simple',
      rule: { zh: '數字不遞減', en: 'Nondecreasing values' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 2, execute: 1, rows: flagsS2Basic },
      ],
    },
    {
      points: 20, req: 22, brute: false, writeMinutes: 9, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 2,000', en: 'N ≤ 2,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: flagsS1Basic },
        { id: 'edge', sources: [0], generator: 3, execute: 1, rows: flagsS1Edge },
      ],
    },
    {
      points: 45, req: 30, brute: false, writeMinutes: 13, shape: 'all', complexity: 'normal',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 1, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: flagsS1Basic },
        { id: 'edge', sources: [0], generator: 3, execute: 1, rows: flagsS1Edge },
      ],
    },
  ],
};

// Moving Day
const shelvesS1Basic: CheckBatch['rows'] = [
  { input: '{"a":[2,0,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[0,0,3]}', expected: '3', logic: '0' },
];
const shelvesS1Edge: CheckBatch['rows'] = [
  { input: '{"a":[2,0,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[6,3,0]}', expected: '6', boundary: '3' },
];
const shelvesS2Basic: CheckBatch['rows'] = [
  { input: '{"a":[2,0,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[2,0,1,1,1,1,1,1,1,1]}', expected: '1' },
  { input: '{"a":[0,0,3]}', expected: '3', logic: '0', boundary: '0' },
];

const shelves: PrelimProblem = {
  id: 'shelves', label: 'A', day: 0, name: { zh: '圖書館搬家', en: 'Moving Day' },
  topics: [{ id: 'math', w: 1 }], primary: 'math', secondary: 'math',
  difficulty: 35, readMinutes: 3, testKind: 'sequence', testCosts: { script: 2, reference: 4 },
  limits: {
    zh: '2 ≤ N ≤ 200,000 · 0 ≤ aᵢ ≤ 10⁶',
    en: '2 ≤ N ≤ 200,000 · 0 ≤ aᵢ ≤ 10⁶',
  },
  subtasks: [
    {
      points: 12, req: 16, brute: true, writeMinutes: 5, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 10', en: 'N ≤ 10' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [1], generator: 2, execute: 1, rows: shelvesS1Basic },
        { id: 'edge', sources: [], generator: 3, execute: 1, rows: shelvesS1Edge },
      ],
    },
    {
      points: 18, req: 22, brute: false, writeMinutes: 8, shape: 'all', complexity: 'simple',
      rule: { zh: '每架平均 1 本', en: 'One book per shelf on average' },
      covers: [], dependencies: [],
      checks: [
        { id: 'basic', sources: [0], generator: 2, execute: 1, rows: shelvesS2Basic },
      ],
    },
    {
      points: 20, req: 26, brute: false, writeMinutes: 10, shape: 'all', complexity: 'simple',
      rule: { zh: 'N ≤ 1,000', en: 'N ≤ 1,000' },
      covers: [0], dependencies: [{ from: 0, insight: 2 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: shelvesS1Basic },
        { id: 'edge', sources: [0], generator: 3, execute: 1, rows: shelvesS1Edge },
      ],
    },
    {
      points: 50, req: 35, brute: false, writeMinutes: 15, shape: 'all', complexity: 'normal',
      rule: { zh: '無額外限制', en: 'No additional constraints' },
      covers: [0, 1, 2], dependencies: [{ from: 2, insight: 4 }],
      checks: [
        { id: 'basic', sources: [0, 1], generator: 2, execute: 1, rows: shelvesS1Basic },
        { id: 'edge', sources: [0], generator: 3, execute: 1, rows: shelvesS1Edge },
      ],
    },
  ],
};

export const A = [stamps, loop, clocks, flags, shelves];
