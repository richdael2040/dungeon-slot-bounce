/** Tiny indexed pixel buffer used to author sprites (ASCII stamps + simple shapes). */
export class PixBuf {
  readonly px: string[];
  constructor(
    readonly w: number,
    readonly h: number
  ) {
    this.px = new Array(w * h).fill('.');
  }

  static ascii(rows: string[]): PixBuf {
    const w = Math.max(...rows.map((r) => r.length));
    const buf = new PixBuf(w, rows.length);
    buf.stamp(rows, 0, 0);
    return buf;
  }

  get(x: number, y: number): string {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? '.' : this.px[y * this.w + x];
  }

  set(x: number, y: number, ch: string): this {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = ch;
    return this;
  }

  stamp(rows: string[], ox: number, oy: number, flip = false): this {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== '.') this.set(ox + (flip ? row.length - 1 - x : x), oy + y, row[x]);
      }
    });
    return this;
  }

  rect(x: number, y: number, w: number, h: number, ch: string): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch);
    return this;
  }

  disc(cx: number, cy: number, rx: number, ry: number, ch: string): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, ch);
      }
    }
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, ch: string, thick = 1): this {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + ((y1 - y0) * i) / n;
      if (thick <= 1) this.set(x, y, ch);
      else this.disc(x, y, thick / 2, thick / 2, ch);
    }
    return this;
  }
}
