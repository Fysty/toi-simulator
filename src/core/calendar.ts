import { VACATION_WEEKS } from '../data/schedule.ts';
import type { WeekInfo } from './types.ts';

export const WEEKS_PER_YEAR = 52;
export const YEARS = 3; // 高一 → 高三
export const TOTAL_WEEKS = WEEKS_PER_YEAR * YEARS;
export const START_YEAR = 2026; // August of 高一

const GRADE_NAMES: Record<number, [zh: string, en: string]> = { 10: ['高一', 'Grade 10'], 11: ['高二', 'Grade 11'], 12: ['高三', 'Grade 12'] };

export function weekInfo(week: number): WeekInfo {
  const year = Math.floor(week / WEEKS_PER_YEAR);
  const weekOfYear = week % WEEKS_PER_YEAR;
  const monthIdx = Math.floor((weekOfYear * 12) / WEEKS_PER_YEAR); // 0 = Aug
  const month = ((7 + monthIdx) % 12) + 1;
  const weekOfMonth = weekOfYear - Math.ceil((monthIdx * WEEKS_PER_YEAR) / 12) + 1;
  const calendarYear = START_YEAR + year + (month < 8 ? 1 : 0);
  const grade = 10 + Math.min(year, YEARS - 1);
  const vacation = VACATION_WEEKS.has(weekOfYear);
  const [gzh, gen] = GRADE_NAMES[grade];
  const monthEn = new Date(2000, month - 1, 1).toLocaleString('en', { month: 'short' });
  return {
    week,
    year,
    weekOfYear,
    month,
    weekOfMonth,
    calendarYear,
    grade,
    vacation,
    label: {
      zh: `${gzh}・${calendarYear} 年 ${month} 月 第 ${weekOfMonth} 週${vacation ? '（放假）' : ''}`,
      en: `${gen} · ${monthEn} ${calendarYear}, week ${weekOfMonth}${vacation ? ' (break)' : ''}`,
    },
  };
}
