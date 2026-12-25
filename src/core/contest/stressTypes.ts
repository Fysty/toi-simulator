import type { Text } from '../types.ts';

export type TestKind = 'sequence' | 'pairs' | 'tree' | 'checker';
export type Effort = 'quick' | 'thorough';
export type SizeRule = 'even' | 'odd' | 'triple' | 'power' | 'prime';
export type Shape = 'all' | 'chain' | 'star' | 'distinct' | 'sorted' | SizeRule;
export type Complexity = 'simple' | 'normal' | 'tricky' | 'intricate';
export type Failure = 'logic' | 'boundary' | 'scale';
export type Verdict =
  | { kind: 'ac' }
  | { kind: 'tle'; mle: boolean }
  | { kind: 'wa'; reason?: (Text & { failure?: Failure }) | number };

export interface Sample {
  input: string;
  expected: number | string;
  actual: number | string;
  ok?: boolean;
  fixedSeat?: number;
}

/** Small legal inputs and the results produced by known mistakes on each one. */
export interface CheckBatch {
  id: string;
  sources: number[];
  shape?: Shape;
  generator: number;
  execute: number;
  rows: { input: string; expected: string; valid?: string; logic?: string; boundary?: string }[];
}

/** One execution, possibly shared by several identical subtask batches. */
export interface PlannedCheck extends CheckBatch {
  key: string;
  targets: number[];
  source: number | null;
}

export interface TestReport {
  batch?: { key: string; targets: number[]; source: number | null };
  scope: string;
  kind?: string;
  count: number;
  mismatch: boolean;
  sample?: Sample;
}

// The tools can be reused across submissions. Evidence applies only to this version.
export interface TestKit {
  script?: boolean;
  references?: Partial<Record<Shape, { faulty: boolean }>>;
  generators?: Record<string, boolean>;
  badChecker?: boolean;
}

export interface Draft {
  set: number[];
  version: number;
  verdict: Verdict;
  report?: TestReport;
  evidence?: TestReport & { faultyRef?: Shape; badChecker?: boolean };
  repaired?: 'checker' | 'candidate' | 'reference';
}

export interface DraftView {
  set: number[];
  version: number;
  repaired?: Draft['repaired'];
  repair: number | null;
  report: { mismatch: boolean } | null;
  counterexample: boolean | { scope: string; sample?: Sample } | null;
}

export interface TestStep {
  kind: TestKind;
  shape: Shape;
  set: number[];
  scope: Effort | Shape;
  source: number | null;
  write: boolean;
  limit: number;
  reference: number;
  generator: number;
  script: number;
  execute: number;
  minutes: number;
  manual?: boolean;
  checks?: PlannedCheck[];
  coverage?: { checked: number; total: number };
}
