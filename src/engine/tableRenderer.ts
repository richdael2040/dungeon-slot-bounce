import { drawFx, drawLevelBox, drawOrb, fitCanvas, text } from './draw';
import { drawSprite, ENEMY_SPRITES } from './pixelSprites';
import { bossCut, canLaunch, Run } from './run';
import { BULLSEYE, bullMult, OCTAGON, PAD_INFO, PLUNGER, previewAim, TABLE_H, TABLE_W } from './table';

export interface TableUi {
  aim: { angle: number; power: number } | null;
  sacrificing: boolean;
  hoverId: string | null;
}

let floor: HTMLCanvasElement | null = null;

/** Signed distance to the octagon (positive inside). */
function edgeDist(x: number, y: number): number {
  let d = Infinity;
  for (let i = 0; i < OCTAGON.length; i++) {
    const [x0, y0] = OCTAGON[i];
    const [x1, y1] = OCTAGON[(i + 1) % OCTAGON.length];
    const len = Math.hypot(x1 - x0, y1 - y0);
    d = Math.min(d, ((x - x0) * -(y1 - y0) + (y - y0) * (x1 - x0)) / len);
  }
  return d;
}

/** Static board, plotted pixel by pixel at half size so every line stays chunky. */
function boardImage(): HTMLCanvasElement {
  if (floor) return floor;
  const c = document.createElement('canvas');
  c.width = TABLE_W / 2;
  c.height = TABLE_H / 2;
  const ctx = c.getContext('2d')!;
  const noise = (x: number, y: number) => {
    const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let py = 0; py < c.height; py++) {
    for (let px = 0; px < c.width; px++) {
      const x = px * 2 + 1;
      const y = py * 2 + 1;
      const d = edgeDist(x, y);
      if (d < -13) continue;
      let col: string;
      if (d < -11) col = '#15101c';
      else if (d < -9) col = '#e0a83a';
      else if (d < -4) col = noise(px >> 2, py >> 2) > 0.7 ? '#6a4320' : '#7d5128';
      else if (d < -2) col = '#a9762c';
      else if (d < 0) col = '#15101c';
      else {
        const tile = 44;
        const ty = Math.floor(y / tile);
        const tx = Math.floor((x + (ty % 2) * 22) / tile);
        const gx = (x + (ty % 2) * 22) % tile;
        const gy = y % tile;
        const n = noise(tx, ty);
        col = n > 0.66 ? '#34364d' : n > 0.33 ? '#2f3147' : '#2b2c41';
        if (gx < 2 || gy < 2) col = '#212235';
        else if (gx < 4 || gy < 4) col = '#3d4059';
        else if (noise(px, py) > 0.985) col = '#24253a';
        if (d < 7) col = '#1f2032';
        const r = Math.hypot(x - BULLSEYE.x, y - BULLSEYE.y);
        const [r0, r1, r2] = BULLSEYE.rings;
        if (r <= r0) col = (px + py) % 2 && r > r0 - 6 ? '#a3482e' : '#7d3327';
        else if (r <= r1) col = blend(col, '#7a4a86', 0.42);
        else if (r <= r2) col = blend(col, '#3d62a8', 0.34);
        if (Math.abs(r - r0) < 1.6) col = '#ffb02e';
        else if (Math.abs(r - r1) < 1.3) col = '#c98bff';
        else if (Math.abs(r - r2) < 1.3) col = '#5fb0ff';
        else if (r < 5) col = '#ffd23f';
      }
      ctx.fillStyle = col;
      ctx.fillRect(px, py, 1, 1);
    }
  }
  floor = c;
  return c;
}

function blend(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const c = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

export function drawTable(canvas: HTMLCanvasElement, run: Run, ui: TableUi, time: number) {
  const ctx = canvas.getContext('2d')!;
  const k = fitCanvas(canvas, TABLE_W, TABLE_H);
  const t = run.table;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, TABLE_W, TABLE_H);
  if (t.shake) ctx.translate((Math.random() - 0.5) * t.shake, (Math.random() - 0.5) * t.shake);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(boardImage(), 0, 0, TABLE_W, TABLE_H);

  const { x: bx, y: by, rings } = BULLSEYE;
  text(ctx, `x${bullMult(run.hacks)}`, bx, by, 14, '#ffd98a');
  text(ctx, 'x1.6', bx, by + rings[1] - 11, 11, '#dcb6ff');
  text(ctx, 'x1.3', bx, by + rings[2] - 11, 11, '#a8d2ff');

  for (const p of t.pads) {
    const info = PAD_INFO[p.type];
    const mx = (p.x0 + p.x1) / 2;
    const my = (p.y0 + p.y1) / 2;
    const cx = TABLE_W / 2 - mx;
    const cy = TABLE_H / 2 - my;
    const horizontal = Math.abs(p.y1 - p.y0) < 1;
    const vertical = Math.abs(p.x1 - p.x0) < 1;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#15101c';
    ctx.lineWidth = 13;
    line(ctx, p.x0, p.y0, p.x1, p.y1);
    ctx.strokeStyle = p.flash > 0.4 ? '#ffffff' : info.color;
    ctx.lineWidth = 9;
    line(ctx, p.x0, p.y0, p.x1, p.y1);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    line(ctx, p.x0, p.y0 - 2, p.x1, p.y1 - 2);
    const lx = mx + (horizontal ? 0 : Math.sign(cx) * (vertical ? 38 : 30));
    const ly = my + (vertical ? 0 : Math.sign(cy) * (horizontal ? 17 : 24));
    ctx.globalAlpha = 0.95;
    text(ctx, info.nameKo, lx, ly, 11, info.color);
    ctx.globalAlpha = 1;
  }

  for (const c of t.coins) {
    if (c.taken) continue;
    const w = Math.abs(Math.cos(time * 3 + c.x));
    ctx.fillStyle = '#15101c';
    ctx.fillRect(c.x - 7 * w - 2, c.y - 9, 14 * w + 4, 18);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(c.x - 7 * w, c.y - 7, 14 * w, 14);
    ctx.fillStyle = '#b67a16';
    ctx.fillRect(c.x - 2 * w, c.y - 4, 4 * w, 8);
  }

  if (t.statue) {
    const st = t.statue;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    circle(ctx, st.x + 3, st.y + 5, st.r + 2);
    ctx.fillStyle = '#15101c';
    circle(ctx, st.x, st.y, st.r + 2);
    ctx.fillStyle = '#4c4e63';
    circle(ctx, st.x, st.y, st.r);
    ctx.fillStyle = '#5f6179';
    circle(ctx, st.x, st.y - 3, st.r - 5);
    const spr = ENEMY_SPRITES[st.enemyId];
    const s = Math.min(2, 74 / spr.h);
    drawSprite(ctx, spr, st.x, st.y + (spr.h * s) / 2 - 4, s, { flip: true, tint: st.flash > 0.5 ? 'white' : 'stone' });
    const cut = Math.round(bossCut(run) * 100);
    text(ctx, cut ? `체력 -${cut}%` : '맞히면 약화', st.x, st.y + st.r - 8, cut ? 13 : 11, cut ? '#ffd23f' : '#d7dbe6');
  }

  for (const h of t.heroes) {
    const dim = ui.sacrificing && ui.hoverId === h.id;
    drawOrb(ctx, h, h.x, h.y, h.r, h.glow, h.flash);
    drawLevelBox(ctx, h.level, h.x - h.r * 0.72, h.y + h.r * 0.72, 14);
    if (h.ringMult > 1) text(ctx, `x${h.ringMult}`, h.x + h.r * 0.8, h.y - h.r * 0.85, h.ringMult >= 2.5 ? 16 : 12, h.ringMult >= 2.5 ? '#ff9a3d' : '#ffe9a8');
    if (dim || (ui.hoverId === h.id && !ui.aim)) {
      ctx.strokeStyle = dim ? '#ff5d5d' : '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r + 5, 0, Math.PI * 2);
      ctx.stroke();
      if (dim) text(ctx, '희생?', h.x, h.y - h.r - 14, 14, '#ff8a8a');
    }
  }
  if (ui.sacrificing) {
    ctx.fillStyle = 'rgba(140,20,20,0.16)';
    ctx.fillRect(0, 0, TABLE_W, TABLE_H);
  }

  drawPlunger(ctx, ui.aim?.power ?? 0);
  const orb = run.queue[0];
  if (orb && run.mode === 'prep' && !t.moving) {
    const pull = (ui.aim?.power ?? 0) * 12;
    const a = ui.aim?.angle ?? 0;
    if (ui.aim) {
      const { points, ghost } = previewAim(t, orb, ui.aim.angle, ui.aim.power);
      points.forEach(([x, y], i) => {
        ctx.globalAlpha = Math.max(0.25, 1 - i / 60);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
      });
      ctx.globalAlpha = 1;
      if (ghost) {
        ctx.strokeStyle = ghost.merge ? '#8dff9a' : '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(ghost.x, ghost.y, ghost.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (ghost.merge) text(ctx, '합체!', ghost.x, ghost.y - ghost.r - 12, 16, '#8dff9a');
      }
    }
    drawOrb(ctx, orb, PLUNGER.x - Math.cos(a) * pull, PLUNGER.y - Math.sin(a) * pull, 18 + (orb.level - 1) * 1.8);
    drawLevelBox(ctx, orb.level, PLUNGER.x - Math.cos(a) * pull - 14, PLUNGER.y - Math.sin(a) * pull + 14, 14);
    if (!ui.aim && canLaunch(run)) {
      const s = Math.sin(time * 5) * 4;
      text(ctx, '▶', PLUNGER.x + 36 + s, PLUNGER.y, 18, '#ffd23f');
    }
  }
  drawFx(ctx, t, (x, y) => [x, y], 2, 13);
}

function drawPlunger(ctx: CanvasRenderingContext2D, pull: number) {
  const y = PLUNGER.y;
  const back = pull * 10;
  ctx.fillStyle = '#15101c';
  ctx.fillRect(0, y - 34, 24, 68);
  ctx.fillStyle = '#b67a16';
  ctx.fillRect(2, y - 32, 20, 64);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(4, y - 30, 16, 24);
  ctx.fillRect(4, y + 6, 16, 24);
  ctx.fillStyle = '#fff1b0';
  ctx.fillRect(4, y - 30, 16, 4);
  ctx.fillStyle = '#5a6078';
  ctx.fillRect(16 - back, y - 6, 18, 12);
  ctx.fillStyle = '#c3c8d6';
  ctx.fillRect(16 - back, y - 6, 18, 4);
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}
