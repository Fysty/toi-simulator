// Advice goes in the journal on otherwise quiet weeks. It reads the same
// style draw as the contest, without generating or looking at the paper.
import { regionOf, regionalMix } from '../core/region.ts';
import type { ActivityId, Ctx, Text, WeekInfo } from '../core/types.ts';
import { STYLES } from './problems/highSchool/styles.ts';
import { SCHEDULE } from './schedule.ts';

const regionalWeek = SCHEDULE.find(e => e.type === 'contest' && e.id === 'regional')!.week;

const sources = {
  club: {
    chance: 0.4,
    advice: {
      zh: '社課上，大家一起翻區賽考古題。學姊指著其中幾題說',
      en: 'At CS club, an older student points out a few problems in the past papers.',
    },
    practice: {
      zh: '這週社課分組練區賽，學長在白板上出了一題。',
      en: 'At CS club, a senior puts a regional practice problem on the board.',
    },
  },
  training: {
    chance: 0.25,
    advice: {
      zh: '培訓班下課後，你遇到同區的選手。他聊起去年的區賽',
      en: 'After training, someone from your region tells you about last year’s contest.',
    },
    practice: {
      zh: '培訓班的同學找你一起寫今年的區賽模擬卷。',
      en: 'A classmate from training invites you to try this year’s regional mock.',
    },
  },
  school: {
    chance: 0.05,
    practice: null,
    advice: {
      zh: '午休時，資訊老師拿了幾份區賽考古題給你。',
      en: 'At lunch, your CS teacher hands you some past regional papers.',
    },
  },
};

export function maybeRegionalTip(ctx: Ctx, info: WeekInfo, completed: ActivityId[], roll: number) {
  if (info.vacation || info.weekOfYear >= regionalWeek || !completed.length) return;
  const source = completed.includes('club') ? sources.club : completed.includes('training') ? sources.training : sources.school;
  if (roll >= source.chance) return;
  const { state, say } = ctx;
  const flags = state.player.flags;
  const { main, secondary } = regionalMix(state);
  if (!flags.regionalTip) {
    const r = regionOf(state);
    const tip = STYLES[main].advice;
    const quote: Text = {
      zh: r.zh + '這幾年' + tip.zh,
      en: 'The regional contest in ' + r.en + ' ' + tip.en,
    };
    say(source.advice.zh + '「' + quote.zh + '」', source.advice.en + ' “' + quote.en + '”', 'good', 'regional_tip');
    flags.regionalTip = true;
  } else if (source.practice && flags.regionalPracticeYear !== info.year) {
    const tip = STYLES[secondary].practice;
    say(source.practice.zh + '「' + tip.zh + '」', source.practice.en + ' “' + tip.en + '”', 'good', 'regional_practice');
    flags.regionalPracticeYear = info.year;
  }
}
