// The shapes of the game: the saved state, the contest engine and the content
// tables. Types only, so this file disappears at run time.

import type { IoiEdition } from './contest/ioi.ts';
import type { ApioEdition } from './contest/apio.ts';
import type { RegionalMix } from '../data/problems/highSchool/regional.ts';
import type { CheckBatch, Complexity, Draft, DraftView, Shape, TestKind, TestKit } from './contest/stressTypes.ts';

// ---------- basics ----------
export type Lang = 'zh' | 'en';
/** Every text shown to the player exists in both languages. */
export interface Text {
  zh: string;
  en: string;
}
/** L(zh, en): the string for the current language. */
export type Localize = (zh: string, en: string) => string;
/** tr(text): the same for a Text ('' for null). */
export type Translate = (text: Text | string | null | undefined) => string;

export type Tone = 'info' | 'good' | 'bad' | 'muted' | 'contest';
/** One journal line. `art` only picks a picture for the UI. */
export interface Message extends Text {
  tone: Tone;
  art?: string;
}
export type Say = (zh: string, en: string, tone?: Tone, art?: string) => void;

export interface Rng {
  state: number;
}

/** Algorithm topics. 實作 is not one: it is a general skill (Player.impl), like speed and debug. */
export type TopicId = 'math' | 'greedy' | 'adhoc' | 'ds' | 'dp' | 'graph' | 'string' | 'geometry';
export interface Topic extends Text {
  id: TopicId;
  prereq: TopicId[];
  freq: number;
}
export interface TopicWeight {
  id: TopicId;
  w: number;
}
export type Skills = Record<TopicId, number>;

export type ActivityId =
  | 'judge' | 'book' | 'virtual' | 'upsolve' | 'stresstest' | 'project' | 'club' | 'training'
  | 'study' | 'cram' | 'rest' | 'games' | 'sports';
export type BackgroundId = 'early_coder' | 'gifted_math' | 'ordinary' | 'cram_kid' | 'science_class';
/** A 區賽 region (data/regions.ts). */
export type RegionId = 'taipei' | 'newTaipei' | 'taoZhuMiao' | 'zhongTou' | 'kaohsiung' | 'zhangYunJia' | 'tainan' | 'east' | 'gaoPing';
export interface Region extends Text {
  id: RegionId;
  /** 全國賽 places for 資訊科. */
  quota: number;
  /** 區賽 contestants including the player, rolled per year. */
  field: [min: number, max: number];
  /** How often a new game starts there. */
  weight: number;
}
export type HeadId = 'headphones' | 'glasses' | 'brown' | 'bangs' | 'black' | 'long' | 'ponytail' | 'curly';
export type OutfitId = 'jacket' | 'blue_uniform' | 'green_uniform' | 'yellow' | 'coat' | 'hoodie' | 'tracksuit' | 'tshirt';
/** What the character looks like. The rules never read it. */
export interface Look {
  head: HeadId;
  outfit: OutfitId;
}
export type ContestId = 'regional' | 'nhspc' | 'ioicamp' | 'toiPrelim' | 'toi1' | 'toi2' | 'apio' | 'ioi';
/** state.results also holds the 決選, which is not a contest of its own. */
export type ResultId = ContestId | 'toiFinal';

// ---------- player ----------
export interface Flags {
  burnout?: number;
  scienceClass?: boolean;
  trainingClass?: boolean;
  projectIdle?: number;
  projectProgress?: number;
  projectWarnings?: number;
  creditsFailed?: number;
  /** Vacation weeks left of 重補修 (make-up classes after a failed final): 3 slots instead of 6. */
  makeUpWeeks?: number;
  qualExam?: 'exempt' | 'pass' | 'fail';
  campCount?: number;
  campFriends?: boolean;
  ioicampCount?: number;
  nationalTraining?: number;
  blues?: number;
  bluesFrom?: number;
  firstCutYear?: number;
  comeback?: boolean;
  comebackYear?: number;
  vim?: boolean;
  teacherPush?: boolean;
  regionalTip?: boolean;
  regionalPracticeYear?: number;
  /** The highest online rating milestone (RATING_MILESTONES) the CS teacher has noticed. */
  ratingNoticed?: number;
}

export interface Apcs {
  conceptLevel: number;
  implLevel: number;
  implScore: number;
}

export interface PlayerAward extends Text {
  contestId: ContestId;
  year: number;
  tier: AwardTier;
}

export interface RatingPoint {
  week: number;
  rating: number;
}

/**
 * How the parents take school results (rolled at the start, hidden from the
 * player; user's notes 「爸媽不要一直不高興」): strict = upset by bad exams;
 * handsOff = never mind; warming = upset at first, less and less as contest
 * results come in (not at all once you are on the national team).
 */
export type ParentType = 'strict' | 'handsOff' | 'warming';
/** 好感, 0–100: how much the teachers and the parents back you (gates 公假). */
export interface Favour {
  teacher: number;
  parents: number;
}
/** A 公假 request this week (user's notes 「請公假」). */
export interface LeaveRequest {
  week: number;
  granted: boolean;
}
/** Learned once per day of real contest work. Absent in older games. */
export interface ContestExperience {
  days: number;
  returns: number;
  extensions: number;
  firstYear: Partial<Record<ContestId, number>>;
  camp?: { year: number; mocks: number };
}

export interface StudyProblem {
  id: string;
  contest: ContestId;
  year: number;
  day: number;
  label: string;
  name: Text;
  score: number;
  topic: TopicId;
  requirement: number;
  kind: 'idea' | 'extend' | 'code' | 'debug';
}

export interface Player {
  experience?: ContestExperience;
  notebook?: StudyProblem[];
  name: string;
  backgroundId: BackgroundId;
  /** Hidden: see ParentType. */
  parents: ParentType;
  favour: Favour;
  /** Missing in older saves and in games started without one: the look then follows the background (lookOf). */
  look?: Look;
  grade: number;
  skills: Skills;
  speed: number;
  debug: number;
  /** 實作: writing correct code fast on any problem (user's notes: 「實作應該是 general skill，像是除錯、手速」). */
  impl: number;
  energy: number;
  stress: number;
  motivation: number;
  grades: number;
  talent: number;
  rating: number | null;
  /** Missing in older saves. */
  ratingHistory?: RatingPoint[];
  apcs: Apcs | null;
  gsat: number | null;
  /** 'toi1@0' = qualified for TOI stage 1 in year 0. */
  qualifications: string[];
  awards: PlayerAward[];
  burnouts: number;
  flags: Flags;
}

export interface Background extends Text {
  id: BackgroundId;
  desc: Text;
  mods: {
    skills?: Partial<Skills>;
    speed?: number;
    impl?: number;
    grades?: number;
    stress?: number;
    energy?: number;
    motivation?: number;
    talent?: number;
    flags?: Flags;
  };
}

/** A week's end in numbers (see statsSnapshot). */
export interface Stats {
  skills: Skills;
  speed: number;
  debug: number;
  /** 實作: writing correct code fast on any problem (user's notes: 「實作應該是 general skill，像是除錯、手速」). */
  impl: number;
  energy: number;
  stress: number;
  motivation: number;
  grades: number;
  /** Missing in snapshots from before it was recorded. */
  favour?: Favour;
  rating: number | null;
  apcs?: [concept: number, impl: number, score: number];
  gsat?: number;
}

// ---------- the week ----------
export interface WeekInfo {
  week: number;
  year: number;
  weekOfYear: number;
  month: number;
  weekOfMonth: number;
  calendarYear: number;
  grade: number;
  vacation: boolean;
  label: Text;
}

/** The player's choice for a week. */
export interface WeekPlan {
  plan: ActivityId[];
  focus: TopicId;
  /** A notebook problem for an upsolve slot. Unspecified slots train a weak topic. */
  upsolves?: Record<number, string>;
}

/** What activities, events and hooks get to work with. */
export interface Ctx {
  upsolve?: string;
  rng: Rng;
  focus: TopicId;
  say: Say;
  state: GameState;
  /** Leave contests to the player instead of auto-playing them. */
  interactive?: boolean;
  /** Earlier successful slots in this week, excluding failed attempts. */
  completed?: readonly ActivityId[];
  /** What was actually played this week. */
  plan?: ActivityId[];
  /** The staged contest whose later round is this week. */
  roundContestId?: ContestId;
}

export interface Activity extends Text {
  desc: Text;
  energy: number;
  stress?: number;
  motivation?: number;
  available?: (p: Player) => boolean;
  apply?(p: Player, ctx: Ctx): void;
}

export interface RandomEvent {
  id: string;
  weight: number;
  when?: (state: GameState, info: WeekInfo) => boolean;
  apply(p: Player, ctx: Ctx): void;
}

interface ScheduleBase {
  week: number;
  /** Only for these grades (10–12). */
  grades?: number[];
}
export interface ContestSlot extends ScheduleBase {
  type: 'contest';
  id: ContestId;
}
export interface CustomSlot extends ScheduleBase, Text {
  type: 'custom';
  id: string;
  run(state: GameState, info: WeekInfo, ctx: Ctx): void;
  eligible?: (p: Player, year: number) => boolean;
}
export interface SimpleSlot extends ScheduleBase, Text {
  type: 'exam' | 'apcs' | 'gsat' | 'flavor' | 'selection';
  id?: string;
  /** A semester's final exam: failing it loses a credit (game/week.ts). */
  final?: boolean;
}
export type ScheduleEvent = ContestSlot | CustomSlot | SimpleSlot;

export interface UpcomingEvent {
  inWeeks: number;
  ev: ScheduleEvent;
  name: Text;
  eligible: boolean;
  /** Round of a staged contest (0-based). */
  round?: number;
}

// ---------- contests: content ----------
/** 'honorable' (佳作) is no longer awarded; it stays for awards in old saves. */
export type AwardTier = 'first' | 'second' | 'third' | 'honorable' | 'gold' | 'silver' | 'bronze';
export interface Award extends Text {
  tier: AwardTier;
  /** Cumulative fraction of the field (ranks ≤ round(top × field size), at least 1). */
  top?: number;
  /** Cumulative number of places instead of a fraction (ranks ≤ count); wins over `top`. */
  count?: number;
}

/** Limits on primary topics across a contest, including all of its rounds. */
export interface TopicRule {
  minDistinct: number;
  maxPerTopic: number;
}

/** What it takes to generate a day's problems. */
export interface ProblemSetDef {
  topicRule?: TopicRule;
  problemsPerDay: number | [min: number, max: number];
  difficulty: [easiest: number, hardest: number];
  subtasks?: [min: number, max: number];
}

/** See data/contests.ts for what each field means. */
export interface ContestDef extends ProblemSetDef, Text {
  /** Optional authored problem pools for new contest sessions. */
  problemBank?: 'toiPrelim' | 'nhspc' | 'toi1' | 'toi2' | 'apio' | 'ioi' | RegionalMix;
  id: ContestId;
  entry: 'open' | ContestId | ((p: Player, year: number) => boolean);
  skipIf?: ContestId;
  announceMissed?: boolean;
  missSchool?: boolean;
  days?: number;
  dayGap?: number;
  duration: number;
  /**
   * NPC opponents. entrants: [min, max] contestants including the player,
   * rolled per contest (size = the roll − 1); without it, `size` NPCs.
   */
  field: { size: number; mean: number; sd: number; general?: number; entrants?: [min: number, max: number] };
  awards: Award[];
  qualifies?: { id: ContestId; topK?: number; awardTiers?: AwardTier[] };
  cohortGrowth?: number;
}

export interface DayEvent extends Text {
  id: string;
  weight?: number;
  minutesLost?: number;
  stress?: number;
  extraMinutes?: number;
  /** The minute it happens; missing = before the start. */
  at?: number;
}
export type DayEventDef = Omit<DayEvent, 'at'> & { at?: number | [min: number, max: number] };

/** Titles that belong together; the generator spreads a contest over the themes. */
export interface ProblemNameTheme {
  id: string;
  label: Text;
  names: Text[];
}

// ---------- contests: the engine ----------
/** A contestant during a contest. */
export interface Entity {
  /** Effective carry-over for this contest, never applied to NPCs. */
  practice?: { poise: number; returning: number; extending: number };
  skills: Skills;
  speed: number;
  debug: number;
  /** 實作: writing correct code fast on any problem (user's notes: 「實作應該是 general skill，像是除錯、手速」). */
  impl: number;
  stress: number;
  form: number;
}

export interface Subtask {
  /** Optional base cost for writing this solution, including covered groups. */
  writeMinutes?: number;
  checks?: CheckBatch[];
  rule?: Text;
  /** The small inputs this solution supports and how hard it is to implement. */
  shape?: Shape;
  complexity?: Complexity;
  points: number;
  /** Skill needed. */
  req: number;
  /** Brute force: leans on implementation. */
  brute: boolean;
  /** Subtasks a solution for this one also passes. */
  covers: number[];
  /** Solutions that make this one easier once they are written; missing in older saves. */
  dependencies?: { from: number; insight: number }[];
}

/** The topics of a problem; saves from before topic mixes only have primary / secondary. */
export interface TopicMix {
  topics?: TopicWeight[];
  primary?: TopicId;
  secondary?: TopicId;
}
export interface Problem extends TopicMix {
  readMinutes?: number;
  testCosts?: { reference: number; script: number };
  limits?: Text;
  testKind?: TestKind;
  referenceSubtask?: number;
  label: string;
  day: number;
  name: Text;
  difficulty: number;
  subtasks: Subtask[];
}
/** A problem of a finished day: subtasks are just their points. */
export interface CompactProblem extends TopicMix {
  label: string;
  name: Text;
  difficulty: number;
  subtasks: number[];
  covers: number[][];
}

/** How sure the player is that a problem is about a topic. */
export interface Belief {
  id: TopicId;
  conf: number;
}

export type ProblemStatus = 'idle' | 'wa' | 'tle';
export type ThinkBudget = 5 | 15 | 30 | 'all';
export type ThinkingStage = 'search' | 'lead' | 'close';
export type IdeaStage = ThinkingStage | 'ready' | 'simplified' | 'unchanged';
export interface Thought {
  /** Hidden work left. Sampled once for each solution, never per click. */
  remaining: number;
  total: number;
  minutes: number;
}
export interface Idea extends Thought {
  /** Already worked on this idea before spending time on another problem. */
  revisited?: boolean;
  /** Looking for a simpler implementation never takes away a usable solution. */
  simplification?: Thought;
  /** Set once after trying to simplify. A factor of 1 means no improvement. */
  codingFactor?: number;
  /** The first preview saved only successful, fixed 20% reductions. */
  simplified?: boolean;
}
export interface Progress {
  /** Minutes looking for solutions. Each idea tracks its own simplification time separately. */
  thinking?: { minutes: number; ideas: (Idea | null)[] };
  draft?: Draft;
  kit?: TestKit;
  read: boolean;
  solved: boolean[];
  /** A solution for the subtask itself was accepted, not one that only covers it; missing in older saves. */
  implemented?: boolean[];
  failed: boolean[];
  /** Skill bonus from failed tries, per subtask. */
  insight: number[];
  /** Minute of the last fail, per subtask. */
  failedAt: (number | null)[];
  score: number;
  stuck: boolean;
  status: ProblemStatus;
  /** The subtasks a broken submission was for. */
  pending: number[] | null;
  tested: boolean;
  debugTries: number;
  optTries: number;
  hacked: boolean;
  hack: number;
  obs: number;
  ev: Partial<Skills> | null;
  belief: Belief[];
}

export type RunEventKind =
  | 'think' | 'draft' | 'repair'
  | 'ac' | 'wa' | 'tle' | 'stuck' | 'gaveup' | 'debugfail' | 'optfail' | 'test' | 'hack' | 'read' | 'rest'
  | 'wait' | 'blocked' | 'timeout' | 'end' | 'event';
/** One line of the verdict log. Which optional fields are there depends on `kind`. */
export interface RunEvent {
  /** A previously explored idea, or a real partial solution used as a starting point. */
  technique?: 'return' | 'extend';
  version?: number;
  count?: number;
  mismatch?: boolean;
  scope?: string;
  repaired?: Draft['repaired'];
  t: number;
  kind: RunEventKind;
  blindSpot?: boolean;
  idea?: IdeaStage;
  simplifying?: boolean;
  inspiration?: 'progress' | 'ready';
  problem?: number;
  problems?: number[];
  subtask?: number;
  subtasks?: number[];
  solved?: number[];
  failed?: number[];
  points?: number;
  minutes?: number;
  retry?: boolean;
  mle?: boolean;
  full?: boolean;
  /** Why a WA happened; an index into BUG_REASONS in the history. */
  reason?: Text | number;
  id?: string;
  zh?: string;
  en?: string;
}

/** One contest day of one contestant. */
export interface Run {
  v: number;
  me: Entity;
  problems: Problem[];
  duration: number;
  t: number;
  lastSubmit: number | null;
  /** Solution search and simplification each give the other a break. */
  thinkingStreak?: { problem: number; minutes: number; simplifying?: number };
  /** Keep topic beliefs (the player only). */
  track: boolean;
  dayEvent: (DayEvent & { fired: boolean }) | null;
  progress: Progress[];
  events: RunEvent[];
  over: boolean;
}

export type ActionType = 'think' | 'read' | 'write' | 'repair' | 'attempt' | 'optimize' | 'test' | 'hack' | 'rest' | 'end';
export interface Action {
  budget?: ThinkBudget;
  scope?: string;
  submitIfClean?: boolean;
  type: ActionType;
  problem?: number;
  subtasks?: number[];
}

export interface RunSummary {
  score: number;
  perProblem: number[];
  events: RunEvent[];
}

export interface SessionDay {
  problems: CompactProblem[];
  run: RunSummary;
  detail: Progress[];
}

/** What a session knows about where it belongs in the game (all optional headless). */
export interface SessionMeta {
  week?: number;
  startWeek?: number;
  year?: number;
  focus?: TopicId | null;
  /** The player pressed 進入比賽. */
  entered?: boolean;
  staged?: boolean;
  pauseDays?: boolean;
  usedNames?: string[];
  cohort?: SessionCohort;
  apio?: ApioEdition;
  ioi?: IoiEdition;
}
export interface SessionCohort {
  year: number;
  stage: 'toi1' | 'toi2';
  ids: number[];
  growth?: number;
}

/** A contest being played, one or more days. */
export interface Session extends SessionMeta {
  /** Optional discussion choice on the current mock's result screen. */
  lesson?: { problem: number; teach: boolean };
  v?: number;
  contestId: ContestId;
  maxScore: number;
  nDays: number;
  day: number;
  durations: number[];
  problemsByDay: Problem[][];
  /** Only present if the available primary topics could not meet the limits. */
  paperFallback?: { excess: number; missing: number };
  noise: number[][];
  npcTotals: number[];
  dayEvent: DayEvent | null;
  baseStress: number;
  entity: Entity;
  days: SessionDay[];
  /** The day being played; null between days and rounds. */
  run: Run | null;
  finished: boolean;
  /** At a day break, waiting for 下一天. */
  dayOver?: boolean;
  dayGap?: number;
  npcByDay?: number[][];
  npcPerfect?: number[][];
  awaitingRound?: boolean;
  nextWeek?: number | null;
  /**
   * The quota (top K advance) this session keeps whatever the def says: only
   * on a 區賽 saved mid-contest before regions (12, the rule it started under).
   */
  topK?: number;
}
/** A session with a day in progress. */
export type LiveSession = Session & { run: Run };

/** What an action on a problem would take and give. */
export interface AttemptInfo {
  kind: 'attempt' | 'debug' | 'optimize';
  idea?: IdeaStage;
  minutes: number;
  p: number;
  gain: number;
  set: number[];
  hardest?: number;
  closure?: number[];
  costs?: SubtaskCost[];
  retry?: boolean;
  bonus?: number;
}
export interface SubtaskCost {
  p: number;
  minutes: number;
  bonus: number;
}
/** The part of a session that says what the player can see of the day's problems. */
export type SeenSession = Pick<Session, 'run' | 'day' | 'noise'> & { apcs?: true };
/** A problem as somebody sees it: the truth, or the player's guess. */
export interface PerceivedProblem {
  topics: TopicWeight[];
  /** Error of the difficulty estimate. */
  shift: number;
}

/** Everything the player may know about a problem (see problemView). */
interface ProblemViewBase {
  draft: DraftView | null;
  debug?: { minutes: number; p: number; withExample: number; repairMinutes: number };
  label: string;
  name: Text;
  belief: Belief[];
  status: ProblemStatus;
  pending: number[] | null;
  score: number;
  tested: boolean;
  hacked: boolean;
  hack: number;
  stuck: boolean;
}
export interface SubtaskView {
  idea?: IdeaStage;
  rule?: Text;
  points: number;
  covers: number[];
  solved: boolean;
  /** Its own solution was written, so later subtasks can build on it. */
  implemented: boolean;
  /** The subtasks whose solutions would make this one easier. */
  sources: number[];
  failed: boolean;
  /** Collected ideas, 0–1. */
  insight: number;
}
export interface ReadProblem extends ProblemViewBase {
  thoughtMinutes?: number;
  limits?: Text;
  read: true;
  subtasks: SubtaskView[];
  difficultyEst: number | null;
  consecutiveMinutes: number;
  simplifyingMinutes: number;
}
export interface UnreadProblem extends ProblemViewBase {
  read: false;
  subtasks: null;
  difficultyEst: null;
}
export type ProblemView = ReadProblem | UnreadProblem;

// ---------- results ----------
export interface Review extends Text {
  topic: TopicId;
  topics?: TopicId[];
  points?: number;
}

export interface ContestResult {
  contestId: ContestId;
  score: number;
  maxScore: number;
  rank: number;
  fieldSize: number;
  topScore: number;
  median: number;
  cutoff: number | null;
  award: Award | null;
  qualified: ContestId | null;
}
export interface FinalizedResult extends ContestResult {
  /** Rank within this year's APIO delegation, including ties. */
  apioTeamRank?: number;
  days: { problems: CompactProblem[]; run: RunSummary }[];
  review: Review | null;
  dayEvent: (Text & { id: string }) | null;
  gap: number | null;
  selection?: SelectionSummary;
  /** 二階: the team is only picked in the 決選. */
  pendingFinal?: boolean;
  mockRank?: number;
  week?: number;
  year?: number;
}

export interface HistoryProblem {
  label: string;
  name: Text;
  topics: TopicId[];
  difficulty: number;
  subtasks: number[];
}
export interface HistoryDay {
  problems: HistoryProblem[];
  score: number;
  perProblem: number[];
  events: RunEvent[];
}
/** What the history keeps of a contest (missing in old saves). */
export interface ContestDetail {
  days: HistoryDay[];
  dayEvent: Text | null;
  /** The week of each round of a staged contest. */
  weeks?: number[];
}
export interface ResultEntry extends Partial<ContestDetail> {
  apioTeamRank?: number;
  week: number;
  year: number;
  contestId: ResultId;
  score: number;
  maxScore: number;
  rank: number;
  fieldSize: number;
  award: Omit<Award, 'top'> | null;
  qualified: ContestId | null;
  gap: number | null;
  review: Review | null;
  selection?: SelectionSummary;
  pendingFinal?: boolean;
}

/** Between the rounds of a staged contest. */
export interface RoundStanding {
  round: number;
  rounds: number;
  roundScore: number;
  total: number;
  maxSoFar: number;
  rank: number;
  fieldSize: number;
  cutoff: number | null;
}
export interface InterimResult extends RoundStanding {
  interim: true;
  contestId: ContestId;
  week: number;
}

// ---------- TOI selection ----------
export type CamperId = number | 'you';
export interface DailyParts {
  base: number;
  skill: number;
  practice: number;
  motivation: number;
  condition: number;
  luck: number;
}
export interface PrelimSummary {
  stage: 'prelim';
  mocks: number[];
  mockMax: number;
  mockPct: number;
  daily: number;
  dailyParts: DailyParts;
  practice: number;
  score: number;
  rank: number;
  size: number;
  topK: number;
  cutoff: number;
  gap: number | null;
  perfect: number;
}
export interface Stage2Summary {
  stage: 'stage2';
  pending: true;
  mocks: number[];
  mockMax: number;
  mockPct: number;
  daily: number;
  dailyParts: DailyParts;
  practice: number;
  prelim: number;
  estimate: { stage2: number; score: number; rank: number; size: number; topK: number; cutoff: number };
}
export interface FinalRow {
  rank: number;
  you?: true;
  prelim: number;
  mockPct: number;
  daily: number;
  apioPct: number | null;
  stage2: number;
  final: number;
}
export interface FinalSummary {
  stage: 'final';
  apio: boolean;
  rows: FinalRow[];
  rank: number;
  size: number;
  topK: number;
  score: number;
  cutoff: number;
  gap: number | null;
  inside: boolean;
}
export type SelectionSummary = PrelimSummary | Stage2Summary | FinalSummary;

/** One camper's numbers, filled in stage by stage. */
export interface CamperRecord {
  luck: number[];
  s1?: number[];
  p1?: number;
  mock1?: number;
  daily1?: number;
  prelim?: number;
  rank1?: number;
  s2?: number[];
  p2?: number;
  mock2?: number;
  daily2?: number;
  apio?: number;
}
export interface Cohort {
  v: number;
  year: number;
  phase: 'toi1' | 'toi2' | 'final' | 'done' | 'out';
  npcs: (CamperRecord & { id: number; e: Entity })[];
  player: CamperRecord & {
    practice: { toi1: number[]; toi2: number[] };
    dailyParts1?: DailyParts;
    dailyParts2?: DailyParts;
  };
  /** The top 12 of the 複選. */
  advanced: CamperId[] | null;
  max1?: number;
  max2?: number;
  apioMax?: number;
  team?: CamperId[];
}

// ---------- the game ----------
export interface LogEntry {
  week: number;
  label: Text;
  messages: Message[];
  plan?: ActivityId[];
  focus?: TopicId | null;
  stats?: Stats;
}

export interface Ending extends Text {
  id: string;
  desc: Text;
}

/** The whole game: plain JSON, saved to localStorage and replayable from its seed. */
export interface GameState {
  /** Current week's notebook choices, kept out of shared planner preferences. */
  upsolves?: Record<number, string>;
  version: number;
  seed: number;
  rng: Rng;
  week: number;
  player: Player;
  startStats?: Stats;
  log: LogEntry[];
  results: ResultEntry[];
  lastContest: FinalizedResult | null;
  pendingContest: Session | null;
  selection: Cohort | null;
  roundContest: Session | null;
  ending: Ending | null;
  /** false: the game is over but 看結局 was not pressed yet. */
  endingSeen: boolean | null;
  /** Home region: where the player takes the 區賽 (data/regions.ts). */
  region: RegionId;
  /** This week's 公假 request, if any (granted: the week has the extra slots). */
  leave: LeaveRequest | null;
}
