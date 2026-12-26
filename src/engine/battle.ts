import { combatStats, HERO_CLASSES, heroName } from '../data/classes';
import { nextUid } from '../data/patterns';
import { ENEMIES, enemyFormation, enemyScale, getWaveDef } from '../data/waves';
import {
  AdvancedId,
  CharmId,
  EnemyTypeId,
  HackId,
  Hero,
  HeroClassId,
  HeroGrade,
  ReportEntry,
  Rng,
  StarId,
  TraitId,
} from '../types/game';
import { sound } from './audio';
import { burst, floatText, FxLayer, ring, slash, stepFx } from './fx';

/** Field units are sprite pixels. Ground depth runs y = 0 (horizon side) .. 92 (front). */
export const GROUND_DEPTH = 92;

export interface Unit {
  id: string;
  side: 'hero' | 'enemy';
  classId?: HeroClassId;
  enemyId?: EnemyTypeId;
  heroId?: string;
  adv?: AdvancedId;
  level: number;
  grade: HeroGrade;
  bonusAtk: number;
  ringMult: number;
  boss: boolean;
  undead: boolean;
  flying: boolean;
  pack: number;
  awake: boolean;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  shield: number;
  atk: number;
  atkSpd: number;
  crit: number;
  critMult: number;
  range: number;
  speed: number;
  regen: number;
  manaRate: number;
  vamp: number;
  dr: number;
  traits: TraitId[];
  cd: number;
  mana: number; // 0..1, skill fires when full
  alive: boolean;
  revived: boolean;
  swing: number;
  flash: number;
  walk: number;
  moving: boolean;
  knock: number;
  stun: number;
  slow: number;
  burn: number;
  burnDps: number;
  poison: number;
  poisonDps: number;
  poisonT: number;
  mark: number;
  inspire: number;
  hits: number;
  volley: number; // queued rapid-fire / spin hits
  volleyT: number;
  dmgDone: number;
  healDone: number;
  bloodlust: number;
  deadT: number;
}

export interface Shot {
  kind: 'arrow' | 'fireball' | 'holy' | 'note' | 'breath' | 'bolt' | 'ray';
  from: Unit;
  target: Unit;
  x: number;
  y: number;
  tx: number;
  ty: number;
  speed: number;
  dmg: number;
  crit: boolean;
  aoe: number;
  bounces: number;
  hit: string[];
  color: string;
  dead?: boolean;
}

interface Meteor {
  x: number;
  y: number;
  t: number;
  dmg: number;
  aoe: number;
  from: Unit | null;
  crit: boolean;
}

export interface Beam {
  pts: [number, number][];
  color: string;
  life: number;
  maxLife: number;
}

export interface Battle extends FxLayer {
  wave: number;
  time: number;
  units: Unit[];
  shots: Shot[];
  meteors: Meteor[];
  beams: Beam[];
  gold: number;
  killed: number;
  total: number;
  maxHeroHp: number;
  maxEnemyHp: number;
  timers: { fireball: number; bolt: number; frost: number };
  outro: number;
  result: 'running' | 'won' | 'lost';
  done: boolean;
}

const INTRO = 0.7;
export const MANA_PER_SEC = 0.12;

function blankUnit(p: Partial<Unit> & Pick<Unit, 'side' | 'x' | 'y' | 'r' | 'maxHp' | 'atk' | 'atkSpd' | 'range' | 'speed'>): Unit {
  return {
    id: nextUid('u'),
    level: 1,
    grade: 'regular',
    bonusAtk: 0,
    ringMult: 1,
    boss: false,
    undead: false,
    flying: false,
    pack: 0,
    awake: true,
    hp: p.maxHp,
    shield: 0,
    crit: 0,
    critMult: 1.5,
    regen: 0,
    manaRate: 1,
    vamp: 0,
    dr: 0,
    traits: [],
    cd: Math.random() * 0.4,
    mana: 0,
    alive: true,
    revived: false,
    swing: 0,
    flash: 0,
    walk: Math.random() * 6,
    moving: false,
    knock: 0,
    stun: 0,
    slow: 0,
    burn: 0,
    burnDps: 0,
    poison: 0,
    poisonDps: 0,
    poisonT: 0,
    mark: 0,
    inspire: 0,
    hits: 0,
    volley: 0,
    volleyT: 0,
    dmgDone: 0,
    healDone: 0,
    bloodlust: 0,
    deadT: 0,
    ...p,
  };
}

/** Camp positions: front line nearest the enemy, up to four per column. */
export function heroFormation(heroes: Hero[]): Map<string, { x: number; y: number }> {
  const sorted = [...heroes].sort(
    (a, b) => HERO_CLASSES[a.classId].rank - HERO_CLASSES[b.classId].rank || b.level - a.level || (a.id < b.id ? -1 : 1)
  );
  const out = new Map<string, { x: number; y: number }>();
  sorted.forEach((h, i) => {
    const col = Math.floor(i / 4);
    const inCol = Math.min(4, sorted.length - col * 4);
    const row = i % 4;
    out.set(h.id, {
      x: 232 - col * 44 - (row % 2) * 21,
      y: inCol === 1 ? 48 : 16 + (row * 66) / (inCol - 1),
    });
  });
  return out;
}

export function createBattle(heroes: Hero[], wave: number, charms: CharmId[], hacks: HackId[], bossCut = 0, stars: StarId[] = []): Battle {
  const pos = heroFormation(heroes);
  const units: Unit[] = heroes.map((h) => {
    const s = combatStats(h, charms, hacks, stars);
    const p = pos.get(h.id)!;
    const sentinels = h.traits.filter((t) => t === 'sentinel_shield').length;
    return blankUnit({
      side: 'hero',
      classId: h.classId,
      heroId: h.id,
      adv: h.adv,
      level: h.level,
      grade: h.grade,
      bonusAtk: h.atk - h.birthAtk,
      ringMult: h.ringMult,
      flying: h.classId === 'dragon',
      x: p.x,
      y: p.y,
      r: h.classId === 'dragon' ? 11 : 6,
      maxHp: s.maxHp,
      shield: Math.round(s.maxHp * 0.3 * sentinels),
      atk: s.atk,
      atkSpd: s.atkSpd,
      crit: s.crit,
      critMult: s.critMult,
      range: s.range,
      speed: s.speed,
      regen: s.regen,
      manaRate: s.manaRate,
      vamp: s.vamp,
      dr: s.dr,
      traits: h.traits,
      mana: 0.25 + Math.random() * 0.25,
    });
  });
  const slots = enemyFormation(wave);
  for (const s of slots) {
    const e = ENEMIES[s.typeId];
    const scale = enemyScale(s.typeId, wave);
    const hp = Math.round(e.hp * scale.hp);
    units.push(
      blankUnit({
        side: 'enemy',
        enemyId: s.typeId,
        pack: s.pack,
        awake: s.pack === 0,
        boss: !!e.boss,
        undead: !!e.undead,
        flying: !!e.flying,
        x: s.x,
        y: s.y,
        r: e.r,
        maxHp: hp,
        hp: Math.round(hp * (e.boss ? 1 - bossCut : 1)),
        atk: e.atk * scale.atk,
        atkSpd: e.atkSpd,
        range: e.range,
        speed: e.speed,
        manaRate: 1,
      })
    );
  }
  const sum = (side: Unit['side']) => units.filter((u) => u.side === side).reduce((a, u) => a + u.maxHp, 0);
  return {
    wave,
    time: 0,
    units,
    shots: [],
    meteors: [],
    beams: [],
    gold: 0,
    killed: 0,
    total: slots.length,
    maxHeroHp: sum('hero'),
    maxEnemyHp: sum('enemy'),
    timers: { fireball: 3, bolt: 4, frost: 5 },
    outro: 0,
    result: 'running',
    done: false,
    particles: [],
    texts: [],
    shake: 0,
  };
}

/** Tug-of-war share for the top gauge: our remaining strength vs theirs. */
export function battleShare(b: Battle): number {
  const left = (side: Unit['side'], max: number) =>
    b.units.reduce((s, u) => s + (u.side === side && u.alive ? u.hp : 0), 0) / Math.max(1, max);
  const h = left('hero', b.maxHeroHp);
  const e = left('enemy', b.maxEnemyHp);
  return h + e <= 0 ? 0.5 : h / (h + e);
}

export function battleEntries(b: Battle): ReportEntry[] {
  return b.units
    .filter((u) => u.side === 'hero')
    .map((u) => ({
      heroId: u.heroId!,
      classId: u.classId!,
      adv: u.adv,
      level: u.level,
      grade: u.grade,
      bonusAtk: u.bonusAtk,
      damage: Math.round(u.dmgDone),
      healing: Math.round(u.healDone),
      alive: u.alive,
    }));
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const alive = (b: Battle, side: Unit['side']) => b.units.filter((u) => u.side === side && u.alive);

function nearest(from: Unit, pool: Unit[]): Unit | null {
  let best: Unit | null = null;
  let bd = Infinity;
  for (const u of pool) {
    // Front-liners soak attention; sleeping packs are looked at last.
    const taunt = u.side === 'hero' && u.classId && HERO_CLASSES[u.classId].rank === 0 ? -14 : 0;
    const d = dist(from, u) + taunt + (u.awake ? 0 : 60);
    if (d < bd) {
      bd = d;
      best = u;
    }
  }
  return best;
}

/** Center of the densest enemy cluster within `radius`. */
function densest(pool: Unit[], radius: number): Unit | null {
  let best: Unit | null = null;
  let bn = -1;
  for (const u of pool) {
    const n = pool.filter((v) => dist(u, v) <= radius).length + (u.boss ? 2 : 0) + (u.awake ? 1 : 0);
    if (n > bn) {
      bn = n;
      best = u;
    }
  }
  return best;
}

export function stepBattle(b: Battle, dt: number, charms: CharmId[], rng: Rng = Math.random) {
  if (b.done) return;
  dt = Math.min(dt, 0.05);
  b.time += dt;
  stepFx(b, dt);
  for (let i = b.beams.length - 1; i >= 0; i--) {
    b.beams[i].life += dt;
    if (b.beams[i].life > b.beams[i].maxLife) b.beams.splice(i, 1);
  }
  for (const u of b.units) {
    u.swing = Math.max(0, u.swing - dt * 5);
    u.flash = Math.max(0, u.flash - dt * 7);
    if (!u.alive) u.deadT += dt;
  }

  if (b.result !== 'running') {
    b.outro += dt;
    for (const u of alive(b, b.result === 'won' ? 'hero' : 'enemy')) {
      u.moving = b.result === 'won';
      u.walk += dt * 9;
      if (b.result === 'won') u.x += 26 * dt; // march on
    }
    if (b.outro > 1.5) b.done = true;
    return;
  }
  if (b.time < INTRO) {
    for (const u of alive(b, 'hero')) {
      u.moving = true;
      u.walk += dt * 9;
      u.x += 12 * dt;
    }
    return;
  }

  partyItems(b, dt, charms, rng);
  const heroes = alive(b, 'hero');
  const enemies = alive(b, 'enemy');
  // Nobody may stall forever: after 45s the monsters keep getting angrier.
  const rage = 1 + Math.max(0, b.time - 45) * 0.05;

  for (const u of [...heroes, ...enemies]) {
    if (!u.alive) continue;
    stepStatus(b, u, dt, charms);
    if (!u.alive || u.stun > 0) continue;
    const foes = (u.side === 'hero' ? enemies : heroes).filter((f) => f.alive);
    if (!foes.length) continue;
    if (u.side === 'enemy' && !u.awake) {
      if (b.time > 26 || heroes.some((h) => h.alive && dist(h, u) < 128)) wakePack(b, u.pack);
      else {
        u.moving = false;
        continue;
      }
    }
    stepUnit(b, u, foes, dt, charms, rng, u.side === 'enemy' ? rage : 1);
  }

  separate(heroes);
  separate(enemies);
  stepShots(b, dt, charms, rng);
  stepMeteors(b, dt, charms, rng);

  if (!alive(b, 'enemy').length) finish(b, 'won');
  else if (!alive(b, 'hero').length) finish(b, 'lost');
}

function finish(b: Battle, result: 'won' | 'lost') {
  b.result = result;
  b.shots = [];
  if (result === 'won') sound.waveVictory();
  else sound.waveDefeat();
}

function wakePack(b: Battle, pack: number) {
  for (const u of b.units) {
    if (u.side !== 'enemy' || u.awake || u.pack !== pack) continue;
    u.awake = true;
    if (u.boss) {
      b.shake = 8;
      floatText(b, u.x, u.y - 40, ENEMIES[u.enemyId!].nameKo, '#ff6b6b', 2, 1.8);
    }
  }
}

function stepStatus(b: Battle, u: Unit, dt: number, charms: CharmId[]) {
  u.stun = Math.max(0, u.stun - dt);
  u.slow = Math.max(0, u.slow - dt);
  u.mark = Math.max(0, u.mark - dt);
  u.inspire = Math.max(0, u.inspire - dt);
  if (u.knock) {
    u.x += u.knock * dt * 8;
    u.knock *= Math.pow(0.02, dt);
    if (Math.abs(u.knock) < 0.4) u.knock = 0;
  }
  if (u.regen > 0) u.hp = Math.min(u.maxHp, u.hp + u.regen * dt);
  if (u.burn > 0) {
    u.burn -= dt;
    hurt(b, u, u.burnDps * dt, null, false, charms, true);
    if (Math.random() < dt * 9) burst(b, u.x, u.y - 8, '#ff8a2f', 1, 12, 'flame');
  }
  if (u.poisonT > 0 && u.alive) {
    u.poisonT -= dt;
    hurt(b, u, u.poison * u.poisonDps * dt, null, false, charms, true);
    if (u.poisonT <= 0) u.poison = 0;
  }
}

function stepUnit(b: Battle, u: Unit, foes: Unit[], dt: number, charms: CharmId[], rng: Rng, rage: number) {
  u.cd -= dt * (u.slow > 0 ? 0.65 : 1) * (u.inspire > 0 ? 1.25 : 1);
  if (u.side === 'hero' || u.boss) u.mana = Math.min(1, u.mana + dt * MANA_PER_SEC * u.manaRate);

  if (u.volley > 0) {
    u.volleyT -= dt;
    if (u.volleyT <= 0) {
      u.volley--;
      u.volleyT = u.classId === 'ranger' ? 0.09 : 0.22;
      volleyHit(b, u, foes, charms, rng);
    }
  }

  const target = nearest(u, foes)!;
  const d = dist(u, target);
  const reach = u.range + u.r + target.r;

  if (u.mana >= 1 && d <= reach + 40) {
    u.mana = 0;
    if (u.side === 'hero') castSkill(b, u, foes, charms, rng);
    else bossSkill(b, u, foes, charms, rng);
    return;
  }

  // Melee units line up beside their target instead of standing on top of it.
  const inReach = d <= reach && (u.range > 40 || Math.abs(u.y - target.y) < 15 + target.r);
  if (inReach) {
    u.moving = false;
    if (u.cd <= 0) {
      u.cd = 1 / u.atkSpd;
      attack(b, u, target, foes, charms, rng, rage);
      const twin = u.traits.filter((t) => t === 'twin_spell').length;
      if (twin && rng() < 0.4 * twin && target.alive) attack(b, u, target, foes, charms, rng, rage);
    }
    return;
  }
  const speed = u.speed * (u.slow > 0 ? 0.6 : 1) * (u.side === 'hero' && !target.awake ? 1.25 : 1);
  const dx = target.x - u.x - (u.range <= 40 ? (u.side === 'hero' ? 1 : -1) * (target.r + 4) : 0);
  const dy = target.y - u.y;
  const n = Math.max(1, Math.hypot(dx, dy));
  u.x += (dx / n) * speed * dt;
  u.y += (dy / n) * speed * dt * 0.8;
  u.y = Math.max(4, Math.min(GROUND_DEPTH - 4, u.y));
  u.moving = true;
  u.walk += dt * 10;
}

const has = (u: Unit, t: TraitId) => u.traits.includes(t);
const stacks = (u: Unit, t: TraitId) => u.traits.filter((x) => x === t).length;

/** Charm lists repeat an id once per level. */
const lv = (charms: CharmId[], id: CharmId) => charms.filter((c) => c === id).length;
/** Advanced jobs cast 1.5x stronger skills. */
const advSkill = (u: Unit) => (u.adv ? 1.5 : 1);

function power(u: Unit): number {
  let p = u.atk + u.bloodlust;
  if (u.inspire > 0) p *= 1.25;
  if (has(u, 'berserker_rage')) p *= 1 + 0.6 * (1 - u.hp / u.maxHp);
  return p;
}

function attack(b: Battle, u: Unit, target: Unit, foes: Unit[], charms: CharmId[], rng: Rng, scale: number) {
  u.swing = 1;
  u.hits++;
  const crit = rng() < u.crit;
  const dmg = power(u) * scale * (crit ? u.critMult : 1);

  if (has(u, 'contagious_inspiration') && rng() < 0.25) {
    alive(b, 'hero')
      .filter((a) => a !== u)
      .sort((p, q) => dist(p, u) - dist(q, u))
      .slice(0, 2)
      .forEach((a) => (a.inspire = Math.max(a.inspire, 3)));
  }

  if (u.side === 'enemy') {
    const e = ENEMIES[u.enemyId!];
    if (e.range > 40) shoot(b, u, target, u.enemyId === 'boss_beholder' ? 'ray' : 'bolt', dmg, crit, e.color);
    else {
      slash(b, target.x, target.y - 8, '#ffb4a8', 9, -1);
      strike(b, u, target, dmg, crit, charms, rng);
    }
    return;
  }

  const def = HERO_CLASSES[u.classId!];
  if (def.attackType === 'melee') {
    sound.attackMelee();
    slash(b, target.x - 2, target.y - 8, crit ? '#ffd23f' : '#ffffff', u.classId === 'barbarian' ? 15 : 10, 1);
    if (u.classId === 'barbarian') {
      for (const f of foes) if (f !== target && f.alive && dist(f, target) < 22) strike(b, u, f, dmg * 0.6, crit, charms, rng);
    }
    if (u.classId === 'fighter' && !target.boss) target.knock += 1.6;
    strike(b, u, target, dmg, crit, charms, rng);
  } else {
    if (def.attackType === 'fireball' || def.attackType === 'breath') sound.attackFireball();
    else sound.attackBow();
    shoot(b, u, target, def.attackType, dmg, crit, def.color);
  }
  if (has(u, 'divine_smite') && u.hits % 3 === 0) blast(b, u, target.x, target.y, 30, power(u) * 1.4, '#ffe9a8', charms, rng);
}

const SHOT_SPEED: Record<Shot['kind'], number> = { arrow: 260, fireball: 150, holy: 190, note: 170, breath: 190, bolt: 130, ray: 300 };

function shoot(b: Battle, u: Unit, target: Unit, kind: Shot['kind'], dmg: number, crit: boolean, color: string) {
  const dir = u.side === 'hero' ? 1 : -1;
  b.shots.push({
    kind,
    from: u,
    target,
    x: u.x + dir * (u.r + 3),
    y: u.y - (u.classId === 'dragon' ? 15 : u.boss ? 18 : 7),
    tx: target.x,
    ty: target.y - 7,
    speed: SHOT_SPEED[kind],
    dmg,
    crit,
    aoe: kind === 'fireball' ? 22 : kind === 'breath' ? 28 : 0,
    bounces: 2 * stacks(u, 'ricochet_shot'),
    hit: [],
    color,
  });
}

function stepShots(b: Battle, dt: number, charms: CharmId[], rng: Rng) {
  for (const s of b.shots) {
    if (s.target.alive) {
      s.tx = s.target.x;
      s.ty = s.target.y - 7;
    }
    const dx = s.tx - s.x;
    const dy = s.ty - s.y;
    const d = Math.hypot(dx, dy);
    const step = s.speed * dt;
    if (d > step + 2) {
      s.x += (dx / d) * step;
      s.y += (dy / d) * step;
      if ((s.kind === 'fireball' || s.kind === 'breath') && Math.random() < 0.6) burst(b, s.x, s.y, '#ff9a3d', 1, 14, 'flame');
      continue;
    }
    s.dead = true;
    if (s.aoe) {
      ring(b, s.tx, s.ty, s.color, s.aoe);
      burst(b, s.tx, s.ty, '#ff9a3d', 8, 70, 'flame');
      const side = s.from.side === 'hero' ? 'enemy' : 'hero';
      for (const f of alive(b, side)) if (dist(f, { x: s.tx, y: s.ty + 7 }) <= s.aoe + f.r) strike(b, s.from, f, s.dmg, s.crit, charms, rng);
    } else if (s.target.alive) {
      strike(b, s.from, s.target, s.dmg, s.crit, charms, rng);
      burst(b, s.tx, s.ty, s.color, 4, 50);
      if (s.bounces > 0) {
        s.hit.push(s.target.id);
        const next = nearest(s.target, alive(b, s.target.side).filter((f) => !s.hit.includes(f.id) && dist(f, s.target) < 70));
        if (next) {
          s.dead = false;
          s.target = next;
          s.bounces--;
          s.dmg *= 0.8;
        }
      }
    }
  }
  b.shots = b.shots.filter((s) => !s.dead);
}

function stepMeteors(b: Battle, dt: number, charms: CharmId[], rng: Rng) {
  for (const m of b.meteors) {
    m.t -= dt;
    if (m.t > 0) continue;
    b.shake = Math.max(b.shake, 6);
    ring(b, m.x, m.y, '#fff3c0', m.aoe * 0.7, 0.3);
    ring(b, m.x, m.y, '#ff8a2f', m.aoe * 1.15, 0.5);
    burst(b, m.x, m.y - 4, '#ff7a2f', 22, 130, 'flame');
    sound.attackFireball();
    for (const f of alive(b, 'enemy')) {
      if (dist(f, m) > m.aoe + f.r) continue;
      if (m.from) strike(b, m.from, f, m.dmg, m.crit, charms, rng);
      else hurt(b, f, m.dmg, null, false, charms);
    }
  }
  b.meteors = b.meteors.filter((m) => m.t > 0);
}

/** A direct hit: applies on-hit traits, lifesteal and crit riders, then damage. */
function strike(b: Battle, u: Unit, target: Unit, dmg: number, crit: boolean, charms: CharmId[], rng: Rng) {
  if (!target.alive) return;
  if (u.classId === 'cleric' && target.undead) dmg *= 1.5;
  if (has(u, 'executioner') && target.hp / target.maxHp <= 0.4) dmg *= 1 + 0.55 * stacks(u, 'executioner');
  if (has(u, 'giant_slayer') && (target.boss || target.r >= 8)) dmg *= 1 + 0.45 * stacks(u, 'giant_slayer');
  const dealt = hurt(b, target, dmg, u, crit, charms);
  if (u.side !== 'hero') return;
  if (u.vamp > 0 && u.alive) heal(b, u, u, dealt * u.vamp, true);
  if (has(u, 'frost_bite')) target.slow = Math.max(target.slow, 2.5);
  if (has(u, 'assassins_mark')) target.mark = 4;
  if (has(u, 'venom_blade')) {
    target.poison = Math.min(6 * stacks(u, 'venom_blade'), target.poison + 1);
    target.poisonDps = Math.max(target.poisonDps, power(u) * 0.08);
    target.poisonT = 4;
  }
  if (crit && has(u, 'fireball_mastery')) {
    target.burn = 3;
    target.burnDps = Math.max(target.burnDps, power(u) * 0.25);
    blast(b, u, target.x, target.y, 24, power(u) * 0.7, '#ff8a2f', charms, rng, target);
  }
  if (u.range <= 40 && has(u, 'ricochet_shot')) {
    const side = alive(b, 'enemy').find((f) => f !== target && dist(f, target) < 26);
    if (side) hurt(b, side, dmg * 0.5, u, false, charms);
  }
  if (has(u, 'chain_lightning') && rng() < 0.3 * stacks(u, 'chain_lightning')) {
    chain(b, u, target, power(u) * 0.6, 3, charms);
  }
}

function blast(b: Battle, u: Unit, x: number, y: number, r: number, dmg: number, color: string, charms: CharmId[], _rng: Rng, skip?: Unit) {
  ring(b, x, y, color, r + 6);
  for (const f of alive(b, 'enemy')) if (f !== skip && dist(f, { x, y }) <= r + f.r) hurt(b, f, dmg, u, false, charms);
}

function chain(b: Battle, u: Unit | null, from: Unit, dmg: number, jumps: number, charms: CharmId[]) {
  const seen = [from.id];
  const pts: [number, number][] = [[from.x, from.y - 8]];
  let cur = from;
  for (let i = 0; i < jumps; i++) {
    const next = nearest(cur, alive(b, 'enemy').filter((f) => !seen.includes(f.id) && dist(f, cur) < 85));
    if (!next) break;
    seen.push(next.id);
    pts.push([next.x, next.y - 8]);
    hurt(b, next, dmg, u, false, charms);
    cur = next;
  }
  if (pts.length > 1) {
    b.beams.push({ pts, color: '#8be9ff', life: 0, maxLife: 0.22 });
    sound.attackLightning();
  }
}

function heal(b: Battle, by: Unit, target: Unit, amount: number, quiet = false) {
  const real = Math.min(amount, target.maxHp - target.hp);
  if (real <= 0) return;
  target.hp += real;
  by.healDone += real;
  if (!quiet) {
    floatText(b, target.x, target.y - 20, `+${fmt(real)}`, '#7dff8a');
    burst(b, target.x, target.y - 8, '#a8ffb0', 5, 30, 'star');
  }
}

export const fmt = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(0)}K` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${Math.round(n)}`;

function hurt(b: Battle, u: Unit, amount: number, by: Unit | null, crit: boolean, charms: CharmId[], dot = false): number {
  if (!u.alive) return 0;
  let dmg = amount * (1 - u.dr) * (u.mark > 0 ? 1.25 : 1);
  if (!u.awake) wakePack(b, u.pack);
  if (u.shield > 0) {
    const soak = Math.min(u.shield, dmg);
    u.shield -= soak;
    dmg -= soak;
  }
  const dealt = Math.min(u.hp, dmg);
  u.hp -= dmg;
  if (by) by.dmgDone += dealt;
  if (!dot) {
    u.flash = 1;
    if (u.side === 'enemy') {
      if (crit) {
        floatText(b, u.x + (Math.random() - 0.5) * 10, u.y - u.r * 2 - 10, `${fmt(amount)}!`, '#ffd23f', 1.7, 0.8);
        sound.critHit();
      } else floatText(b, u.x + (Math.random() - 0.5) * 12, u.y - u.r * 2 - 6, fmt(amount), '#ffffff', 1, 0.6);
    }
    if (by && u.side === 'hero' && by.alive && has(u, 'thorn_mail')) hurt(b, by, power(u) * 0.6 * stacks(u, 'thorn_mail'), u, false, charms);
  }
  if (u.hp > 0) return dealt;

  if (u.side === 'hero' && charms.includes('periapt_of_revival') && !u.revived) {
    u.revived = true;
    u.hp = u.maxHp * Math.min(1, 0.25 + 0.25 * lv(charms, 'periapt_of_revival'));
    ring(b, u.x, u.y, '#ffe9a8', 40);
    floatText(b, u.x, u.y - 24, '부활!', '#ffe9a8', 1.6);
    sound.heal();
    return dealt;
  }
  u.hp = 0;
  u.alive = false;
  burst(b, u.x, u.y - 6, u.side === 'enemy' ? ENEMIES[u.enemyId!].color : '#c9c6d8', u.boss ? 40 : 12, u.boss ? 150 : 70);
  if (u.side === 'enemy') {
    b.killed++;
    b.gold += Math.max(1, Math.round(ENEMIES[u.enemyId!].gold * (1 + 0.35 * lv(charms, 'crown_of_greed'))));
    if (u.boss) {
      b.shake = 12;
      ring(b, u.x, u.y - 10, '#ffd23f', 90, 0.7);
    }
    if (by && by.alive) {
      if (has(by, 'bloodlust')) by.bloodlust += by.level * stacks(by, 'bloodlust');
      if (has(by, 'holy_nova')) {
        ring(b, by.x, by.y, '#fff3c0', 40);
        for (const a of alive(b, 'hero')) if (dist(a, by) < 70) heal(b, by, a, a.maxHp * 0.08 * stacks(by, 'holy_nova'), true);
      }
    }
  } else {
    floatText(b, u.x, u.y - 22, '쓰러짐…', '#ff8a8a', 1.1, 1.2);
  }
  return dealt;
}

// ------------------------------------------------------------------ skills

function shout(b: Battle, u: Unit, text: string, color: string) {
  floatText(b, u.x, u.y - (u.boss ? 44 : u.classId === 'dragon' ? 34 : 26), text, color, 1.4, 1.1);
}

function castSkill(b: Battle, u: Unit, foes: Unit[], charms: CharmId[], rng: Rng) {
  const def = HERO_CLASSES[u.classId!];
  const p = power(u) * advSkill(u);
  u.swing = 1;
  shout(b, u, def.skillKo, def.color);
  if (has(u, 'arcane_echo')) u.mana = 0.45 * stacks(u, 'arcane_echo');
  const party = alive(b, 'hero');

  switch (u.classId) {
    case 'fighter':
      u.shield += Math.round(u.maxHp * 0.25);
      ring(b, u.x + 10, u.y - 6, '#9cc4ff', 42);
      for (const f of foes) {
        if (dist(f, u) > 40 + f.r) continue;
        if (!f.boss) f.knock += 5;
        f.stun = Math.max(f.stun, f.boss ? 0.4 : 1.2);
        strike(b, u, f, p * 1.6, false, charms, rng);
      }
      break;
    case 'ranger':
      u.volley = 6;
      u.volleyT = 0;
      break;
    case 'wizard': {
      const c = densest(foes, 34);
      if (c) b.meteors.push({ x: c.x, y: c.y, t: 0.55, dmg: p * 3.4, aoe: 38, from: u, crit: rng() < u.crit });
      break;
    }
    case 'rogue': {
      const mark = [...foes].filter((f) => f.awake).sort((x, y) => y.range - x.range || x.hp - y.hp)[0] ?? foes[0];
      burst(b, u.x, u.y - 6, '#4c4866', 10, 50, 'puff');
      u.x = mark.x + mark.r + 9;
      u.y = Math.max(4, Math.min(GROUND_DEPTH - 4, mark.y));
      burst(b, u.x, u.y - 6, '#4c4866', 10, 50, 'puff');
      for (let i = 0; i < 3; i++) {
        slash(b, mark.x + (i - 1) * 4, mark.y - 8 - i * 3, '#ffb35c', 12, i % 2 ? 1 : -1);
        strike(b, u, mark, p * 1.1 * u.critMult, true, charms, rng);
      }
      break;
    }
    case 'cleric':
      ring(b, u.x, u.y, '#fff3c0', 90, 0.6);
      sound.heal();
      for (const a of party) heal(b, u, a, p * 1.8 + a.maxHp * 0.1);
      break;
    case 'barbarian':
      u.volley = 3;
      u.volleyT = 0;
      break;
    case 'bard':
      ring(b, u.x, u.y, '#ffb3d9', 100, 0.6);
      sound.heroBump(6);
      for (const a of party) a.inspire = Math.max(a.inspire, 5 * advSkill(u));
      break;
    case 'dragon':
      b.shake = Math.max(b.shake, 5);
      sound.attackFireball();
      for (let i = 0; i < 26; i++) burst(b, u.x + 16 + i * 5, u.y - 12 + (Math.random() - 0.5) * (8 + i * 1.6), i % 3 ? '#ff7a2f' : '#ffd23f', 2, 40, 'flame');
      for (const f of foes) {
        if (f.x < u.x - 10 || f.x > u.x + 150) continue;
        f.burn = 3;
        f.burnDps = Math.max(f.burnDps, p * 0.3);
        strike(b, u, f, p * 1.9, false, charms, rng);
      }
      break;
  }
}

function volleyHit(b: Battle, u: Unit, foes: Unit[], charms: CharmId[], rng: Rng) {
  const live = foes.filter((f) => f.alive);
  if (!live.length) return;
  u.swing = 1;
  const crit = rng() < u.crit;
  const dmg = power(u) * advSkill(u) * (crit ? u.critMult : 1);
  if (u.classId === 'ranger') {
    const near = live.filter((f) => dist(f, u) < u.range + 40);
    const target = near[Math.floor(rng() * near.length)] ?? nearest(u, live)!;
    shoot(b, u, target, 'arrow', dmg * 0.75, crit, '#b6ffb0');
    sound.attackBow();
  } else {
    slash(b, u.x, u.y - 6, '#ff8a7a', 26, u.volley % 2 ? 1 : -1);
    ring(b, u.x, u.y - 4, '#ff8a7a', 34, 0.25);
    sound.attackMelee();
    for (const f of live) if (dist(f, u) < 34 + f.r) strike(b, u, f, dmg * 1.1, crit, charms, rng);
  }
}

function bossSkill(b: Battle, u: Unit, heroes: Unit[], charms: CharmId[], rng: Rng) {
  u.swing = 1;
  b.shake = Math.max(b.shake, 6);
  switch (u.enemyId) {
    case 'boss_owlbear':
      shout(b, u, '대지 강타!', '#ffcf7a');
      ring(b, u.x - 10, u.y, '#ffcf7a', 62, 0.5);
      for (const h of heroes) {
        if (dist(h, u) > 62) continue;
        h.stun = 0.9;
        h.knock -= 5;
        hurt(b, h, u.atk * 1.2, u, false, charms);
      }
      break;
    case 'boss_beholder': {
      shout(b, u, '삼중 안광!', '#e6b3ff');
      const colors = ['#ff6b6b', '#8be9ff', '#b6ff7a'];
      [...heroes]
        .sort(() => rng() - 0.5)
        .slice(0, 3)
        .forEach((h, i) => {
          b.beams.push({ pts: [[u.x - 10, u.y - 26], [h.x, h.y - 8]], color: colors[i], life: 0, maxLife: 0.4 });
          h.slow = 3;
          hurt(b, h, u.atk * 1.5, u, false, charms);
        });
      sound.attackLightning();
      break;
    }
    case 'boss_lich': {
      shout(b, u, '망자 소환!', '#8be9ff');
      const scale = enemyScale('skeleton', b.wave);
      for (const side of [-1, 1]) {
        const e = ENEMIES.skeleton;
        b.units.push(
          blankUnit({
            side: 'enemy',
            enemyId: 'skeleton',
            undead: true,
            pack: u.pack,
            x: u.x - 34,
            y: Math.max(6, Math.min(GROUND_DEPTH - 6, u.y + side * 24)),
            r: e.r,
            maxHp: e.hp * 5 * scale.hp,
            atk: e.atk * 3.5 * scale.atk,
            atkSpd: e.atkSpd,
            range: e.range,
            speed: e.speed,
          })
        );
        b.maxEnemyHp += e.hp * 5 * scale.hp;
        b.total++;
        burst(b, u.x - 34, u.y + side * 24, '#8be9ff', 12, 60, 'puff');
      }
      break;
    }
    case 'boss_tiamat':
      shout(b, u, '오색 브레스!', '#ff8a5c');
      sound.attackFireball();
      ['#ffffff', '#6b6b8a', '#ff5d3d', '#4aa8ff', '#6be36b'].forEach((c, i) => {
        for (let k = 0; k < 12; k++) burst(b, u.x - 26 - k * 9, u.y - 30 + i * 9 + (Math.random() - 0.5) * k * 2, c, 2, 40, 'flame');
      });
      for (const h of heroes) if (h.x > u.x - 150) hurt(b, h, u.atk * 1.1, u, false, charms);
      break;
  }
}

function partyItems(b: Battle, dt: number, charms: CharmId[], rng: Rng) {
  const foes = alive(b, 'enemy').filter((e) => e.awake);
  if (!foes.length) return;
  // Item damage follows the party's strength so it stays relevant all run.
  const base = alive(b, 'hero').reduce((s, h) => s + h.atk, 0) * 0.55 + 20;
  if (charms.includes('necklace_of_fireballs') && (b.timers.fireball -= dt) <= 0) {
    b.timers.fireball = 4;
    const c = densest(foes, 30)!;
    b.meteors.push({ x: c.x, y: c.y, t: 0.5, dmg: base * 1.5 * lv(charms, 'necklace_of_fireballs'), aoe: 32, from: null, crit: false });
  }
  if (charms.includes('wand_of_lightning') && (b.timers.bolt -= dt) <= 0) {
    b.timers.bolt = 5;
    const n = lv(charms, 'wand_of_lightning');
    for (const e of [...foes].sort((p, q) => q.hp - p.hp).slice(0, 2 + n)) {
      b.beams.push({ pts: [[e.x + 14, e.y - 120], [e.x - 6, e.y - 60], [e.x + 5, e.y - 34], [e.x, e.y - 6]], color: '#8be9ff', life: 0, maxLife: 0.3 });
      hurt(b, e, base * 1.6 * n, null, true, charms);
    }
    sound.attackLightning();
  }
  if (charms.includes('scroll_of_frost') && (b.timers.frost -= dt) <= 0) {
    b.timers.frost = 6;
    for (const e of foes) {
      e.slow = Math.max(e.slow, 1.5 + lv(charms, 'scroll_of_frost'));
      burst(b, e.x, e.y - 8, '#c9f3ff', 5, 30, 'star');
    }
  }
  void rng;
}

function separate(units: Unit[]) {
  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i];
      const c = units[j];
      if (!a.alive || !c.alive) continue;
      const dx = c.x - a.x;
      const dy = (c.y - a.y) * 1.3;
      const d = Math.hypot(dx, dy) || 0.1;
      const min = a.r + c.r + 2;
      if (d >= min) continue;
      const push = (min - d) * 0.12;
      const wa = c.boss ? 1.8 : a.boss ? 0.2 : 1;
      a.x -= (dx / d) * push * wa;
      a.y -= (dy / d) * push * wa;
      c.x += (dx / d) * push * (2 - wa);
      c.y += (dy / d) * push * (2 - wa);
      a.y = Math.max(4, Math.min(GROUND_DEPTH - 4, a.y));
      c.y = Math.max(4, Math.min(GROUND_DEPTH - 4, c.y));
    }
  }
}

export const unitName = (u: Unit) => (u.classId ? heroName(u.classId, u.level, u.adv) : ENEMIES[u.enemyId!].nameKo);
