// Starting backgrounds chosen at character creation.
import type { Background } from '../core/types.ts';

export const BACKGROUNDS: Background[] = [
  {
    id: 'early_coder',
    zh: '國中就開始寫程式',
    en: 'Coding since middle school',
    desc: {
      zh: '實作基礎不錯、手速快，但課業有點落後。',
      en: 'Good implementation basics and fast hands, but grades lag a bit.',
    },
    mods: { skills: { greedy: 8, ds: 6 }, impl: 20, speed: 8, grades: -5 },
  },
  {
    id: 'gifted_math',
    zh: '數理資優班',
    en: 'Math & science gifted class',
    desc: {
      zh: '數學底子好，但資優班的課業壓力很大。',
      en: 'Strong math foundation, but the gifted class is high-pressure.',
    },
    mods: { skills: { math: 18, adhoc: 6 }, grades: 10, stress: 15 },
  },
  {
    id: 'ordinary',
    zh: '普通高中生',
    en: 'Ordinary student',
    desc: {
      zh: '什麼都還不會，但充滿熱情，學得也快。',
      en: 'Knows nothing yet, but full of enthusiasm and learns quickly.',
    },
    mods: { motivation: 20, talent: 0.08 },
  },
  {
    id: 'cram_kid',
    zh: '補習班常客',
    en: 'Cram-school regular',
    desc: {
      zh: '成績很好，但被補習排滿，沒什麼體力和熱情。',
      en: 'Great grades, but cram school leaves little energy or passion.',
    },
    mods: { skills: { math: 8 }, grades: 15, energy: -15, motivation: -10 },
  },
  {
    id: 'science_class',
    zh: '科學班',
    en: 'Science class',
    desc: {
      zh: '數理底子好，但專題是沉重的負擔，國文、歷史、體育也可能被當。當上國手可以免資格考。',
      en: 'Strong in math and science, but the research project is a heavy load and humanities or PE credits can fail. Making the national team exempts you from the qualifying exam.',
    },
    // flags are copied into player.flags by createPlayer (see hooks.ts for 專題).
    mods: {
      skills: { math: 14, adhoc: 4 },
      impl: 6,
      grades: 5,
      stress: 10,
      flags: { scienceClass: true, projectIdle: 0, projectProgress: 0 },
    },
  },
];

export const BACKGROUND_BY_ID = Object.fromEntries(BACKGROUNDS.map((b) => [b.id, b]));
