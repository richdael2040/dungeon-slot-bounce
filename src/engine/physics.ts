import { HERO_CLASSES, heroRadiusForLevel } from '../data/classes';
import { nextUid } from '../data/patterns';
import { rollFeatOptions } from '../data/upgrades';
import {
  CharmId,
  D20Event,
  FloatingText,
  HackId,
  HeroClassId,
  HeroEntity,
  LAUNCHER_X,
  LAUNCHER_Y,
  Particle,
  PendingMergeChoice,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  TableBumper,
  TablePad,
  WALL_PAD,
} from '../types/game';
import { sound } from './audio';

export const DEFAULT_TABLE_PADS: TablePad[] = [
  {
    id: 'pad_atk',
    type: 'atk',
    labelKo: 'ATK',
    subLabel: '+16%',
    x: 152,
    y: 162,
    radius: 42,
    color: '#ef4444',
  },
  {
    id: 'pad_spd',
    type: 'spd',
    labelKo: 'SPD',
    subLabel: '+15%',
    x: TABLE_WIDTH - 152,
    y: 162,
    radius: 42,
    color: '#38bdf8',
  },
  {
    id: 'pad_hp',
    type: 'hp',
    labelKo: 'HP',
    subLabel: '+20%',
    x: 152,
    y: 342,
    radius: 42,
    color: '#22c55e',
  },
  {
    id: 'pad_crit',
    type: 'crit',
    labelKo: 'CRIT',
    subLabel: '+10%',
    x: TABLE_WIDTH - 152,
    y: 342,
    radius: 42,
    color: '#f59e0b',
  },
  {
    id: 'pad_center',
    type: 'center_d20',
    labelKo: 'd20',
    subLabel: '×2',
    x: TABLE_WIDTH / 2,
    y: 252,
    radius: 46,
    color: '#facc15',
  },
];

export function createInitialBumpers(): TableBumper[] {
  return [
    { id: 'b1', x: 252, y: 126, radius: 16, hitFlash: 0 },
    { id: 'b2', x: TABLE_WIDTH - 252, y: 126, radius: 16, hitFlash: 0 },
    { id: 'b3', x: 252, y: 374, radius: 16, hitFlash: 0 },
    { id: 'b4', x: TABLE_WIDTH - 252, y: 374, radius: 16, hitFlash: 0 },
  ];
}

export function createHeroEntity(
  classId: HeroClassId,
  level: number,
  x: number,
  y: number,
  vx = 0,
  vy = 0
): HeroEntity {
  const def = HERO_CLASSES[classId];
  return {
    id: nextUid('hero'),
    classId,
    level,
    x,
    y,
    vx,
    vy,
    homeX: x,
    homeY: y,
    radius: heroRadiusForLevel(classId, level),
    padAtkMult: 1,
    padSpdMult: 1,
    padCritAdd: 0,
    padHpMult: 1,
    centerMult: 1,
    d20Nat20Count: 0,
    bumpCount: 0,
    bumpSynergies: [],
    feats: [],
    triggeredPadsThisWave: [],
    killAtkBonus: 0,
    hp: def.baseHp,
    maxHp: def.baseHp,
    shield: 0,
    atkCooldown: 0,
    alive: true,
    revivedThisWave: false,
    bardInspireTimer: 0,
    hitFlash: 0,
    attackFlash: 0,
    mergeGlow: 0,
    facingAngle: 0,
    walkPhase: Math.random() * Math.PI * 2,
    isMoving: false,
    formationX: x,
    formationY: y,
    totalDamageDealt: 0,
  };
}

export interface BounceSimulationState {
  heroes: HeroEntity[];
  bumpers: TableBumper[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  pairCooldowns: Record<string, number>;
  comboCount: number;
  screenShake: number;
  hitstopTimer: number;
  pendingMerges: PendingMergeChoice[];
  d20Events: D20Event[];
  goldEarned: number;
  isSettled: boolean;
}

export function createBounceState(heroes: HeroEntity[]): BounceSimulationState {
  // Reset per-wave pad triggers and restore heroes to their home tabletop positions
  const restored = heroes.map((h) => ({
    ...h,
    x: clamp(h.homeX, WALL_PAD + h.radius + 4, TABLE_WIDTH - WALL_PAD - h.radius - 4),
    y: clamp(h.homeY, WALL_PAD + h.radius + 4, TABLE_HEIGHT - 96 - h.radius),
    vx: 0,
    vy: 0,
    triggeredPadsThisWave: [],
    alive: true,
    revivedThisWave: false,
    bardInspireTimer: 0,
    hitFlash: 0,
    attackFlash: 0,
  }));

  return {
    heroes: restored,
    bumpers: createInitialBumpers(),
    particles: [],
    floatingTexts: [],
    pairCooldowns: {},
    comboCount: 0,
    screenShake: 0,
    hitstopTimer: 0,
    pendingMerges: [],
    d20Events: [],
    goldEarned: 0,
    isSettled: true,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function spawnBurstParticles(
  particles: Particle[],
  x: number,
  y: number,
  color: string,
  count = 14,
  speed = 160,
  kind: Particle['kind'] = 'spark'
) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const spd = speed * (0.45 + Math.random() * 0.85);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      radius: kind === 'ring' ? 8 : 2.5 + Math.random() * 3.5,
      color,
      alpha: 1,
      life: 0,
      maxLife: 0.35 + Math.random() * 0.35,
      kind,
    });
  }
}

export function spawnShockwaveRing(
  particles: Particle[],
  x: number,
  y: number,
  color: string,
  maxRadius = 90
) {
  particles.push({
    x,
    y,
    vx: maxRadius, // encode expansion target radius in vx for ring particles
    vy: 0,
    radius: 10,
    color,
    alpha: 0.95,
    life: 0,
    maxLife: 0.42,
    kind: 'ring',
  });
}

export function pushFloatText(
  list: FloatingText[],
  x: number,
  y: number,
  text: string,
  color: string,
  size = 14,
  bold = true
) {
  list.push({
    id: nextUid('ft'),
    x: x + (Math.random() - 0.5) * 14,
    y,
    vy: -42,
    text,
    color,
    size,
    life: 0,
    maxLife: 1.05,
    bold,
  });
}

export function launchHeroOntoTable(
  state: BounceSimulationState,
  classId: HeroClassId,
  level: number,
  vx: number,
  vy: number,
  hacks: HackId[],
  isFirstLaunchThisWave: boolean
): HeroEntity {
  const hero = createHeroEntity(classId, level, LAUNCHER_X, LAUNCHER_Y, vx, vy);
  state.heroes.push(hero);
  state.comboCount = 0;
  state.isSettled = false;

  spawnBurstParticles(state.particles, LAUNCHER_X, LAUNCHER_Y, HERO_CLASSES[classId].accentColor, 10, 120);

  // Mirror Launcher Hack: spawn an extra Lv.1 clone slightly offset on first launch!
  if (isFirstLaunchThisWave && hacks.includes('twin_launch')) {
    const angle = Math.atan2(vy, vx);
    const speed = Math.hypot(vx, vy);
    const offsetAngle = angle + (angle < -Math.PI / 2 ? 0.16 : -0.16);
    const mirror = createHeroEntity(
      classId,
      1,
      LAUNCHER_X + Math.cos(offsetAngle) * 28,
      LAUNCHER_Y + Math.sin(offsetAngle) * 28,
      Math.cos(offsetAngle) * speed * 0.92,
      Math.sin(offsetAngle) * speed * 0.92
    );
    state.heroes.push(mirror);
    pushFloatText(state.floatingTexts, LAUNCHER_X, LAUNCHER_Y - 26, '🪞 미러 환영 발사!', '#c084fc', 14);
  }

  sound.launch();
  return hero;
}

export function triggerSacrificeBlast(
  state: BounceSimulationState,
  heroId: string,
  hacks: HackId[]
): { sacrificed: HeroEntity; refundClassId?: HeroClassId; refundGold: number } | null {
  const idx = state.heroes.findIndex((h) => h.id === heroId);
  if (idx === -1) return null;
  const sacrificed = state.heroes[idx];
  state.heroes.splice(idx, 1);

  const blastRadius = 380;
  const blastPower = 660;

  for (const h of state.heroes) {
    const dx = h.x - sacrificed.x;
    const dy = h.y - sacrificed.y;
    const dist = Math.max(18, Math.hypot(dx, dy));
    const falloff = Math.max(0.45, 1 - dist / blastRadius);
    const nx = dx / dist;
    const ny = dy / dist;
    h.vx += nx * blastPower * falloff;
    h.vy += ny * blastPower * falloff;
  }

  state.screenShake = Math.max(state.screenShake, 14);
  state.isSettled = false;
  state.comboCount = 0;

  spawnShockwaveRing(state.particles, sacrificed.x, sacrificed.y, '#ff5c33', 240);
  spawnBurstParticles(state.particles, sacrificed.x, sacrificed.y, '#fbbf24', 28, 280, 'flame');
  pushFloatText(state.floatingTexts, sacrificed.x, sacrificed.y - 10, '💥 희생 대폭발!', '#ff6b4a', 18);
  sound.sacrificeBlast();

  let refundClassId: HeroClassId | undefined;
  let refundGold = 0;
  if (hacks.includes('sacrifice_refund')) {
    refundClassId = sacrificed.classId;
    refundGold = 15;
    state.goldEarned += refundGold;
    pushFloatText(state.floatingTexts, sacrificed.x, sacrificed.y + 18, '+15G & 영혼 환급!', '#fde047', 14);
  }

  return { sacrificed, refundClassId, refundGold };
}

export function stepBouncePhysics(
  state: BounceSimulationState,
  dt: number,
  hacks: HackId[],
  charms: CharmId[],
  rng: () => number = Math.random
): void {
  const clampedDt = Math.min(dt, 0.04);

  // Decay visual timers even during hitstop
  state.screenShake = Math.max(0, state.screenShake - clampedDt * 34);
  updateParticlesAndText(state.particles, state.floatingTexts, clampedDt);

  for (const b of state.bumpers) {
    b.hitFlash = Math.max(0, b.hitFlash - clampedDt * 4.5);
  }
  for (const h of state.heroes) {
    h.mergeGlow = Math.max(0, h.mergeGlow - clampedDt * 1.8);
    h.hitFlash = Math.max(0, h.hitFlash - clampedDt * 5);
  }

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - clampedDt);
    return;
  }

  // Cooldown decay for bump pairs
  for (const key of Object.keys(state.pairCooldowns)) {
    state.pairCooldowns[key] -= clampedDt;
    if (state.pairCooldowns[key] <= 0) delete state.pairCooldowns[key];
  }

  const substeps = 4;
  const subDt = clampedDt / substeps;
  const superElastic = hacks.includes('super_elastic');
  const restitution = superElastic ? 0.96 : 0.85;
  const wallRestitution = superElastic ? 0.93 : 0.82;
  const dragPerFrame = superElastic ? 0.989 : 0.981;
  const dragFactor = Math.pow(dragPerFrame, subDt * 60);
  const padMult = hacks.includes('pad_overcharge') ? 1.6 : 1.0;

  const minX = WALL_PAD;
  const maxX = TABLE_WIDTH - WALL_PAD;
  const minY = WALL_PAD;
  const maxY = TABLE_HEIGHT - 44;

  for (let s = 0; s < substeps; s++) {
    // 1. Integrate velocities & drag
    for (const h of state.heroes) {
      h.x += h.vx * subDt;
      h.y += h.vy * subDt;
      h.vx *= dragFactor;
      h.vy *= dragFactor;

      const spd = Math.hypot(h.vx, h.vy);
      if (spd < 11) {
        h.vx = 0;
        h.vy = 0;
      } else if (spd > 1100) {
        h.vx = (h.vx / spd) * 1100;
        h.vy = (h.vy / spd) * 1100;
      }

      // 2. Wall collisions
      if (h.x - h.radius < minX) {
        h.x = minX + h.radius;
        h.vx = Math.abs(h.vx) * wallRestitution;
        if (Math.abs(h.vx) > 65) sound.wallBounce();
      } else if (h.x + h.radius > maxX) {
        h.x = maxX - h.radius;
        h.vx = -Math.abs(h.vx) * wallRestitution;
        if (Math.abs(h.vx) > 65) sound.wallBounce();
      }

      if (h.y - h.radius < minY) {
        h.y = minY + h.radius;
        h.vy = Math.abs(h.vy) * wallRestitution;
        if (Math.abs(h.vy) > 65) sound.wallBounce();
      } else if (h.y + h.radius > maxY) {
        h.y = maxY - h.radius;
        h.vy = -Math.abs(h.vy) * wallRestitution;
        if (Math.abs(h.vy) > 65) sound.wallBounce();
      }

      // 3. Arcane Bumper collisions
      for (const b of state.bumpers) {
        const dx = h.x - b.x;
        const dy = h.y - b.y;
        const dist = Math.hypot(dx, dy);
        const minDist = h.radius + b.radius;
        if (dist < minDist && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          h.x = b.x + nx * (minDist + 0.5);
          h.y = b.y + ny * (minDist + 0.5);

          const vn = h.vx * nx + h.vy * ny;
          if (vn < 0) {
            const boost = superElastic ? 1.24 : 1.12;
            h.vx -= (1 + boost) * vn * nx;
            h.vy -= (1 + boost) * vn * ny;
            // Ensure snappy minimum kick off bumpers
            const newSpd = Math.hypot(h.vx, h.vy);
            if (newSpd < 260) {
              h.vx = nx * 260;
              h.vy = ny * 260;
            }
          }

          if (b.hitFlash < 0.4) {
            b.hitFlash = 1.0;
            const bonusGold = charms.includes('crown_of_greed') ? 4 : 1;
            state.goldEarned += bonusGold;
            spawnBurstParticles(state.particles, b.x, b.y, '#fcd34d', 8, 130);
            pushFloatText(state.floatingTexts, b.x, b.y - 16, `+${bonusGold}G`, '#fde047', 12);
            sound.bumperHit();
          }
        }
      }

      // 4. Stat Pads & Center d20 Bullseye
      if (Math.hypot(h.vx, h.vy) > 5 || h.triggeredPadsThisWave.length === 0) {
        for (const pad of DEFAULT_TABLE_PADS) {
          if (h.triggeredPadsThisWave.includes(pad.id)) continue;
          const dist = Math.hypot(h.x - pad.x, h.y - pad.y);
          if (dist < pad.radius + h.radius * 0.45) {
            h.triggeredPadsThisWave.push(pad.id);
            applyPadEffect(state, h, pad, padMult, hacks, rng);
          }
        }
      }
    }

    // 5. Hero-Hero collisions (Bump Synergy OR Same Class+Level Merge!)
    const mergedIndices = new Set<number>();

    for (let i = 0; i < state.heroes.length; i++) {
      if (mergedIndices.has(i)) continue;
      for (let j = i + 1; j < state.heroes.length; j++) {
        if (mergedIndices.has(j)) continue;
        const a = state.heroes[i];
        const b = state.heroes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;

        if (dist < minDist) {
          // Check MERGE condition: same class AND same level!
          if (a.classId === b.classId && a.level === b.level) {
            mergeHeroes(state, a, b);
            mergedIndices.add(j);
            break;
          }

          // Elastic bounce separation
          const nx = dist > 0.001 ? dx / dist : 1;
          const ny = dist > 0.001 ? dy / dist : 0;
          const overlap = minDist - dist;
          a.x -= nx * overlap * 0.52;
          a.y -= ny * overlap * 0.52;
          b.x += nx * overlap * 0.52;
          b.y += ny * overlap * 0.52;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;

          if (velAlongNormal < 0) {
            const massA = a.radius * a.radius;
            const massB = b.radius * b.radius;
            const jImpulse = (-(1 + restitution) * velAlongNormal) / (1 / massA + 1 / massB);
            const ix = jImpulse * nx;
            const iy = jImpulse * ny;

            a.vx -= ix / massA;
            a.vy -= iy / massA;
            b.vx += ix / massB;
            b.vy += iy / massB;

            // Trigger Bump Synergy if moving fast enough & off cooldown
            const impactSpeed = Math.abs(velAlongNormal);
            const pairKey = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
            if (impactSpeed > 45 && !state.pairCooldowns[pairKey]) {
              state.pairCooldowns[pairKey] = 0.45;
              handleHeroBumpSynergy(state, a, b);
            }
          }
        }
      }
    }

    if (mergedIndices.size > 0) {
      state.heroes = state.heroes.filter((_, idx) => !mergedIndices.has(idx));
    }
  }

  // Check if all orbs have settled
  let moving = false;
  for (const h of state.heroes) {
    if (Math.hypot(h.vx, h.vy) > 12) {
      moving = true;
    } else {
      // Save settled home coordinates for battle & next wave
      h.homeX = h.x;
      h.homeY = h.y;
    }
  }
  state.isSettled = !moving;
}

function applyPadEffect(
  state: BounceSimulationState,
  h: HeroEntity,
  pad: TablePad,
  padMult: number,
  hacks: HackId[],
  rng: () => number
) {
  if (pad.type === 'atk') {
    const bonus = 0.16 * padMult;
    h.padAtkMult = +(h.padAtkMult + bonus).toFixed(2);
    pushFloatText(state.floatingTexts, h.x, h.y - 20, `⚔️ ATK +${Math.round(bonus * 100)}%`, pad.color, 13);
    spawnBurstParticles(state.particles, h.x, h.y, pad.color, 10, 110);
    sound.padActivate();
  } else if (pad.type === 'spd') {
    const bonus = 0.15 * padMult;
    h.padSpdMult = +(h.padSpdMult + bonus).toFixed(2);
    pushFloatText(state.floatingTexts, h.x, h.y - 20, `⚡ SPD +${Math.round(bonus * 100)}%`, pad.color, 13);
    spawnBurstParticles(state.particles, h.x, h.y, pad.color, 10, 110);
    sound.padActivate();
  } else if (pad.type === 'hp') {
    const bonus = 0.2 * padMult;
    h.padHpMult = +(h.padHpMult + bonus).toFixed(2);
    pushFloatText(state.floatingTexts, h.x, h.y - 20, `❤️ HP +${Math.round(bonus * 100)}%`, pad.color, 13);
    spawnBurstParticles(state.particles, h.x, h.y, pad.color, 10, 110);
    sound.padActivate();
  } else if (pad.type === 'crit') {
    const bonus = 0.1 * padMult;
    h.padCritAdd = +(h.padCritAdd + bonus).toFixed(2);
    pushFloatText(state.floatingTexts, h.x, h.y - 20, `🎯 CRIT +${Math.round(bonus * 100)}%`, pad.color, 13);
    spawnBurstParticles(state.particles, h.x, h.y, pad.color, 10, 110);
    sound.padActivate();
  } else if (pad.type === 'center_d20') {
    const targetMult = hacks.includes('bullseye_triple') ? 3 : 2;
    const roll = Math.floor(rng() * 20) + 1;
    const nat20Threshold = hacks.includes('expanded_crit_18') ? 18 : 20;
    const isNat20 = roll >= nat20Threshold;
    const isNat1 = roll === 1;

    if (!isNat1) {
      h.centerMult = Math.max(h.centerMult, targetMult);
    } else {
      // Nat 1 hilarious D&D flavor: still gets +10G consolation & slight bounce!
      state.goldEarned += 10;
    }

    if (isNat20) {
      h.d20Nat20Count += 1;
      h.mergeGlow = 1.0;
      state.screenShake = Math.max(state.screenShake, 10);
      spawnShockwaveRing(state.particles, pad.x, pad.y, '#ffd700', 150);
      spawnBurstParticles(state.particles, pad.x, pad.y, '#ffd700', 24, 220, 'star');
      pushFloatText(state.floatingTexts, h.x, h.y - 28, `🎲 NAT ${roll}! ×${targetMult} & 축복!`, '#ffd700', 17);
      state.d20Events.push({
        id: nextUid('d20'),
        roll,
        titleKo: `NATURAL ${roll}! 전설의 크리티컬!`,
        descKo: `${HERO_CLASSES[h.classId].nameKo} 중앙 ×${targetMult} 배율 + 영구 전체 스탯 +25%!`,
        isNat20: true,
        isNat1: false,
      });
    } else if (isNat1) {
      pushFloatText(state.floatingTexts, h.x, h.y - 24, `🎲 NAT 1... 대실패 (+10G 위로금)`, '#f87171', 14);
      state.d20Events.push({
        id: nextUid('d20'),
        roll,
        titleKo: 'NATURAL 1... 펌블!',
        descKo: '주사위가 빗나갔지만 DM이 위로금 +10G를 쥐여줍니다.',
        isNat20: false,
        isNat1: true,
      });
    } else {
      spawnShockwaveRing(state.particles, pad.x, pad.y, '#facc15', 100);
      spawnBurstParticles(state.particles, pad.x, pad.y, '#fde047', 16, 160, 'star');
      pushFloatText(state.floatingTexts, h.x, h.y - 24, `🎲 d20(${roll}) 중앙 ×${targetMult}!`, '#facc15', 15);
    }
    sound.d20Roll(isNat20);
  }
}

function handleHeroBumpSynergy(state: BounceSimulationState, a: HeroEntity, b: HeroEntity) {
  state.comboCount += 1;
  a.bumpCount += 1;
  b.bumpCount += 1;
  a.hitFlash = 0.65;
  b.hitFlash = 0.65;

  // Share class specialties (cap at 8 synergies per hero so scaling stays clean)
  if (a.bumpSynergies.length < 8) a.bumpSynergies.push(b.classId);
  if (b.bumpSynergies.length < 8) b.bumpSynergies.push(a.classId);

  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2;
  spawnBurstParticles(state.particles, midX, midY, '#f8fafc', 8, 130);

  const buffName = HERO_CLASSES[b.classId].bumpBuffNameKo;
  pushFloatText(
    state.floatingTexts,
    midX,
    midY - 12,
    state.comboCount >= 2 ? `${state.comboCount}× BUMP! ${buffName}` : `BUMP! ${buffName}`,
    HERO_CLASSES[b.classId].accentColor,
    state.comboCount >= 3 ? 15 : 12
  );

  sound.heroBump(state.comboCount);
}

function mergeHeroes(state: BounceSimulationState, survivor: HeroEntity, consumed: HeroEntity) {
  survivor.level += 1;
  survivor.x = (survivor.x + consumed.x) / 2;
  survivor.y = (survivor.y + consumed.y) / 2;
  survivor.vx = (survivor.vx + consumed.vx) * 0.45;
  survivor.vy = (survivor.vy + consumed.vy) * 0.45;
  survivor.radius = heroRadiusForLevel(survivor.classId, survivor.level);

  // Merge accumulated stats generously!
  survivor.padAtkMult = +(survivor.padAtkMult + (consumed.padAtkMult - 1) * 0.85).toFixed(2);
  survivor.padSpdMult = +(survivor.padSpdMult + (consumed.padSpdMult - 1) * 0.85).toFixed(2);
  survivor.padHpMult = +(survivor.padHpMult + (consumed.padHpMult - 1) * 0.85).toFixed(2);
  survivor.padCritAdd = +(survivor.padCritAdd + consumed.padCritAdd * 0.85).toFixed(2);
  survivor.centerMult = Math.max(survivor.centerMult, consumed.centerMult);
  survivor.d20Nat20Count += consumed.d20Nat20Count;
  survivor.killAtkBonus += consumed.killAtkBonus;
  survivor.bumpCount += consumed.bumpCount;

  // Inherit unique/combined feats & bump synergies
  for (const f of consumed.feats) {
    if (survivor.feats.length < 8) survivor.feats.push(f);
  }
  for (const s of consumed.bumpSynergies) {
    if (survivor.bumpSynergies.length < 8) survivor.bumpSynergies.push(s);
  }

  survivor.mergeGlow = 1.0;
  survivor.homeX = survivor.x;
  survivor.homeY = survivor.y;

  state.hitstopTimer = 0.085;
  state.screenShake = Math.max(state.screenShake, 11);

  const def = HERO_CLASSES[survivor.classId];
  spawnShockwaveRing(state.particles, survivor.x, survivor.y, '#ffd700', 115);
  spawnBurstParticles(state.particles, survivor.x, survivor.y, def.accentColor, 22, 220, 'star');
  spawnBurstParticles(state.particles, survivor.x, survivor.y, '#ffd700', 14, 170, 'spark');

  pushFloatText(
    state.floatingTexts,
    survivor.x,
    survivor.y - 26,
    `★ MERGE! ${def.nameKo} Lv.${survivor.level} ★`,
    '#ffd700',
    17
  );

  const options = rollFeatOptions(survivor.feats, 3);
  if (options.length > 0) {
    state.pendingMerges.push({
      heroId: survivor.id,
      heroClassId: survivor.classId,
      newLevel: survivor.level,
      options,
    });
  }

  sound.merge(survivor.level);
}

export function updateParticlesAndText(
  particles: Particle[],
  floatingTexts: FloatingText[],
  dt: number
) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      particles.splice(i, 1);
      continue;
    }
    const t = p.life / p.maxLife;
    p.alpha = 1 - t;
    if (p.kind === 'ring') {
      p.radius = 10 + (p.vx - 10) * (1 - Math.pow(1 - t, 3));
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.92, dt * 60);
      p.vy *= Math.pow(0.92, dt * 60);
    }
  }

  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const f = floatingTexts[i];
    f.life += dt;
    if (f.life >= f.maxLife) {
      floatingTexts.splice(i, 1);
      continue;
    }
    f.y += f.vy * dt;
    f.vy *= Math.pow(0.95, dt * 60);
  }
}

/**
 * Compute dotted aim trajectory including 1 wall bounce for crisp slingshot aiming.
 */
export function predictAimTrajectory(
  startX: number,
  startY: number,
  vx: number,
  vy: number,
  radius = 20,
  steps = 36
): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  let x = startX;
  let y = startY;
  let cvx = vx;
  let cvy = vy;
  const stepDt = 0.018;
  let bounces = 0;

  for (let i = 0; i < steps; i++) {
    x += cvx * stepDt;
    y += cvy * stepDt;

    if (x - radius < WALL_PAD) {
      x = WALL_PAD + radius;
      cvx = Math.abs(cvx);
      bounces++;
    } else if (x + radius > TABLE_WIDTH - WALL_PAD) {
      x = TABLE_WIDTH - WALL_PAD - radius;
      cvx = -Math.abs(cvx);
      bounces++;
    }
    if (y - radius < WALL_PAD) {
      y = WALL_PAD + radius;
      cvy = Math.abs(cvy);
      bounces++;
    }
    pts.push({ x, y });
    if (bounces > 1) break;
  }
  return pts;
}
