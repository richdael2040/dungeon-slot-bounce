import { ALL_SYMBOLS } from '../data/classes';
import { SlotSymbol } from '../types/game';
import { sound } from './audio';
import { fitCanvas, text } from './draw';
import { drawSprite, HERO_SPRITES, WILD_SPRITE } from './pixelSprites';
import { Run } from './run';

export const SLOT_W = 270;
export const SLOT_H = 186;
const CW = 50;
const CH = 56;
const OX = (SLOT_W - CW * 5) / 2;
const OY = (SLOT_H - CH * 3) / 2;

const stopAt = (col: number) => 0.45 + col * 0.17;
let lastStopped = 5;
let lastTick = 0;

const at = (i: number): SlotSymbol => ALL_SYMBOLS[((i * 7 + ((i * i) % 5)) % 8 + 8) % 8];

export function drawSlot(canvas: HTMLCanvasElement, run: Run, time: number) {
  const ctx = canvas.getContext('2d')!;
  const k = fitCanvas(canvas, SLOT_W, SLOT_H);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = '#17131f';
  ctx.fillRect(0, 0, SLOT_W, SLOT_H);

  const spin = run.spin;
  const grid = spin ? spin.result.grid : run.grid;
  const won = new Set<string>();
  if (!spin && run.lastSpin) for (const m of run.lastSpin.matches) for (const c of m.pattern.cells) won.add(`${c.row},${c.col}`);

  if (spin) {
    const stopped = [0, 1, 2, 3, 4].filter((c) => spin.t >= stopAt(c)).length;
    if (stopped > lastStopped) sound.reelStop(stopped - 1);
    lastStopped = stopped;
    if (stopped < 5 && time - lastTick > 0.07) {
      lastTick = time;
      sound.slotTick();
    }
  } else lastStopped = 0;

  for (let c = 0; c < 5; c++) {
    const x = OX + c * CW;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 1, OY, CW - 2, CH * 3);
    ctx.clip();
    const rolling = spin && spin.t < stopAt(c);
    const settle = spin && !rolling ? Math.max(0, 1 - (spin.t - stopAt(c)) / 0.14) : 0;
    const shift = rolling ? (spin.t * 1300) % CH : 0;
    const base = rolling ? Math.floor((spin.t * 1300) / CH) : 0;
    for (let r = rolling ? -1 : 0; r < 3; r++) {
      const y = OY + r * CH + shift - Math.sin(settle * Math.PI) * 9;
      const hit = won.has(`${r},${c}`);
      ctx.fillStyle = hit ? '#2f62b8' : (r + c) % 2 ? '#262134' : '#2b263c';
      ctx.fillRect(x + 2, y + 2, CW - 4, CH - 4);
      if (hit) {
        ctx.fillStyle = `rgba(150,200,255,${0.25 + 0.2 * Math.sin(time * 7)})`;
        ctx.fillRect(x + 2, y + 2, CW - 4, CH - 4);
      }
      const sym = rolling ? at(base * 3 - r + c * 11) : grid[r][c];
      const lit = rolling || hit || !run.lastSpin || !!spin;
      ctx.globalAlpha = lit ? 1 : 0.42;
      const hop = hit ? Math.abs(Math.sin(time * 6 + c * 0.5)) * 4 : 0;
      const wild = sym === 'dragon';
      drawSprite(ctx, wild ? WILD_SPRITE : HERO_SPRITES[sym], x + CW / 2, y + CH - 8 - hop, 2.4);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  // Winning lines
  if (!spin && run.lastSpin) {
    ctx.lineJoin = 'round';
    run.lastSpin.matches.forEach((m, i) => {
      const phase = (time * 1.6) % run.lastSpin!.matches.length;
      if (Math.floor(phase) !== i) return;
      const pts = m.pattern.cells.map((c) => [OX + c.col * CW + CW / 2, OY + c.row * CH + CH / 2]);
      for (const [w, col] of [[8, '#15101c'], [4, m.symbol === 'dragon' ? '#ff7ad9' : '#ffd23f']] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.beginPath();
        pts.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.stroke();
      }
    });
    const roll = run.lastSpin.pityRoll;
    if (roll) {
      ctx.fillStyle = 'rgba(15,10,24,0.55)';
      ctx.fillRect(0, SLOT_H / 2 - 26, SLOT_W, 52);
      text(ctx, `d20 → ${roll}`, SLOT_W / 2, SLOT_H / 2, 26, roll >= 15 ? '#ffd23f' : '#ffffff');
    }
  }
}
