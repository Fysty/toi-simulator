# Sources · 參考資料

Blog posts and articles the game's design draws on. They were written by real
people and are used for texture and patterns only: every character in the game
is fictional. What each source contributed is in [DESIGN.md §8](DESIGN.md#8-research-notes-contestants-write-ups-心得文).

Where these disagree with first-hand notes from the project's author (problem
counts, camp format), the author's notes win.

## School contest banks

The game uses original titles, restrictions, scores, times and small cases.
These examples informed the choice of problem families. The sample varies
by region and year, so the styles are game design choices. The locations
below identify the sources. Any home region can draw any of these styles
in a new career. The game keeps its existing lengths, quotas and rules.

| Source contest | Reference and design choice |
|---|---|
| 臺北 | The [2019 paper](https://sorahisa-rank.github.io/nhspc-reg/tpe2019/problems.pdf) gives separate credit for special conditions and small inputs. The game lets you combine independent partial solutions. |
| 新北 | Strings, state changes and formatting draw on the 2022 板中 practice papers from the [morning](https://sorahisa-rank.github.io/nhspc-reg/ntpe2022-sim/problems-1.pdf) and [afternoon](https://sorahisa-rank.github.io/nhspc-reg/ntpe2022-sim/problems-2.pdf) sessions. These are mock papers. |
| 桃竹苗 | [北二區 problem index](https://yuihuang.com/nhspc-hsinchu/) includes number representations and geometry. Some observations lead to short implementations. |
| 中投 | Tree distances and timed events draw on the [2019 Taichung afternoon paper](https://cs.cysh.cy.edu.tw/competition_problem_set/%E5%8F%B0%E4%B8%AD108_%E4%B8%8B%E5%8D%88.pdf). |
| 高雄 | The [Kaohsiung problem index](https://yuihuang.com/nhspc-kaoxiong/) includes square puzzles and cell simulations. The game mixes grid search with constructive tasks. |
| 彰雲嘉 | Short implementations and numerical details draw on the [2019 morning paper](https://cs.cysh.cy.edu.tw/competition_problem_set/%E5%BD%B0%E9%9B%B2%E5%98%89108_%E4%B8%8A%E5%8D%88.pdf). |
| 臺南 | A [2023 fourth-region account](https://yudong-0222.github.io/post/NHSPC112) mentions prefix sums and DP. The game rewards extending a smaller solution. |
| 東區 | A single [2014 account](https://www.ptt.cc/bbs/SENIORHIGH/M.1416044879.A.CCF.html) describes arrays and enumeration. The generous small-input scores are an extrapolation. |
| 高屏 | The [regional guide](https://hackmd.io/@aacp/115nhspc_info) describes the format. Sorting, intervals and route planning are a fictional mix due to limited problem evidence. |
| NHSPC | The official [2024](https://nhspc2024.twpca.org/editorial/editorial) and [2025](https://nhspc2025.twpca.org/editorial/editorial) editorials illustrate progression from special cases to mixed techniques. The bank includes quick openers, independent special cases and reusable intermediate solutions. |

## Rank comparisons

For NHSPC, take places 3, 10 and 20 in the nine-task finals from
[2020](https://sorahisa-rank.github.io/nhspc-fin/2020/ranking/),
[2021](https://sorahisa-rank.github.io/nhspc-fin/2021/ranking/),
[2022](https://sorahisa-rank.github.io/nhspc-fin/2022/ranking/),
[2023](https://sorahisa-rank.github.io/nhspc-fin/2023/ranking/),
[2024](https://sorahisa-rank.github.io/nhspc-fin/2024/ranking/) and
[2025](https://sorahisa-rank.github.io/nhspc-fin/2025/ranking/).
For the TOI preliminary round, compare the score at the game's 24th
place in [2019](https://sorahisa-rank.github.io/oi-toi/2019/ranking/),
[2020](https://sorahisa-rank.github.io/oi-toi/2020/ranking/),
[2021](https://sorahisa-rank.github.io/oi-toi/2021/ranking/),
[2022](https://sorahisa-rank.github.io/oi-toi/2022/ranking/),
[2023](https://sorahisa-rank.github.io/oi-toi/2023/ranking/),
[2024](https://sorahisa-rank.github.io/oi-toi/2024/ranking/),
[2025](https://sorahisa-rank.github.io/oi-toi/2025/ranking/) and
[2026](https://sorahisa-rank.github.io/oi-toi/2026/ranking/).
These are archived scoreboards. Actual admission counts vary by year.

## APIO

The game draws new problems each year. The examples below informed the
number of subtasks, the use of special cases and the variation in medal
cutoffs. The host and committee preferences are independent game draws.
Under the [2025 rules](https://apio2025.uz/rules), a delegation's top six
and anyone tied with sixth can receive medals. A career uses the same
stage-two cohort to check this for Taiwan. The international cutoffs
still come from 300 simulated opponents. A standalone paper has no cohort.

| Year | Reference |
|---|---|
| 2020 | The [scientific report](https://apio2020.toki.id/assets/report_scientific.pdf) records 18 perfect scores and a gold cutoff of 266. |
| 2021 | The [tasks](https://github.com/ia-toki/apio-2021) have 8, 7 and 7 subtasks. The [results](https://raw.githubusercontent.com/ia-toki/apio-2021-web/master/results.tsv) show many entrants earning the same small partial score. |
| 2025 | The [tasks](https://github.com/apio2025/apio2025_tasks) and [ranking](https://apio2025.uz/ranking) show how a large final group can split the field. |
| 2026 | The [tasks](https://github.com/apio2026/apio-2026) mix size and shape restrictions. The lowest gold score on the [ranking](https://www.apio2026.ntnu.tw/ranking) was 151.43. |

## IOI

The bank uses original titles and constraints. The annual mix and
difficulty thresholds are game parameters. The [2023 GA minutes](https://ioinformatics.org/files/ioi2023minutes.pdf#page=8)
discuss access to the first few points and the cost of reading a complex task.
The [2024 Message](https://ioinformatics.org/files/ioi2024problem2.pdf),
[2025 Triple Peaks](https://ioinformatics.org/files/ioi2025problem2.pdf)
and [2026 Monuments](https://ioinformatics.org/files/ioi2026problem2.pdf)
illustrate communication limits, output-only scoring and fine-grained
partial credit. The simulator uses discrete score groups.

Official medal lines and task-level results provide two checks on the
balance. The last column counts ranked gold, silver and bronze winners
who scored below 100 on all six tasks, excluding unranked guests.

| IOI | Gold | Silver | Bronze | Medallists without a full solve |
|---|---:|---:|---:|---:|
| [2021](https://stats.ioinformatics.org/olympiads/2021) | 373 | 289 | 203 | [2 / 173](https://stats.ioinformatics.org/results/2021) |
| [2022](https://stats.ioinformatics.org/olympiads/2022) | 415.99 | 257.80 | 147 | [108 / 176](https://stats.ioinformatics.org/results/2022) |
| [2023](https://stats.ioinformatics.org/olympiads/2023) | 333.5 | 230 | 153 | [142 / 178](https://stats.ioinformatics.org/results/2023) |
| [2024](https://stats.ioinformatics.org/olympiads/2024) | 359.71 | 289.31 | 216.97 | [37 / 186](https://stats.ioinformatics.org/results/2024) |
| [2025](https://stats.ioinformatics.org/olympiads/2025) | 438.30 | 338.01 | 252 | [103 / 165](https://stats.ioinformatics.org/results/2025) |
| [2026](https://stats.ioinformatics.org/olympiads/2026) | 361.12 | 303.28 | 228.80 | [9 / 187](https://stats.ioinformatics.org/results/2026) |

## Contestants' write-ups (心得文)

### 蛋餅的競程隨筆

One contestant's whole arc, from NPSC in 國中 to IOI gold to ICPC.

| Post | Topic |
|---|---|
| [TOI-1!](https://omeletwithoutegg.github.io/2020/04/30/TOI-1/) | TOI 2020 一階 |
| [TOI-2!](https://omeletwithoutegg.github.io/2020/05/07/TOI-2/) | TOI 2020 二階 |
| [IOICamp 2020](https://omeletwithoutegg.github.io/2020/01/25/IOICamp-2020/) | Winter camp |
| [IOICamp 2021](https://omeletwithoutegg.github.io/2021/02/06/IOICamp-2021/) | Winter camp |
| [after IOI 2020](https://omeletwithoutegg.github.io/2020/10/06/after-IOI/) | IOI 2020, 國培 |
| [IOI2021](https://omeletwithoutegg.github.io/2021/07/01/IOI2021/) | IOI 2021 |
| [科學班三年](https://omeletwithoutegg.github.io/2021/08/13/ckcos-10th/) | Three years in 科學班 |
| [Farewell NPSC](https://omeletwithoutegg.github.io/2025/07/14/farewell-npsc/) | The end of NPSC |

Blog home: <https://omeletwithoutegg.github.io/>

### wiwiho.me (read 2026-12-25)

One contestant's contest diaries over 高一 to 高三: 北市賽 twice, NHSPC twice
plus its mock, NPSC, APIO three times, IOI twice. Events in
`src/data/blogEvents.ts` cite these posts.

| Post | Topic |
|---|---|
| [臺北市資訊學科能力競賽 2020](https://wiwiho.me/2020/11/15/thspc2020/) | 區賽: codebook allowed, mid-contest statement fixes, a tiebreak by submission count |
| [臺北市資訊學科能力競賽 2021](https://wiwiho.me/2021/11/18/thspc2021/) | 區賽: 6 problems incl. output-only, chasing full solutions over partial points |
| [全國賽模擬賽 2020](https://wiwiho.me/2020/12/15/nhspc-pre2020/) | The NHSPC mock (模擬賽) days before the final, 5 h, 8 problems |
| [全國資訊學科能力競賽 2020](https://wiwiho.me/2020/12/20/nhspc2020/) | NHSPC: 9 problems, guesthouse for out-of-town contestants, 4th place, a comeback year |
| [2021 全國賽](https://wiwiho.me/2021/12/19/nhspc2021/) | NHSPC: 9 problems, 5 h, pens only, sign-out sheet for breaks, avoiding classic-looking problems |
| [NPSC 2021](https://wiwiho.me/2021/11/21/npsc2021/) | A team contest: splitting the reading order, misleading scoreboard |
| [APIO 2020](https://wiwiho.me/2020/10/08/apio2020/) | Online APIO in 高一, 5 h × 3 problems, a year's rating climb |
| [APIO 2021](https://wiwiho.me/2021/05/27/apio2021/) | Online APIO, jammed judge queue, APIO's weight in the selection |
| [APIO 2022](https://wiwiho.me/2022/06/02/apio2022/) | On-site APIO with your own laptop (forgot the charger), 1st in Taiwan |
| [IOI 2021](https://wiwiho.me/2021/07/01/ioi2021/) | Online IOI from test sites, 國培 cancelled, silver one subtask short of gold |
| [IOI 2022](https://wiwiho.me/2022/09/13/ioi2022/) | IOI in 高三: no phones, no live scoreboard, getting stuck on a misread problem, gold |

Blog home: <https://wiwiho.me/>

### Other write-ups

| Post | Topic |
|---|---|
| [2021 TOI 心得](https://hackmd.io/@LittlePants/SyYgZ5aVO) (HackMD) | TOI 2021 camps |
| [2022 TOI 2 模 心得](https://littlecube8152.github.io/posts/toi-2022-2nd-mock/) (LittleCube) | TOI 2022 二模 |
| [2022 NHSPC 全國賽 + 模擬賽](https://littlecube8152.github.io/posts/nhspc-2022-final/) (LittleCube) | NHSPC 2022 |
| [2019 NHSPC 全國模擬賽心得](https://hackmd.io/@SorahISA/rJsdmBsTB) (HackMD) | NHSPC 2019 mock |
| [114 特選心得總彙整](https://youtong0826.github.io/%E7%89%B9%E6%AE%8A%E9%81%B8%E6%89%8D-exp/index.html) | 特殊選才 admissions |

## Guides and news

| Source | Topic |
|---|---|
| [國際資訊奧林匹亞競賽國家代表隊遴選作業要點](https://tpmso.k12ea.gov.tw/toi/index.php/ioi/) (TOI, revised 2026-11-13, PDF) | Official selection rules: 選訓營 size, 複選 = 一階 mocks 80% + 平時 20%, 決選 = 複選 40% + 二階 60% (mocks 75%, 平時 15%, APIO 10%) |
| [資奧完整指南: 選訓流程、資格與升學 (2026)](https://aacpschool.com/guide/toi-guide/) | Selection pipeline and entry rules. A commercial site; its numbers are treated as secondary. |
| [IOI 2026 1金2銀1榮譽獎](https://news.ltn.com.tw/news/life/breakingnews/5541501) (自由時報) | IOI 2026 results |
| [IOI 2026](https://www.educatorfocus.com.tw/News/Detail/0E8913938AF06A4B) (教育人傳媒) | IOI 2026 results |
| [IOI 2022 2金2銀](https://tbotaiwan.com/ioi-2022/) (TBO) | IOI 2022 results |

## Found but not read yet

These couldn't be fetched (server down, blocked, or DNS failure) or haven't
been read yet. They didn't shape the game.

* [TOI2019 選訓營心得](https://blog.tommydong.live/2019/03/31/TOI2019-選訓營心得/)
* [TOI 2019 入營考](http://blog.tommydong.live/2019/03/09/TOI-2019-PRE/)
* [2016 TOI 第二週心得](https://chino.taipei/diary-2016-0330TOI選訓營第二個禮拜心得/)
* [iThome 『資奧』IOI](https://ithelp.ithome.com.tw/articles/10290239)
* [中時 2016 金牌專訪](https://magazine.chinatimes.com/gfamily/20180213002635-300404)
* [ICPC WF Luxor](https://omeletwithoutegg.github.io/2024/04/25/icpc-wf-luxor/) and [ICPC Korea Regional 2024](https://omeletwithoutegg.github.io/2024/11/22/icpc-korea-regional-2024/) (蛋餅), for a possible 大學 act
