// The end of the game: the ending is evaluated, then waits for 看結局.
import { CONTESTS } from '../../data/contests.js';
import { evaluateEnding } from '../ending.js';

// The game is over. A staged contest whose later rounds fall after the last
// week is abandoned (no result).
export function endGame(state) {
  const s = state.roundContest;
  if (s) {
    state.roundContest = null;
    const def = CONTESTS[s.contestId];
    state.log.at(-1)?.messages.push({
      zh: `高中生活結束了，${def.zh}剩下的場次你沒有參加。`,
      en: `High school is over: you don't take part in the rest of the ${def.en}.`,
      tone: 'muted',
    });
  }
  state.ending = evaluateEnding(state);
  // The UI keeps the last week on screen until the player asks for the ending.
  state.endingSeen = false;
}

/** The player pressed 看結局: show the ending screen from now on. */
export function seeEnding(state) {
  if (state.ending) state.endingSeen = true;
}

/** Whether the ending screen is due (the player pressed 看結局). */
export const endingShown = (state) => !!state.ending && state.endingSeen === true;
