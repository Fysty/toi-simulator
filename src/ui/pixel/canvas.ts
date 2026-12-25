// A tiny pixel canvas that turns into SVG paths. Pictures are plain code:
// rectangles and character grids. No image files, no DOM, so it also runs in
// Node; components/Pixel.tsx puts them on the page.

/** A finished picture. */
export interface Picture {
  w: number;
  h: number;
  /** [fill, d] of every path. */
  paths: [fill: string, d: string][];
  /** Text for screen readers; '' = decoration. */
  label: string;
}

export class PixelCanvas {
  readonly w: number;
  readonly h: number;
  private px: (string | null)[];
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.px = new Array<string | null>(w * h).fill(null);
  }
  dot(x: number, y: number, c: string) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
    return this;
  }
  rect(x: number, y: number, w: number, h: number, c: string) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, c);
    return this;
  }
  /** Outlined box. */
  box(x: number, y: number, w: number, h: number, fill: string, line: string) {
    return this.rect(x, y, w, h, line).rect(x + 1, y + 1, w - 2, h - 2, fill);
  }
  /** Draw a grid of characters; '.' is transparent. */
  grid(x: number, y: number, rows: string[], palette: Record<string, string>) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch !== '.') this.dot(x + i, y + j, palette[ch]);
    }));
    return this;
  }
  /** One path per colour, one run per horizontal strip. */
  picture(label = ''): Picture {
    const paths = new Map<string, string>();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; ) {
        const c = this.px[y * this.w + x];
        let n = 1;
        while (x + n < this.w && this.px[y * this.w + x + n] === c) n++;
        if (c) paths.set(c, `${paths.get(c) ?? ''}M${x} ${y}h${n}v1h-${n}z`);
        x += n;
      }
    }
    return { w: this.w, h: this.h, paths: [...paths], label };
  }
}
