// The window: what is always there, and what moves outside.
import { PixelCanvas, type Picture } from './canvas.ts';
import { K, WHITE } from './parts.ts';

export type Weather = 'sunny' | 'cloudy' | 'leaves' | 'rain' | 'typhoon';
/** The glass of a window on a scene. */
export interface Sky {
  x: number;
  y: number;
  w: number;
  h: number;
  weather: Weather;
}

export function weatherOf(week: number, month: number, typhoon: boolean): Weather {
  if (typhoon) return 'typhoon';
  if (month === 12 || month <= 2) return 'cloudy';
  if (month === 10 || month === 11) return 'leaves';
  return (month === 5 || month === 6) && week % 2 ? 'rain' : 'sunny'; // 梅雨
}

const AIR: Record<Weather, string> = { sunny: '#a9d4e8', cloudy: '#b9c9d2', leaves: '#a9d4e8', rain: '#93a9b5', typhoon: '#6d7f8a' };

/** The window without what moves; view: rooftops from home, or the school's sports field. */
export function drawWindow(c: PixelCanvas, x: number, y: number, w: number, h: number, weather: Weather, view: 'home' | 'school', summer = false): Sky {
  c.box(x, y, w, h, summer && weather === 'sunny' ? '#8ecdec' : AIR[weather], K);
  if (weather === 'sunny' || weather === 'leaves') c.rect(x + w - 8, y + 3, 4, 4, '#f7d56b');
  if (view === 'home') {
    // rooftops with a water tower, seen from a Taiwanese apartment
    c.rect(x + 1, y + h - 7, 9, 6, '#7f9a94').rect(x + 10, y + h - 5, w - 11, 4, '#98aca4').rect(x + 14, y + h - 9, 4, 4, '#c4cfcf').rect(x + 3, y + h - 5, 2, 2, '#f7d56b');
  } else {
    // grass, the running track, and a basketball hoop
    c.rect(x + 1, y + h - 8, w - 2, 3, '#8fb27a').rect(x + 1, y + h - 5, w - 2, 4, '#c9785c').rect(x + 1, y + h - 3, w - 2, 1, '#e8b7a0');
    c.rect(x + 6, y + h - 13, 1, 8, '#6f7e80').rect(x + 4, y + h - 15, 5, 4, '#b57f2c').rect(x + 5, y + h - 12, 3, 1, '#cf4b42');
  }
  return { x, y, w, h, weather };
}

export const SKY_FRAME_MS = 400;
/** What moves outside, frame by frame, with the window bars over it. */
export function skyPicture({ w, h, weather }: Sky, frame: number): Picture {
  const c = new PixelCanvas(w, h);
  const [iw, ih] = [w - 2, h - 2];
  // Stay on the glass: things come in on one side and leave on the other.
  const put = (x: number, y: number, colour: string, bottom = ih) => {
    if (x >= 0 && x < iw && y >= 0 && y < bottom) c.dot(x + 1, y + 1, colour);
  };
  const wrap = (n: number, size: number) => ((n % size) + size) % size;
  const cloud = (start: number, y: number, slow: number, colour: string) => {
    const x = wrap(start + Math.floor(frame / slow), iw + 12) - 10;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) put(x + i, y + 1 + j, colour, ih - 8);
    for (let i = 2; i < 6; i++) put(x + i, y, colour, ih - 8);
  };
  if (weather === 'rain' || weather === 'typhoon') {
    const storm = weather === 'typhoon';
    cloud(4, 0, 3, storm ? '#56656f' : '#7b8f9a');
    cloud(26, 1, 2, storm ? '#56656f' : '#7b8f9a');
    for (let i = 0; i < (storm ? 16 : 10); i++) {
      const y = wrap(i * 7 + frame * 3, ih);
      const x = wrap(i * 11 - (storm ? y + frame : 0), iw);
      put(x, y, WHITE);
      put(storm ? x - 1 : x, y + 1, '#d6e3ea');
    }
  } else {
    const colour = weather === 'cloudy' ? '#dfe7ea' : WHITE;
    cloud(12, 2, 5, colour);
    if (weather !== 'leaves') cloud(33, 5, 8, colour);
    else for (let i = 0; i < 4; i++) {
      const y = wrap(i * 6 + Math.floor(frame / 2), ih + 4);
      put(wrap(i * 9 + 3 + Math.floor(frame / 3) + (Math.floor((frame + i) / 2) % 2), iw), y, i % 2 ? '#df8a3c' : '#cf4b42');
    }
  }
  if (weather === 'typhoon') for (let i = 3; i < h - 3; i++) c.dot(i, i, '#e9d9a6').dot(h - i, i, '#e9d9a6'); // tape on the glass
  c.rect(Math.floor(w / 2), 0, 1, h, K);
  return c.picture();
}
