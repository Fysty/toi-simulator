// The same trait guides the advice at school and the choice of problems.
// Speak about practice, never about the names or positions on this year's paper.
import type { Text, TopicId } from '../../../core/types.ts';
import type { Card } from './cards.ts';
import type { RegionalStyle } from './regional.ts';

interface Style {
  matches: (card: Card) => boolean;
  advice: Text;
  practice: Text;
}

const uses = (...topics: TopicId[]) => (c: Card) => topics.some(t => c.primary === t || c.secondary === t);

export const STYLES: Record<RegionalStyle, Style> = {
  branches: {
    matches: c => c.plan === 'split',
    advice: {
      zh: '常把小範圍和特殊限制分開給分。練習時試試看，能不能用兩個簡單解各拿一包？',
      en: 'often scores small inputs and special cases separately. Try getting both groups with two simple solutions.',
    },
    practice: {
      zh: '先圈出互不包含的子題，再看哪兩包分數可以分開拿。',
      en: 'Circle the independent subtasks and see which groups you can score separately.',
    },
  },
  strings: {
    matches: c => c.primary === 'string',
    advice: {
      zh: '滿愛出字串題的。先練找重複片段，尤其是頭尾有重疊的那種。',
      en: 'likes string problems. Practice finding repeated pieces, especially when the two ends overlap.',
    },
    practice: {
      zh: '這題練字串。拿整串都是同一個字母的例子跑跑看。',
      en: 'For this string problem, try a string made up of a single repeated letter.',
    },
  },
  geometry: {
    matches: uses('math', 'geometry'),
    advice: {
      zh: '常考數學跟計算幾何。先畫幾個小例子，找到規律再寫，程式往往很短。',
      en: 'likes math and geometry. Sketch a few small cases first. Once you see the pattern, the code can be short.',
    },
    practice: {
      zh: '這題先別開電腦。試著畫圖、列幾個數字，把規律找出來。',
      en: 'Try this one on paper. Draw it, list a few values and look for a pattern.',
    },
  },
  networks: {
    matches: c => c.primary === 'graph',
    advice: {
      zh: '常考圖論。先把走訪練熟，遇到樹的題目，記得看看有沒有整棵樹只是一條鏈的子題。',
      en: 'often tests graphs. Practice traversal. On trees, check for a subtask where the whole tree is a path.',
    },
    practice: {
      zh: '來練圖論。先手畫一張小圖，標出每一步走到哪裡。',
      en: 'Let’s practice graphs. Draw a small example and mark each step of the traversal.',
    },
  },
  grids: {
    matches: c => c.family === 'grid' || c.family === 'rearrange',
    advice: {
      zh: '喜歡方格和構造題。走格子先想清楚相鄰的定義，構造題則要會檢查自己的答案。',
      en: 'likes grids and constructions. Check which cells count as neighbors and learn to verify your own constructions.',
    },
    practice: {
      zh: '來練方格跟排列。先做一個最小的例子，看看怎樣才算合法。',
      en: 'Let’s try grids and permutations. Build the smallest example and check what makes it valid.',
    },
  },
  precision: {
    matches: uses('math'),
    advice: {
      zh: '愛考數字規律。多練數學和實作，位數、餘數這些小地方最容易掉分。',
      en: 'likes number patterns. Practice math and implementation. It’s easy to lose points on digits and remainders.',
    },
    practice: {
      zh: '練數字題時，把最小值、整除和差一點就整除的情況都算一次。',
      en: 'For number problems, try the minimum value, an exact multiple and a value just below it.',
    },
  },
  stages: {
    matches: uses('dp'),
    advice: {
      zh: '常考動態規劃。先寫小範圍的轉移，想通了再加速，後面的子題常常用得上。',
      en: 'often tests dynamic programming. Start with a slow transition for small inputs, then speed it up for later subtasks.',
    },
    practice: {
      zh: '這題練動態規劃。先在紙上填一張小表，看看哪些地方算重複了。',
      en: 'Try this DP exercise. Fill in a small table by hand and look for repeated work.',
    },
  },
  smallInputs: {
    matches: c => c.plan === 'rich',
    advice: {
      zh: '小範圍有時就值半題。多練枚舉，開場先把這些分數找出來。',
      en: 'sometimes gives half the points for small inputs. Practice enumeration and look for those groups early.',
    },
    practice: {
      zh: '先練枚舉。還沒想到滿分解，也能把小範圍的分數拿下來。',
      en: 'Practice enumeration. You can score the small inputs while you work on a full solution.',
    },
  },
  scheduling: {
    matches: uses('greedy'),
    advice: {
      zh: '喜歡貪心題。拿排班題練習，想想看按開始時間排和按結束時間排，哪一種會出錯？',
      en: 'likes greedy problems. Try scheduling by start time and by finish time. Can you find a case where one fails?',
    },
    practice: {
      zh: '來練貪心。自己生幾筆小測資，用暴力解對拍，看看排序方式選對了沒。',
      en: 'Try a greedy problem. Test your sort order against a brute-force solution on small random cases.',
    },
  },
};
