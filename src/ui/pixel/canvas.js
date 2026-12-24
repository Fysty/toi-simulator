// A tiny pixel canvas that turns into SVG. Pictures are plain code: rectangles
// and character grids. No image files, no DOM, so it also runs in Node.
export class PixelCanvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(null);
  }
  dot(x, y, c) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
    return this;
  }
  rect(x, y, w, h, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, c);
    return this;
  }
  /** Outlined box. */
  box(x, y, w, h, fill, line) {
    return this.rect(x, y, w, h, line).rect(x + 1, y + 1, w - 2, h - 2, fill);
  }
  /** Draw a grid of characters; '.' is transparent. */
  grid(x, y, rows, palette) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => ch !== '.' && this.dot(x + i, y + j, palette[ch])));
    return this;
  }
  /** One <path> per colour, one run per horizontal strip. */
  svg(cls = '', label = '') {
    const paths = new Map();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; ) {
        const c = this.px[y * this.w + x];
        let n = 1;
        while (x + n < this.w && this.px[y * this.w + x + n] === c) n++;
        if (c) paths.set(c, `${paths.get(c) ?? ''}M${x} ${y}h${n}v1h-${n}z`);
        x += n;
      }
    }
    const aria = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
    return `<svg class="px ${cls}" viewBox="0 0 ${this.w} ${this.h}" shape-rendering="crispEdges" ${aria}>${[...paths]
      .map(([c, d]) => `<path fill="${c}" d="${d}"/>`)
      .join('')}</svg>`;
  }
}
