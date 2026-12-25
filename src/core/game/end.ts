// The end of the game: the ending is evaluated, then waits for 看結局.
import { evaluateEnding } from '../ending.ts';
import { contestDef } from '../region.ts';
import type { GameState } from '../types.ts';

// The game is over. A staged contest whose later rounds fall after the last
// week is abandoned (no result).
export function endGame(state: GameState) {
  const s = state.roundContest;
  if (s) {
    state.roundContest = null;
    const def = contestDef(state, s.contestId);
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
export function seeEnding(state: GameState) {
  if (state.ending) state.endingSeen = true;
}

/** Whether the ending screen is due (the player pressed 看結局). */
export const endingShown = (state: GameState) => !!state.ending && state.endingSeen === true;
