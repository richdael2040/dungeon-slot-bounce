import { birthStats, bumpGift, HERO_CLASSES, heroName, higherGrade, orbRadius } from '../data/classes';
import { nextUid } from '../data/patterns';
import { rollTraits } from '../data/upgrades';
import { getRegion } from '../data/waves';
import {
  BossStatue,
  CharmId,
  HackId,
  Hero,
  HeroClassId,
  HeroStats,
  PadType,
  PendingMerge,
  QueuedOrb,
  Rng,
  StarId,
  TableCoin,
  WallPad,
} from '../types/game';
import { sound } from './audio';
import { burst, floatText, FxLayer, ring, stepFx } from './fx';

/** Octagonal billiard table. Orbs are shot from the plunger on the left edge toward the right. */
export const TABLE_W = 640;
export const TABLE_H = 340;
export const PLUNGER = { x: 56, y: 170 };
export const BULLSEYE = { x: 340, y: 170, rings: [28, 60, 96] as const };
export const MAX_AIM = 1.35; // rad either side of "straight right"

const IN = 14;
const CH = 72;
export const OCTAGON: [number, number][] = [
  [IN + CH, IN],
  [TABLE_W - IN - CH, IN],
  [TABLE_W - IN, IN + CH],
  [TABLE_W - IN, TABLE_H - IN - CH],
  [TABLE_W - IN - CH, TABLE_H - IN],
  [IN + CH, TABLE_H - IN],
  [IN, TABLE_H - IN - CH],
  [IN, IN + CH],
];

const EDGES = OCTAGON.map(([x0, y0], i) => {
  const [x1, y1] = OCTAGON[(i + 1) % OCTAGON.length];
  const len = Math.hypot(x1 - x0, y1 - y0);
  const dx = (x1 - x0) / len;
  const dy = (y1 - y0) / len;
  return { x0, y0, dx, dy, len, nx: -dy, ny: dx }; // clockwise winding: inward normal
});

/** [edge, from, to]: places a stat bar may appear. Edge 6 (left) belongs to the plunger. */
const PAD_SLOTS: [number, number, number][] = [
  [0, 0.12, 0.36],
  [0, 0.62, 0.88],
  [1, 0.14, 0.86],
  [2, 0.22, 0.78],
  [3, 0.14, 0.86],
  [4, 0.12, 0.38],
  [4, 0.64, 0.88],
  [5, 0.14, 0.86],
  [7, 0.14, 0.86],
];

export const PAD_INFO: Record<PadType, { nameKo: string; color: string; amount: number }> = {
  atk: { nameKo: '공격력', color: '#ff5d5d', amount: 0.08 },
  hp: { nameKo: '최대 체력', color: '#6be36b', amount: 0.1 },
  spd: { nameKo: '공격 속도', color: '#c58bff', amount: 0.05 },
  crit: { nameKo: '치명타', color: '#ffcf4a', amount: 0.03 },
  mana: { nameKo: '마나 회복', color: '#58c9ff', amount: 0.08 },
};

export interface TableState extends FxLayer {
  heroes: Hero[];
  pads: WallPad[];
  coins: TableCoin[];
  statue: BossStatue | null;
  pairs: Record<string, true>;
  combo: number;
  hitstop: number;
  moving: boolean;
  gold: number;
  merges: PendingMerge[];
  tally: { merges: number; bumps: number; pads: number };
}

export function rollPads(rng: Rng = Math.random): WallPad[] {
  const slots = [...PAD_SLOTS];
  const types: PadType[] = ['atk', 'hp', 'spd', 'crit', 'mana', rng() < 0.5 ? 'atk' : 'hp'];
  return types.map((type) => {
    const [edge, a, b] = slots.splice(Math.floor(rng() * slots.length), 1)[0];
    const e = EDGES[edge];
    return {
      id: nextUid('pad'),
      type,
      x0: e.x0 + e.dx * e.len * a,
      y0: e.y0 + e.dy * e.len * a,
      x1: e.x0 + e.dx * e.len * b,
      y1: e.y0 + e.dy * e.len * b,
      flash: 0,
    };
  });
}

export function createTable(): TableState {
  return {
    heroes: [],
    pads: [],
    coins: [],
    statue: null,
    pairs: {},
    combo: 0,
    hitstop: 0,
    moving: false,
    gold: 0,
    merges: [],
    tally: { merges: 0, bumps: 0, pads: 0 },
    particles: [],
    texts: [],
    shake: 0,
  };
}

/** Fresh stat bars, coins and (on boss waves) a stone statue; orbs stay where they came to rest. */
export function setupTableForWave(t: TableState, wave: number, charms: CharmId[], rng: Rng = Math.random, stars: StarId[] = []) {
  t.pads = rollPads(rng);
  t.pairs = {};
  t.statue =
    wave % 5 === 0 ? { enemyId: getRegion(wave).bossTypeId, x: 478, y: 118 + rng() * 104, r: 38, hits: 0, flash: 0 } : null;
  const coins = 2 + 2 * charms.filter((c) => c === 'crown_of_greed').length + (stars.includes('coins') ? 2 : 0);
  t.coins = [];
  for (let guard = 0; t.coins.length < coins && guard < 60; guard++) {
    const x = 150 + rng() * 420;
    const y = 50 + rng() * 240;
    const clear =
      Math.hypot(x - BULLSEYE.x, y - BULLSEYE.y) > 70 &&
      (!t.statue || Math.hypot(x - t.statue.x, y - t.statue.y) > 60) &&
      t.heroes.every((h) => Math.hypot(h.x - x, h.y - y) > 34) &&
      t.coins.every((c) => Math.hypot(c.x - x, c.y - y) > 60);
    if (clear) t.coins.push({ x, y, taken: false });
  }
  for (const h of t.heroes) {
    h.padsHit = [];
    h.ringRolled = false;
    h.ringMult = ringMultAt(h.x, h.y, 2.5);
    if (t.statue) {
      const s = t.statue;
      const d = Math.hypot(h.x - s.x, h.y - s.y) || 1;
      if (d < h.r + s.r) {
        h.x = s.x + ((h.x - s.x) / d) * (h.r + s.r + 1);
        h.y = s.y + ((h.y - s.y) / d) * (h.r + s.r + 1);
      }
    }
  }
}

export function ringMultAt(x: number, y: number, bull: number): number {
  const d = Math.hypot(x - BULLSEYE.x, y - BULLSEYE.y);
  const [r0, r1, r2] = BULLSEYE.rings;
  return d <= r0 ? bull : d <= r1 ? 1.6 : d <= r2 ? 1.3 : 1;
}

export const bullMult = (hacks: HackId[]) => (hacks.includes('bullseye_triple') ? 3.5 : 2.5);

export function makeHero(orb: QueuedOrb, x: number, y: number, rng: Rng = Math.random): Hero {
  const stats = birthStats(orb.classId, orb.level, orb.grade, rng);
  return {
    ...stats,
    id: orb.id,
    classId: orb.classId,
    level: orb.level,
    grade: orb.grade,
    birthAtk: stats.atk,
    blessings: 0,
    traits: [],
    x,
    y,
    vx: 0,
    vy: 0,
    r: orbRadius(orb.classId, orb.level),
    ringMult: 1,
    padsHit: [],
    ringRolled: false,
    glow: 0,
    flash: 0,
  };
}

export const launchSpeed = (power: number) => 260 + 900 * Math.max(0, Math.min(1, power));

export function launchOrb(
  t: TableState,
  orb: QueuedOrb,
  angle: number,
  power: number,
  opts: { twin?: boolean; rng?: Rng } = {}
): Hero {
  const a = Math.max(-MAX_AIM, Math.min(MAX_AIM, angle));
  const v = launchSpeed(power);
  const hero = makeHero(orb, PLUNGER.x, PLUNGER.y, opts.rng);
  hero.vx = Math.cos(a) * v;
  hero.vy = Math.sin(a) * v;
  t.heroes.push(hero);
  if (opts.twin) {
    const b = a + (a > 0 ? -0.22 : 0.22);
    const twin = makeHero(
      { id: nextUid('orb'), classId: orb.classId, level: 1, grade: orb.grade },
      PLUNGER.x,
      PLUNGER.y + (a > 0 ? -1 : 1) * hero.r * 2.1,
      opts.rng
    );
    twin.vx = Math.cos(b) * v * 0.8;
    twin.vy = Math.sin(b) * v * 0.8;
    t.heroes.push(twin);
    floatText(t, PLUNGER.x + 30, PLUNGER.y - 26, '거울 분신!', '#9fe8ff');
  }
  t.pairs = {};
  t.combo = 0;
  t.moving = true;
  if (!t.silent) sound.launch();
  return hero;
}

export function sacrifice(t: TableState, heroId: string): Hero | null {
  const i = t.heroes.findIndex((h) => h.id === heroId);
  if (i < 0) return null;
  const [gone] = t.heroes.splice(i, 1);
  for (const h of t.heroes) {
    const dx = h.x - gone.x;
    const dy = h.y - gone.y;
    const d = Math.max(20, Math.hypot(dx, dy));
    const v = 980 * Math.max(0.35, 1 - d / 460);
    h.vx += (dx / d) * v;
    h.vy += (dy / d) * v;
  }
  t.pairs = {};
  t.combo = 0;
  t.moving = true;
  t.shake = 9;
  ring(t, gone.x, gone.y, '#ffb13d', 210, 0.55);
  ring(t, gone.x, gone.y, '#ffffff', 130, 0.4);
  burst(t, gone.x, gone.y, '#ff7a2f', 34, 320, 'flame');
  floatText(t, gone.x, gone.y - 14, '희생!', '#ff9a4a', 2, 1.2);
  if (!t.silent) sound.sacrificeBlast();
  return gone;
}

function addStats(h: Hero, gift: Partial<HeroStats>) {
  if (gift.hp) h.hp += Math.max(1, Math.round(gift.hp));
  if (gift.atk) h.atk += Math.max(1, Math.round(gift.atk));
  if (gift.spd) h.spd += gift.spd;
  if (gift.crit) h.crit += gift.crit;
  if (gift.regen) h.regen += gift.regen;
  if (gift.mana) h.mana += gift.mana;
}

function hitPad(t: TableState, h: Hero, pad: WallPad, mult: number) {
  h.padsHit.push(pad.id);
  pad.flash = 1;
  t.tally.pads++;
  const info = PAD_INFO[pad.type];
  const amt = info.amount * mult;
  if (pad.type === 'atk') addStats(h, { atk: h.atk * amt });
  else if (pad.type === 'hp') addStats(h, { hp: h.hp * amt });
  else addStats(h, { [pad.type]: amt });
  if (t.texts.length < 18) floatText(t, h.x, h.y - h.r - 4, `${info.nameKo} +${Math.round(amt * 100)}%`, info.color);
  burst(t, h.x, h.y, info.color, 10, 150);
  if (!t.silent) sound.padActivate();
}

const segDist = (px: number, py: number, s: WallPad) => {
  const dx = s.x1 - s.x0;
  const dy = s.y1 - s.y0;
  const u = Math.max(0, Math.min(1, ((px - s.x0) * dx + (py - s.y0) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - s.x0 - dx * u, py - s.y0 - dy * u);
};

/** Reflects a disc off the octagon. Returns the contact point if it struck a wall. */
function collideWalls(h: { x: number; y: number; vx: number; vy: number; r: number }, bounce: number): [number, number] | null {
  let hit: [number, number] | null = null;
  for (const e of EDGES) {
    const d = (h.x - e.x0) * e.nx + (h.y - e.y0) * e.ny;
    if (d >= h.r) continue;
    h.x += e.nx * (h.r - d);
    h.y += e.ny * (h.r - d);
    const vn = h.vx * e.nx + h.vy * e.ny;
    if (vn < 0) {
      h.vx -= (1 + bounce) * vn * e.nx;
      h.vy -= (1 + bounce) * vn * e.ny;
      if (vn < -25) hit = [h.x - e.nx * h.r, h.y - e.ny * h.r];
    }
  }
  return hit;
}

export function stepTable(t: TableState, dt: number, hacks: HackId[], charms: CharmId[], rng: Rng = Math.random, stars: StarId[] = []) {
  dt = Math.min(dt, 0.04);
  if (!t.silent) stepFx(t, dt);
  for (const p of t.pads) p.flash = Math.max(0, p.flash - dt * 3);
  if (t.statue) t.statue.flash = Math.max(0, t.statue.flash - dt * 4);
  for (const h of t.heroes) {
    h.glow = Math.max(0, h.glow - dt * 1.4);
    h.flash = Math.max(0, h.flash - dt * 5);
  }
  if (t.hitstop > 0) {
    t.hitstop -= dt;
    return;
  }
  if (!t.moving) return;

  const elastic = hacks.includes('super_elastic');
  const bounce = elastic ? 0.97 : 0.86;
  const SUB = 4;
  const sdt = dt / SUB;
  const drag = Math.pow(elastic ? 0.9945 : 0.9905, sdt * 60);
  const friction = (elastic ? 30 : 60) * sdt;
  const bull = bullMult(hacks);
  const padMult = (hacks.includes('pad_overcharge') ? 1.6 : 1) * (stars.includes('padplus') ? 1.25 : 1);
  const gift = 1 + charms.filter((c) => c === 'bards_golden_lute').length;

  for (let s = 0; s < SUB; s++) {
    for (const h of t.heroes) {
      const v = Math.hypot(h.vx, h.vy);
      if (v === 0) continue;
      const nv = v * drag - friction;
      if (nv < 9) {
        h.vx = h.vy = 0;
        continue;
      }
      h.vx *= nv / v;
      h.vy *= nv / v;
      h.x += h.vx * sdt;
      h.y += h.vy * sdt;

      const wall = collideWalls(h, bounce);
      if (wall) {
        if (!t.silent && nv > 90) sound.wallBounce();
        const pad = t.pads.find((p) => !h.padsHit.includes(p.id) && segDist(wall[0], wall[1], p) < h.r * 0.45);
        if (pad) hitPad(t, h, pad, padMult);
      }

      const st = t.statue;
      if (st) {
        const dx = h.x - st.x;
        const dy = h.y - st.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < h.r + st.r) {
          const nx = dx / d;
          const ny = dy / d;
          h.x = st.x + nx * (h.r + st.r);
          h.y = st.y + ny * (h.r + st.r);
          const vn = h.vx * nx + h.vy * ny;
          if (vn < 0) {
            h.vx -= 1.95 * vn * nx;
            h.vy -= 1.95 * vn * ny;
            if (vn < -30 && st.flash < 0.6) {
              st.hits++;
              st.flash = 1;
              burst(t, st.x + nx * st.r, st.y + ny * st.r, '#c9c6d8', 9, 150);
              floatText(t, st.x, st.y - st.r, `보스 체력 -${Math.min(30, st.hits * 2)}%`, '#ffd23f');
              if (!t.silent) sound.bumperHit();
            }
          }
        }
      }

      for (const c of t.coins) {
        if (!c.taken && Math.hypot(h.x - c.x, h.y - c.y) < h.r + 9) {
          c.taken = true;
          t.gold += 8;
          floatText(t, c.x, c.y - 10, '+8 골드', '#ffd23f');
          burst(t, c.x, c.y, '#ffd23f', 9, 120, 'star');
          if (!t.silent) sound.buyItem();
        }
      }
    }

    // Orb vs orb: same class + same level fuse, everyone else trades specialities.
    for (let i = 0; i < t.heroes.length; i++) {
      for (let j = i + 1; j < t.heroes.length; j++) {
        const a = t.heroes[i];
        const b = t.heroes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = a.r + b.r;
        if (d >= min) continue;
        if (a.classId === b.classId && a.level === b.level) {
          mergeInto(t, a, b, rng);
          t.heroes.splice(j, 1);
          j--;
          if (!t.silent) return; // freeze this frame; the trait pick comes up next
          continue;
        }
        const nx = d > 0.01 ? dx / d : 1;
        const ny = d > 0.01 ? dy / d : 0;
        const push = (min - d) / 2 + 0.05;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel >= 0) continue;
        const ma = a.r * a.r;
        const mb = b.r * b.r;
        const imp = (-(1 + (elastic ? 0.99 : 0.93)) * rel) / (1 / ma + 1 / mb);
        a.vx -= (imp / ma) * nx;
        a.vy -= (imp / ma) * ny;
        b.vx += (imp / mb) * nx;
        b.vy += (imp / mb) * ny;
        const key = a.id < b.id ? a.id + b.id : b.id + a.id;
        if (rel < -25 && !t.pairs[key]) {
          t.pairs[key] = true;
          t.combo++;
          t.tally.bumps++;
          addStats(a, bumpGift(b.classId, b.level, gift));
          addStats(b, bumpGift(a.classId, a.level, gift));
          a.flash = b.flash = 1;
          // A sacrifice bumps everyone at once; past a dozen labels they only hide the table.
          if (t.texts.length < 12) {
            floatText(t, a.x, a.y - a.r - 2, HERO_CLASSES[b.classId].bumpKo, HERO_CLASSES[b.classId].color, 0.8);
            floatText(t, b.x, b.y - b.r - 2, HERO_CLASSES[a.classId].bumpKo, HERO_CLASSES[a.classId].color, 0.8);
          }
          burst(t, (a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', 7, 130);
          if (!t.silent) sound.heroBump(t.combo);
        }
      }
    }
  }

  for (const h of t.heroes) {
    collideWalls(h, bounce);
    h.ringMult = ringMultAt(h.x, h.y, bull);
  }

  if (t.heroes.every((h) => h.vx === 0 && h.vy === 0)) {
    t.moving = false;
    settle(t, hacks, rng);
  }
}

/** Orbs that came to rest on the bullseye roll a d20 once per wave. */
function settle(t: TableState, hacks: HackId[], rng: Rng) {
  if (t.silent) return;
  const bull = bullMult(hacks);
  for (const h of t.heroes) {
    if (h.ringMult < bull || h.ringRolled) continue;
    h.ringRolled = true;
    h.glow = 1;
    const roll = 1 + Math.floor(rng() * 20);
    const crit = roll >= (hacks.includes('expanded_crit_18') ? 18 : 20);
    ring(t, BULLSEYE.x, BULLSEYE.y, '#ffd23f', 120, 0.5);
    burst(t, h.x, h.y, '#ffd23f', 22, 220, 'star');
    floatText(t, BULLSEYE.x, BULLSEYE.y - 40, `과녁 명중! x${bull}`, '#ffb02e', 2.4, 1.6);
    if (crit) {
      h.blessings++;
      t.shake = 8;
      floatText(t, BULLSEYE.x, BULLSEYE.y + 58, `d20 ${roll} 대성공! 모든 능력 +20%`, '#ffe9a8', 1.4, 2.2);
    } else {
      const bonus = Math.max(1, Math.round(h.atk * roll * 0.005));
      h.atk += bonus;
      floatText(t, BULLSEYE.x, BULLSEYE.y + 58, `d20 ${roll} → 공격력 +${bonus}`, '#ffffff', 1.1, 1.7);
    }
    sound.d20Roll(crit);
  }
}

const statsOf = (h: Hero): HeroStats => ({ hp: h.hp, atk: h.atk, spd: h.spd, crit: h.crit, regen: h.regen, mana: h.mana });

function mergeInto(t: TableState, a: Hero, b: Hero, rng: Rng) {
  const sa = statsOf(a);
  const sb = statsOf(b);
  const total: HeroStats = {
    hp: sa.hp + sb.hp,
    atk: sa.atk + sb.atk,
    spd: sa.spd + sb.spd,
    crit: sa.crit + sb.crit,
    regen: sa.regen + sb.regen,
    mana: sa.mana + sb.mana,
  };
  const gradeA = a.grade;
  const prevLevel = a.level;
  Object.assign(a, total);
  a.birthAtk += b.birthAtk;
  a.level++;
  a.adv ??= b.adv;
  a.grade = higherGrade(a.grade, b.grade);
  a.blessings += b.blessings;
  a.traits = [...a.traits, ...b.traits];
  a.x = (a.x + b.x) / 2;
  a.y = (a.y + b.y) / 2;
  a.vx = (a.vx + b.vx) * 0.62;
  a.vy = (a.vy + b.vy) * 0.62;
  a.r = orbRadius(a.classId, a.level);
  a.padsHit = [];
  a.ringRolled = false;
  a.glow = 1;
  t.tally.merges++;
  if (t.silent) return;
  t.hitstop = 0.12;
  t.shake = 6;
  ring(t, a.x, a.y, '#ffffff', 80);
  ring(t, a.x, a.y, HERO_CLASSES[a.classId].color, 120, 0.55);
  burst(t, a.x, a.y, '#ffd23f', 24, 260, 'star');
  floatText(t, a.x, a.y - a.r - 6, `${heroName(a.classId, a.level, a.adv)} Lv.${a.level}!`, '#ffd23f', 1.6, 1.4);
  sound.merge(a.level);
  t.merges.push({
    heroId: a.id,
    classId: a.classId,
    adv: a.adv,
    prevLevel,
    newLevel: a.level,
    gradeA,
    gradeB: b.grade,
    grade: a.grade,
    summary: { a: sa, b: sb, total },
    options: rollTraits(a.traits, 3, rng),
  });
}

export interface AimPreview {
  points: [number, number][];
  ghost: { x: number; y: number; r: number; targetId?: string; merge: boolean } | null;
}

/** Dotted aim line: flies until the first orb/statue contact or the second cushion. */
export function previewAim(t: TableState, orb: QueuedOrb, angle: number, power: number): AimPreview {
  const a = Math.max(-MAX_AIM, Math.min(MAX_AIM, angle));
  const v = launchSpeed(power);
  const b = { x: PLUNGER.x, y: PLUNGER.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: orbRadius(orb.classId, orb.level) };
  const points: [number, number][] = [];
  const dt = 1 / 240;
  const drag = Math.pow(0.9905, dt * 60);
  let cushions = 0;
  let travelled = 0;
  for (let i = 0; i < 900; i++) {
    const sp = Math.hypot(b.vx, b.vy);
    const ns = sp * drag - 60 * dt;
    if (ns < 9) break;
    b.vx *= ns / sp;
    b.vy *= ns / sp;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    travelled += ns * dt;
    if (collideWalls(b, 0.86) && ++cushions >= 2) break;
    if (travelled >= 13) {
      travelled = 0;
      points.push([b.x, b.y]);
    }
    const hit = t.heroes.find((h) => Math.hypot(h.x - b.x, h.y - b.y) < h.r + b.r);
    if (hit && i > 6) {
      return {
        points,
        ghost: { x: b.x, y: b.y, r: b.r, targetId: hit.id, merge: hit.classId === orb.classId && hit.level === orb.level },
      };
    }
    if (t.statue && Math.hypot(t.statue.x - b.x, t.statue.y - b.y) < t.statue.r + b.r) {
      return { points, ghost: { x: b.x, y: b.y, r: b.r, merge: false } };
    }
  }
  return { points, ghost: { x: b.x, y: b.y, r: b.r, merge: false } };
}

function cloneSilent(t: TableState): TableState {
  return {
    ...t,
    silent: true,
    heroes: t.heroes.map((h) => ({ ...h, padsHit: [...h.padsHit], traits: [] })),
    pads: t.pads.map((p) => ({ ...p })),
    coins: t.coins.map((c) => ({ ...c })),
    statue: t.statue ? { ...t.statue } : null,
    pairs: {},
    particles: [],
    texts: [],
    merges: [],
    tally: { merges: 0, bumps: 0, pads: 0 },
    hitstop: 0,
    gold: 0,
  };
}

/** Auto-launch: tries a handful of shots in a silent copy of the table and keeps the best. */
export function autoAim(
  t: TableState,
  orb: QueuedOrb,
  hacks: HackId[],
  charms: CharmId[],
  samples = 14,
  rng: Rng = Math.random
): { angle: number; power: number } {
  let best = { angle: 0, power: 1 };
  let bestScore = -Infinity;
  for (let i = 0; i < samples; i++) {
    const shot = { angle: (rng() * 2 - 1) * 1.2, power: 0.45 + rng() * 0.55 };
    const sim = cloneSilent(t);
    launchOrb(sim, orb, shot.angle, shot.power);
    for (let k = 0; k < 160 && sim.moving; k++) stepTable(sim, 0.03, hacks, charms, rng);
    const ringAtk = sim.heroes.reduce((s, h) => s + h.atk * h.ringMult, 0) / Math.max(1, sim.heroes.reduce((s, h) => s + h.atk, 0));
    const score = sim.tally.merges * 5 + sim.tally.pads * 0.6 + sim.tally.bumps * 0.25 + ringAtk * 5 + (sim.statue?.hits ?? 0) * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = shot;
    }
  }
  return best;
}
