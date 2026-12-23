// Yearly calendar. `week` is the week of the academic year: 0 = first week of
// August (summer break before 高一 starts). Dates are approximate — the real
// schedule shifts every year; see DESIGN.md "Facts to verify".

import { nationalTraining, scienceQualExam } from './customEvents.js';

// `eligible(player, year)` on custom events says who the event is for. game.js
// does not read it yet (run() re-checks), so upcomingEvents still lists them.
const isScienceClass = (p) => !!p.flags?.scienceClass;
const madeIoiTeam = (p, year) => p.qualifications.includes(`ioi@${year}`);

export const VACATION_WEEKS = new Set([0, 1, 2, 3, 24, 25, 26, 27, 47, 48, 49, 50, 51]);

export const SCHEDULE = [
  { week: 9, type: 'apcs', zh: 'APCS 檢測（10月）', en: 'APCS exam (Oct)' },
  { week: 10, type: 'exam', zh: '第一次段考', en: '1st midterm' },
  { week: 12, type: 'contest', id: 'regional' },
  { week: 16, type: 'exam', zh: '第二次段考', en: '2nd midterm' },
  { week: 17, type: 'contest', id: 'nhspc' },
  { week: 22, type: 'apcs', zh: 'APCS 檢測（1月）', en: 'APCS exam (Jan)' },
  { week: 23, type: 'exam', zh: '期末考', en: 'Final exam' },
  { week: 25, type: 'gsat', grades: [12], zh: '學測', en: 'GSAT (college entrance exam)' },
  // Winter break, after 學測 (week 25) so 高三 contestants can still go.
  { week: 26, type: 'contest', id: 'ioicamp' },
  { week: 27, type: 'flavor', id: 'lunar_new_year', zh: '過年', en: 'Lunar New Year' },
  { week: 31, type: 'contest', id: 'toiPrelim' }, // early March
  { week: 33, type: 'contest', id: 'toi1' }, // mid–late March, ~2-week camp
  { week: 34, type: 'exam', zh: '第一次段考', en: '1st midterm' },
  { week: 37, type: 'contest', id: 'toi2' }, // mid–late April, ~2-week camp
  { week: 40, type: 'exam', zh: '第二次段考', en: '2nd midterm' },
  { week: 41, type: 'contest', id: 'apio' },
  { week: 45, type: 'apcs', zh: 'APCS 檢測（6月）', en: 'APCS exam (Jun)' },
  { week: 44, type: 'custom', id: 'science_qual_exam', grades: [11], zh: '科學班資格考', en: 'Science-class qualifying exam', run: scienceQualExam, eligible: isScienceClass },
  { week: 46, type: 'exam', zh: '期末考', en: 'Final exam' },
  // 國培: ~3 weeks of national team training before the IOI (only for players
  // who qualified for the IOI this year; run() checks that).
  { week: 47, type: 'custom', id: 'national_training', zh: '國培（台南）', en: 'National training (Tainan)', run: nationalTraining(0), eligible: madeIoiTeam },
  { week: 48, type: 'custom', id: 'national_training', zh: '國培（新竹）', en: 'National training (Hsinchu)', run: nationalTraining(1), eligible: madeIoiTeam },
  { week: 49, type: 'custom', id: 'national_training', zh: '國培（台北）', en: 'National training (Taipei)', run: nationalTraining(2), eligible: madeIoiTeam },
  { week: 50, type: 'contest', id: 'ioi' },
];
