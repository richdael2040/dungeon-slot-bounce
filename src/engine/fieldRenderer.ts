import { ENEMIES, enemyFormation, getRegion } from '../data/waves';
import { RegionDef } from '../types/game';
import { Battle, heroFormation, Unit } from './battle';
import { drawFx, drawLevelBox, fitCanvas, heroBonus, text } from './draw';
import { bake, drawSprite, ENEMY_SPRITES, HERO_SPRITES, heroSpriteOpts, NPC_SPRITES } from './pixelSprites';
import { Run } from './run';

export const FIELD_W = 1280;
export const FIELD_H = 600;
export const PREP_H = 276;

/** Spots (field units) the clickable camp NPCs stand on. */
export const NPC_POS = { trainer: { x: 30, y: 14 }, shop: { x: 30, y: 66 }, scout: { x: 290, y: 30 } };

export interface Camera {
  x: number; // left edge, field units
  s: number; // px per unit
  horizon: number; // px
  depth: number; // px per depth unit
  zoomTarget: number;
}

const PREP: Omit<Camera, 'zoomTarget'> = { x: 0, s: 2, horizon: 98, depth: 1.62 };
export const createCamera = (): Camera => ({ ...PREP, zoomTarget: 4 });

function moveCamera(cam: Camera, run: Run, dt: number) {
  let goal: Omit<Camera, 'zoomTarget'> = PREP;
  const b = run.battle;
  if (run.mode === 'battle' && b) {
    const heroes = b.units.filter((u) => u.side === 'hero' && u.alive);
    const foes = b.units.filter((u) => u.side === 'enemy' && u.alive && u.awake);
    const front = heroes.length ? heroes.reduce((s, u) => s + u.x, 0) / heroes.length : cam.x + 100;
    const near = foes.filter((f) => f.x - front < 230);
    const lo = Math.min(front - 50, ...heroes.map((h) => Math.max(h.x, front - 90)));
    const hi = Math.max(front + 95, ...near.map((f) => f.x + f.r));
    const span = hi - lo + 60;
    cam.zoomTarget = span > 400 ? 3 : span < 330 ? 4 : cam.zoomTarget;
    const s = cam.zoomTarget;
    goal = { x: (lo + hi) / 2 - FIELD_W / s / 2, s, horizon: 176, depth: 3.7 };
  }
  const f = 1 - Math.pow(0.025, dt);
  cam.x += (goal.x - cam.x) * f;
  cam.s += (goal.s - cam.s) * f;
  if (Math.abs(goal.s - cam.s) < 0.01) cam.s = goal.s;
  cam.horizon += (goal.horizon - cam.horizon) * f;
  cam.depth += (goal.depth - cam.depth) * f;
}

export function drawField(canvas: HTMLCanvasElement, run: Run, cam: Camera, dt: number, time: number) {
  moveCamera(cam, run, dt);
  const ctx = canvas.getContext('2d')!;
  const k = fitCanvas(canvas, FIELD_W, FIELD_H);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const shake = run.battle ? run.battle.shake : 0;
  ctx.translate(shake ? (Math.random() - 0.5) * shake * 1.6 : 0, shake ? (Math.random() - 0.5) * shake * 1.6 : 0);
  const region = getRegion(run.wave);
  const visible = run.mode === 'battle' ? FIELD_H : Math.max(PREP_H, Math.min(FIELD_H, PREP_H + (cam.s - 2) * 220));
  drawBackdrop(ctx, region, cam, visible, time);

  const sx = (x: number) => (x - cam.x) * cam.s;
  const sy = (y: number) => cam.horizon + 14 + y * cam.depth;

  if (run.mode === 'battle' && run.battle) drawBattle(ctx, run.battle, cam, sx, sy, time);
  else drawCamp(ctx, run, cam, sx, sy, time);
}

// -------------------------------------------------------------- backdrop

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

function drawBackdrop(ctx: CanvasRenderingContext2D, r: RegionDef, cam: Camera, h: number, time: number) {
  const px = Math.max(2, Math.round(cam.s));
  const hz = Math.round(cam.horizon);
  // Sky: stepped bands with a dithered seam
  const BANDS = 5;
  for (let i = 0; i < BANDS; i++) {
    ctx.fillStyle = mix(r.sky[0], r.sky[1], i / (BANDS - 1));
    const y0 = Math.round((hz * i) / BANDS);
    ctx.fillRect(-20, y0 - 1, FIELD_W + 40, Math.ceil(hz / BANDS) + 2);
    if (i > 0) for (let x = (i % 2) * px * 2; x < FIELD_W; x += px * 4) ctx.fillRect(x, y0 - px * 2, px * 2, px);
  }
  const dark = r.id >= 4;
  if (dark) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 46; i++) {
      ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(time * 1.3 + i));
      ctx.fillRect(Math.round(hash(i) * FIELD_W), Math.round(hash(i + 90) * hz * 0.8), px, px);
    }
    ctx.globalAlpha = 1;
  } else {
    // drifting pixel clouds
    for (let i = 0; i < 6; i++) {
      const w = FIELD_W + 260;
      const x = ((((hash(i) * w + time * (3 + i) - cam.x * 0.3) % w) + w) % w) - 130;
      const y = 14 + hash(i + 7) * hz * 0.5;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      const u = px * 3;
      ctx.fillRect(Math.round(x), Math.round(y), u * 9, u);
      ctx.fillRect(Math.round(x + u * 2), Math.round(y - u), u * 5, u);
      ctx.fillRect(Math.round(x + u), Math.round(y + u), u * 6, u);
    }
  }
  // Hills, two parallax layers of stepped silhouettes
  for (const [layer, amp, par] of [[0, 0.34, 0.15], [1, 0.2, 0.32]] as const) {
    ctx.fillStyle = layer ? r.hill : mix(r.hill, r.sky[1], 0.45);
    const off = cam.x * cam.s * par;
    const step = px * 3;
    for (let x = -step; x < FIELD_W + step; x += step) {
      const wx = Math.floor((x + off) / step) * step * (2 / cam.s);
      const n =
        0.55 + 0.3 * Math.sin(wx * 0.011 + layer * 2) + 0.18 * Math.sin(wx * 0.027 + layer * 5) + (r.id === 4 ? 0.2 * Math.abs(Math.sin(wx * 0.05)) : 0);
      const hh = Math.round((hz * amp * n) / px) * px;
      ctx.fillRect(Math.round(x - (((off % step) + step) % step)), hz - hh, step + 1, hh + 2);
    }
  }
  // Ground
  ctx.fillStyle = r.ground[0];
  ctx.fillRect(-20, hz, FIELD_W + 40, h - hz + 20);
  ctx.fillStyle = mix(r.ground[0], '#ffffff', 0.25);
  ctx.fillRect(-20, hz, FIELD_W + 40, px);
  ctx.fillStyle = r.ground[1];
  for (let i = 0; i < 5; i++) {
    const y = hz + ((h - hz) * (i + 0.6)) / 5;
    const off = (((cam.x * cam.s) % (px * 12)) + px * 12) % (px * 12);
    for (let x = -px * 12 + (i % 2) * px * 6 - off; x < FIELD_W + px * 12; x += px * 12) ctx.fillRect(Math.round(x), Math.round(y), px * 5, px);
  }
  // Tufts / pebbles anchored in the world
  const first = Math.floor(cam.x / 17) - 1;
  const last = Math.ceil((cam.x + FIELD_W / cam.s) / 17) + 1;
  for (let i = first; i <= last; i++) {
    const x = Math.round((i * 17 + hash(i) * 14 - cam.x) * cam.s);
    const y = Math.round(cam.horizon + 14 + hash(i + 500) * 96 * cam.depth);
    ctx.fillStyle = r.tuft;
    const v = hash(i + 900);
    if (v < 0.6) {
      ctx.fillRect(x, y, px, px * 2);
      ctx.fillRect(x + px * 2, y - px, px, px * 3);
      ctx.fillRect(x + px * 4, y, px, px * 2);
    } else if (v < 0.8) ctx.fillRect(x, y, px * 3, px * 2);
    else {
      ctx.fillStyle = r.id === 1 ? '#fff6b0' : r.tuft;
      ctx.fillRect(x, y, px, px);
      ctx.fillRect(x + px * 2, y, px, px);
      ctx.fillRect(x + px, y - px, px, px);
      ctx.fillRect(x + px, y + px, px, px);
    }
  }
}

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const c = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
  ctx.fillStyle = 'rgba(10,6,20,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
}

// -------------------------------------------------------------- camp (prep)

type Pos = (v: number) => number;

function drawCamp(ctx: CanvasRenderingContext2D, run: Run, cam: Camera, sx: Pos, sy: Pos, time: number) {
  const s = cam.s;
  const items: { y: number; draw: () => void }[] = [];
  const npc = (key: keyof typeof NPC_POS) => {
    const p = NPC_POS[key];
    items.push({
      y: p.y,
      draw: () => {
        shadow(ctx, sx(p.x), sy(p.y), 7 * s);
        drawSprite(ctx, NPC_SPRITES[key], sx(p.x), sy(p.y) + (Math.sin(time * 2.4 + p.x) > 0.3 ? -s * 0.5 : 0), s);
      },
    });
  };
  npc('trainer');
  npc('shop');
  npc('scout');

  const pos = heroFormation(run.table.heroes);
  for (const h of run.table.heroes) {
    const p = pos.get(h.id)!;
    items.push({
      y: p.y,
      draw: () => {
        const x = sx(p.x);
        const y = sy(p.y);
        const fly = h.classId === 'dragon' ? 4 * s + Math.sin(time * 3) * 2 : 0;
        const bob = Math.sin(time * 4 + p.x) > 0.4 ? s * 0.5 : 0;
        shadow(ctx, x, y, (h.classId === 'dragon' ? 13 : 7) * s);
        if (h.glow > 0) {
          ctx.fillStyle = '#ffe9a8';
          ctx.globalAlpha = h.glow * 0.6;
          ctx.fillRect(x - 9 * s, 0, 18 * s, y);
          ctx.globalAlpha = 1;
        }
        drawSprite(ctx, HERO_SPRITES[h.classId], x, y - fly - bob, s, {
          ...heroSpriteOpts(h.classId, h.level, h.adv),
          tint: h.flash > 0.5 ? 'white' : undefined,
        });
      },
    });
  }

  // The coming wave waits on the right, exactly where the fight will find it.
  const cut = run.table.statue ? run.table.statue.hits : 0;
  for (const e of enemyFormation(run.wave)) {
    const def = ENEMIES[e.typeId];
    const spr = ENEMY_SPRITES[e.typeId];
    const x = sx(e.x);
    items.push({
      y: e.y,
      draw: () => {
        const y = sy(e.y) - (def.flying ? 5 * s + Math.sin(time * 3 + e.x) * 3 : 0);
        shadow(ctx, x, sy(e.y), def.r * 1.15 * s);
        drawSprite(ctx, spr, x, y + (Math.sin(time * 3.4 + e.x * 2) > 0.5 ? -s * 0.5 : 0), s, { flip: true });
        if (def.boss) {
          text(ctx, def.nameKo, x, y - spr.h * s - 12, 14, '#ff8a8a');
          if (cut) text(ctx, `체력 -${Math.min(30, cut * 2)}%`, x, y + 14, 12, '#ffd23f');
        }
      },
    });
  }
  items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());
  // Labels go on top so a hero in the next row never covers them; gold = resting on the bullseye.
  for (const h of run.table.heroes) {
    const p = pos.get(h.id)!;
    const bonus = heroBonus(h);
    drawLevelBox(ctx, h.level, sx(p.x) - 9, sy(p.y) + 9, 13);
    text(ctx, `+${bonus}`, sx(p.x) + 1, sy(p.y) + 10, 12, h.ringMult > 1 ? '#ffd23f' : bonus > 0 ? '#8dff9a' : '#d7dbe6', 'left');
  }
}

// -------------------------------------------------------------- battle

function drawBattle(ctx: CanvasRenderingContext2D, b: Battle, cam: Camera, sx: Pos, sy: Pos, time: number) {
  const s = cam.s;
  for (const m of b.meteors) {
    // landing marker
    ctx.strokeStyle = '#ff8a2f';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.ellipse(sx(m.x), sy(m.y), m.aoe * s, m.aoe * s * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const drawn = [...b.units].filter((u) => u.alive || u.deadT < 0.7).sort((p, q) => p.y - q.y);
  for (const u of drawn) drawUnit(ctx, u, s, sx(u.x), sy(u.y), time);
  for (const u of drawn) if (u.alive) drawBars(ctx, u, sx(u.x), sy(u.y));

  for (const shot of b.shots) {
    const x = sx(shot.x);
    const y = sy(shot.y);
    const a = Math.atan2(sy(shot.ty) - y, sx(shot.tx) - x);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = shot.color;
    if (shot.kind === 'arrow' || shot.kind === 'bolt') {
      ctx.rotate(a);
      ctx.fillStyle = '#15101c';
      ctx.fillRect(-7 * s, -s, 11 * s, 2 * s);
      ctx.fillStyle = shot.kind === 'arrow' ? '#e8dfc4' : shot.color;
      ctx.fillRect(-6 * s, -s / 2, 9 * s, s);
      ctx.fillStyle = shot.crit ? '#ffd23f' : '#ffffff';
      ctx.fillRect(2 * s, -s, 2 * s, 2 * s);
    } else if (shot.kind === 'ray') {
      ctx.rotate(a);
      ctx.fillRect(-12 * s, -s, 16 * s, 2 * s);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8 * s, -s / 2, 12 * s, s);
    } else if (shot.kind === 'note') {
      ctx.fillStyle = '#15101c';
      ctx.fillRect(-3 * s, -5 * s, 7 * s, 9 * s);
      ctx.fillStyle = shot.color;
      ctx.fillRect(-2 * s, s, 3 * s, 2 * s);
      ctx.fillRect(0, -4 * s, s, 6 * s);
      ctx.fillRect(0, -4 * s, 3 * s, s);
    } else {
      const big = shot.kind === 'breath' ? 6 : shot.kind === 'fireball' ? 4.5 : 3;
      const core = shot.kind === 'holy' ? ['#ffd23f', '#fffbe0'] : ['#ff6a2f', '#ffe27a'];
      const pulse = 1 + 0.15 * Math.sin(time * 30);
      ctx.fillStyle = core[0];
      ctx.beginPath();
      ctx.arc(0, 0, big * s * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = core[1];
      ctx.beginPath();
      ctx.arc(0, 0, big * s * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const m of b.meteors) {
    const f = Math.max(0, m.t / 0.55);
    const x = sx(m.x) - f * 210;
    const y = sy(m.y) - f * 430;
    ctx.fillStyle = '#ff6a2f';
    for (let i = 1; i < 7; i++) {
      ctx.globalAlpha = 0.5 - i * 0.07;
      ctx.beginPath();
      ctx.arc(x - i * 11, y - i * 22, (10 - i) * s * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#5c1f12';
    ctx.beginPath();
    ctx.arc(x, y, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(x + s * 2, y + s * 2, 6 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const beam of b.beams) {
    const t = beam.life / beam.maxLife;
    ctx.globalAlpha = 1 - t;
    for (const [w, c] of [[5, beam.color], [2, '#ffffff']] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w * (s / 3);
      ctx.beginPath();
      beam.pts.forEach(([x, y], i) => {
        const j = i && i < beam.pts.length - 1 ? (Math.random() - 0.5) * 12 : 0;
        if (i === 0) ctx.moveTo(sx(x), sy(y));
        else ctx.lineTo(sx(x) + j, sy(y));
      });
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  drawFx(ctx, b, (x, y) => [sx(x), sy(y)], s, 16);
}

function drawUnit(ctx: CanvasRenderingContext2D, u: Unit, s: number, x: number, y: number, time: number) {
  const hero = u.side === 'hero';
  const spr = hero ? HERO_SPRITES[u.classId!] : ENEMY_SPRITES[u.enemyId!];
  const dir = hero ? 1 : -1;
  const lift = u.flying ? 5 * s + Math.sin(time * 5 + u.x) * s : 0;
  if (!u.alive) {
    // topple over and fade
    const t = Math.min(1, u.deadT / 0.7);
    drawSprite(ctx, spr, x, y, s, { flip: !hero, tint: 'shadow', ...(hero ? heroSpriteOpts(u.classId!, u.level, u.adv) : {}) }, 1 - t, -dir * t * 1.5);
    return;
  }
  shadow(ctx, x, y, u.r * 1.15 * s);
  if (u.inspire > 0 || u.shield > 0) {
    ctx.strokeStyle = u.shield > 0 ? '#9cd0ff' : '#ff9ad0';
    ctx.lineWidth = Math.max(2, s * 0.8);
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.ellipse(x, y, u.r * 1.5 * s, u.r * 0.55 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const lunge = Math.sin(Math.min(1, u.swing) * Math.PI) * (u.range <= 40 ? 6 : -2) * s * dir;
  const hop = u.moving ? Math.abs(Math.sin(u.walk)) * 1.6 * s : 0;
  const step = u.moving && !u.flying ? (Math.sin(u.walk) > 0 ? 1 : 2) : 0;
  const tint = u.flash > 0.55 ? 'white' : u.slow > 0 ? 'slow' : undefined;
  drawSprite(
    ctx,
    spr,
    x + lunge,
    y - hop - lift,
    s,
    { flip: !hero, tint, step: step as 0 | 1 | 2, ...(hero ? heroSpriteOpts(u.classId!, u.level, u.adv) : {}) },
    1,
    u.stun > 0 ? Math.sin(time * 26) * 0.06 : u.swing * 0.14 * dir
  );
  if (u.stun > 0) {
    const top = y - lift - bake(spr).h * s - 4;
    ctx.fillStyle = '#ffd23f';
    for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(x + Math.cos(time * 7 + i * 2.1) * 7 * s), Math.round(top + Math.sin(time * 7 + i * 2.1) * 2 * s), s, s);
  }
}

function drawBars(ctx: CanvasRenderingContext2D, u: Unit, x: number, y: number) {
  const hero = u.side === 'hero';
  const w = u.boss ? 150 : hero ? 46 : 38;
  const h = u.boss ? 10 : hero ? 7 : 5;
  const top = Math.round(y + (hero ? 8 : 7));
  const left = Math.round(x - w / 2 + (hero ? 9 : 0));
  ctx.fillStyle = '#15101c';
  ctx.fillRect(left - 2, top - 2, w + 4, h + (hero ? 7 : 4));
  ctx.fillStyle = '#3a3150';
  ctx.fillRect(left, top, w, h);
  const f = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = hero ? (f > 0.5 ? '#5be36b' : f > 0.25 ? '#ffd23f' : '#ff5d5d') : u.boss ? '#ff4d4d' : '#ff6b5c';
  ctx.fillRect(left, top, Math.round(w * f), h);
  if (u.shield > 0) {
    ctx.fillStyle = '#bfe1ff';
    ctx.fillRect(left, top, Math.round(w * Math.min(1, u.shield / u.maxHp)), 3);
  }
  if (hero) {
    ctx.fillStyle = '#4aa8ff';
    ctx.fillRect(left, top + h + 1, Math.round(w * u.mana), 2);
    drawLevelBox(ctx, u.level, left - 10, top + h / 2, 15);
    text(ctx, `+${Math.round(u.bonusAtk + u.bloodlust)}`, x + 4, top + 21, 13, '#8dffb0');
    if (u.ringMult > 1) text(ctx, `x${u.ringMult}`, left + w + 14, top + 3, 12, '#ffb35c');
  } else if (u.boss) {
    text(ctx, ENEMIES[u.enemyId!].nameKo, x, top + 24, 15, '#ffb0a8');
  }
}
