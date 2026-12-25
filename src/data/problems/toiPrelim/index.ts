import type { Problem, Subtask, TopicId } from '../../../core/types.ts';
import { A } from './a.ts';
import { B } from './b.ts';
import { C } from './c.ts';
import { D } from './d.ts';
import { E } from './e.ts';

export interface PrelimProblem extends Problem {
  id: string;
  primary: TopicId;
  subtasks: Required<Subtask>[];
}

// Keep the order of both slots and entries stable for six-digit demo codes.
// Each subtask specifies its own legal checks and zero-based source indices.
// Equal rows can be shared even when the sources or their costs differ.
export const PRELIM_POOLS = [A, B, C, D, E];
