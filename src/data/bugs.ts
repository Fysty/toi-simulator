// Why a "correct idea" still got WA/RE/TLE. Collected from contestants'
// write-ups (see DESIGN.md §8) plus classic CP folklore.
import type { Text } from '../core/types.ts';
export const BUG_REASONS: Text[] = [
  { zh: '忘記開 long long', en: 'forgot long long' },
  { zh: '沒刪 debug 輸出', en: 'left debug output in' },
  { zh: '傳錯 code 了', en: 'submitted the wrong file' },
  { zh: 'sort 忘記加 greater<>()', en: 'forgot greater<>() in sort' },
  { zh: '沒處理 n = 1 的邊界', en: 'missed the n = 1 edge case' },
  { zh: '多筆測資沒清空陣列', en: "didn't reset arrays between test cases" },
  { zh: '陣列開太小，RE', en: 'array too small, runtime error' },
  { zh: '線段樹 MLE', en: 'segment tree hit MLE' },
  { zh: '遞迴太深 stack overflow', en: 'recursion too deep, stack overflow' },
  { zh: '把子任務 2 的作法直接套到子任務 3，詢問次數爆了', en: 'reused the subtask-2 method on subtask 3 and blew the query limit' },
  { zh: '題目看錯了', en: 'misread the problem' },
  { zh: '暴力解自己就寫錯，對拍才發現', en: 'the brute force itself was wrong; only stress-testing caught it' },
];
