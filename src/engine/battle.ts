import { getEffectiveHeroStats, HERO_CLASSES } from '../data/classes';
import { nextUid } from '../data/patterns';
import { ENEMIES, getWaveDef, getWaveDifficultyMult } from '../data/waves';
import {
  CharmId,
  EnemyEntity,
  EnemyTypeId,
  FloatingText,
  HackId,
  HeroClassId,
  HeroEntity,
  LANE_MAX_Y,
  LANE_MIN_Y,
  LightningArc,
  Particle,
  Projectile,
  RETREAT_LINE_X,
  TABLE_WIDTH,
} from '../types/game';
import { sound } from './audio';
import { pushFloatText, spawnBurstParticles, spawnShockwaveRing, updateParticlesAndText } from './physics';

export interface ScheduledSpawn {
  time: number;
  typeId: EnemyTypeId;
}

export interface BattleState {
  wave: number;
  elapsed: number;
  scrollX: number;
  distanceMeters: number;
  isMarching: boolean;
  bossEntered: boolean;
  heroes: HeroEntity[];
  enemies: EnemyEntity[];
  projectiles: Projectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  lightningArcs: LightningArc[];
  spawnQueue: ScheduledSpawn[];
  totalEnemiesCount: number;
  killedCount: number;
  goldEarned: number;
  screenShake: number;
  heroAttackCounts: Record<string, number>;
  // Charm global timers
  charmFireballTimer: number;
  charmLightningTimer: number;
  charmFrostTimer: number;
  dustTimer: number;
  status: 'running' | 'victory' | 'defeat';
  defeatReasonKo?: string;
}

function getFormationRank(classId: HeroClassId): 'front' | 'mid' | 'back' {
  if (classId === 'fighter' || classId === 'barbarian' || classId === 'rogue') return 'front';
  if (classId === 'cleric' || classId === 'bard' || classId === 'dragon') return 'mid';
  return 'back';
}

export function createBattleState(
  tableHeroes: HeroEntity[],
  wave: number,
  charms: CharmId[],
  hacks: HackId[]
): BattleState {
  const waveDef = getWaveDef(wave);
  const spawnQueue: ScheduledSpawn[] = [];

  for (const entry of waveDef.spawns) {
    for (let i = 0; i < entry.count; i++) {
      spawnQueue.push({
        time: entry.startDelay + i * entry.delayBetween,
        typeId: entry.typeId,
      });
    }
  }
  spawnQueue.sort((a, b) => a.time - b.time);

  // Arrange party cleanly into side-scrolling RPG ranks (Backline -> Midline -> Vanguard)
  const grouped: Record<'front' | 'mid' | 'back', HeroEntity[]> = {
    front: [],
    mid: [],
    back: [],
  };
  for (const h of tableHeroes) {
    grouped[getFormationRank(h.classId)].push(h);
  }

  const rankBaseX: Record<'front' | 'mid' | 'back', number> = {
    front: 230,
    mid: 158,
    back: 92,
  };

  const laneSpan = LANE_MAX_Y - LANE_MIN_Y - 36;
  const heroes: HeroEntity[] = [];

  (['back', 'mid', 'front'] as const).forEach((rank) => {
    const list = grouped[rank];
    list.forEach((h, idx) => {
      const stats = getEffectiveHeroStats(h, charms, hacks);
      const hasFighterSyn = h.bumpSynergies.includes('fighter');
      const hasSentinel = h.feats.includes('sentinel_shield');
      const startShield =
        (hasFighterSyn ? Math.round(stats.maxHp * 0.16) : 0) +
        (hasSentinel ? Math.round(stats.maxHp * 0.3) : 0);

      const t = list.length === 1 ? 0.5 : idx / (list.length - 1);
      const fy = LANE_MIN_Y + 18 + t * laneSpan;
      const fx = rankBaseX[rank] + (idx % 2 === 0 ? 10 : -10);

      heroes.push({
        ...h,
        x: fx - 35, // Enter striding forward from slightly left!
        y: fy,
        vx: 0,
        vy: 0,
        formationX: fx,
        formationY: fy,
        hp: stats.maxHp,
        maxHp: stats.maxHp,
        shield: startShield,
        atkCooldown: Math.random() * 0.2,
        alive: true,
        revivedThisWave: false,
        bardInspireTimer: 0,
        hitFlash: 0,
        attackFlash: 0,
        facingAngle: 0,
        walkPhase: idx * 1.1,
        isMoving: true,
        totalDamageDealt: 0,
      });
    });
  });

  return {
    wave,
    elapsed: 0,
    scrollX: 0,
    distanceMeters: 0,
    isMarching: true,
    bossEntered: false,
    heroes,
    enemies: [],
    projectiles: [],
    particles: [],
    floatingTexts: [],
    lightningArcs: [],
    spawnQueue,
    totalEnemiesCount: spawnQueue.length,
    killedCount: 0,
    goldEarned: 0,
    screenShake: 0,
    heroAttackCounts: {},
    charmFireballTimer: 3.0,
    charmLightningTimer: 3.8,
    charmFrostTimer: 4.5,
    dustTimer: 0,
    status: heroes.length === 0 ? 'defeat' : 'running',
    defeatReasonKo: heroes.length === 0 ? '출전한 영웅이 없습니다!' : undefined,
  };
}

function createEnemyEntity(
  typeId: EnemyTypeId,
  wave: number,
  x: number,
  y: number
): EnemyEntity {
  const def = ENEMIES[typeId];
  const diff = getWaveDifficultyMult(wave);
  const hp = Math.round(def.hp * diff);
  const atk = Math.round(def.atk * Math.pow(diff, 0.85));

  return {
    id: nextUid('enemy'),
    typeId,
    nameKo: def.nameKo,
    isBoss: !!def.isBoss,
    isUndead: !!def.isUndead,
    ranged: !!def.ranged,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: def.radius,
    hp,
    maxHp: hp,
    atk,
    speed: def.speed * 1.28, // Snappy side-scrolling advance pace
    range: def.range,
    atkSpd: def.atkSpd,
    atkCooldown: 0.35,
    specialCooldown: def.specialCooldown ?? 999,
    goldDrop: def.goldDrop,
    color: def.color,
    accentColor: def.accentColor,
    alive: true,
    hitFlash: 0,
    slowTimer: 0,
    burnTimer: 0,
    burnDps: 0,
    poisonStacks: 0,
    poisonTimer: 0,
    markedTimer: 0,
    walkPhase: Math.random() * Math.PI * 2,
    attackFlash: 0,
  };
}

export function stepBattleState(
  state: BattleState,
  dt: number,
  charms: CharmId[],
  hacks: HackId[],
  rng: () => number = Math.random
): void {
  if (state.status !== 'running') return;
  const clampedDt = Math.min(dt, 0.05);
  state.elapsed += clampedDt;
  state.screenShake = Math.max(0, state.screenShake - clampedDt * 30);

  updateParticlesAndText(state.particles, state.floatingTexts, clampedDt);
  for (let i = state.lightningArcs.length - 1; i >= 0; i--) {
    state.lightningArcs[i].life += clampedDt;
    if (state.lightningArcs[i].life >= state.lightningArcs[i].maxLife) {
      state.lightningArcs.splice(i, 1);
    }
  }

  // 1. Spawn scheduled enemies from the RIGHT side of the dungeon corridor
  while (state.spawnQueue.length > 0 && state.spawnQueue[0].time <= state.elapsed) {
    const next = state.spawnQueue.shift()!;
    const isBoss = !!ENEMIES[next.typeId].isBoss;
    const spawnX = isBoss ? TABLE_WIDTH + 34 : TABLE_WIDTH + 18 + rng() * 38;
    const spawnY = isBoss
      ? (LANE_MIN_Y + LANE_MAX_Y) / 2
      : LANE_MIN_Y + 18 + rng() * (LANE_MAX_Y - LANE_MIN_Y - 36);
    const enemy = createEnemyEntity(next.typeId, state.wave, spawnX, spawnY);
    state.enemies.push(enemy);
    spawnBurstParticles(state.particles, TABLE_WIDTH - 14, spawnY, enemy.accentColor, isBoss ? 22 : 8, isBoss ? 170 : 85);
    if (isBoss) {
      state.bossEntered = true;
      state.screenShake = Math.max(state.screenShake, 11);
      pushFloatText(state.floatingTexts, TABLE_WIDTH - 180, spawnY - 46, `⚠️ ${enemy.nameKo} 출현!`, '#ff4d4d', 18);
    }
  }

  // 2. Global Magic Charm periodic effects
  stepGlobalCharms(state, clampedDt, charms);

  const aliveHeroes = state.heroes.filter((h) => h.alive);
  if (aliveHeroes.length === 0) {
    state.status = 'defeat';
    state.defeatReasonKo = '던전 원정대 영웅들이 모두 쓰러졌습니다!';
    sound.waveDefeat();
    return;
  }

  const aliveEnemies = state.enemies.filter((e) => e.alive);

  // 3. Forward Camera Scroll — Party marches steadily deeper into the dungeon!
  const anyCloseClash = aliveEnemies.some((e) => e.x < 420);
  const anyBossActive = aliveEnemies.some((e) => e.isBoss && e.x < 560);
  const marchSpeed =
    aliveEnemies.length === 0
      ? 150 // Fast forward sprint between packs!
      : anyBossActive
        ? 18 // Dramatic slow push during Boss showdown
        : anyCloseClash
          ? 42 // Steady forward pressure while clashing
          : 118; // Brisk forward march toward approaching monsters!

  state.isMarching = marchSpeed >= 35;
  state.scrollX += marchSpeed * clampedDt;
  state.distanceMeters += (marchSpeed * clampedDt) / 28;

  // Footstep dust puffs while marching forward!
  state.dustTimer -= clampedDt;
  if (state.dustTimer <= 0 && marchSpeed >= 40) {
    state.dustTimer = 0.14;
    const walker = aliveHeroes[Math.floor(rng() * aliveHeroes.length)];
    if (walker && walker.classId !== 'dragon') {
      state.particles.push({
        x: walker.x - 10,
        y: walker.y + walker.radius * 0.75,
        vx: -marchSpeed * 0.55 - rng() * 20,
        vy: -12 - rng() * 14,
        radius: 3 + rng() * 2.5,
        color: '#a8a29e',
        alpha: 0.55,
        life: 0,
        maxLife: 0.42,
        kind: 'smoke',
      });
    }
  }

  // 4. Update Heroes — Stride forward, charge into monsters, hold formation behind vanguard!
  for (const h of aliveHeroes) {
    h.hitFlash = Math.max(0, h.hitFlash - clampedDt * 5);
    h.attackFlash = Math.max(0, h.attackFlash - clampedDt * 6);
    h.bardInspireTimer = Math.max(0, h.bardInspireTimer - clampedDt);
    h.atkCooldown = Math.max(0, h.atkCooldown - clampedDt);

    const def = HERO_CLASSES[h.classId];
    const stats = getEffectiveHeroStats(h, charms, hacks);

    let rageMult = 1;
    if (h.feats.includes('berserker_rage')) {
      const missingRatio = 1 - h.hp / Math.max(1, stats.maxHp);
      rageMult = 1 + missingRatio * 0.6;
    }

    const target = findPreferredEnemy(h, aliveEnemies);

    // Cleric heal priority when an ally is injured
    if (h.classId === 'cleric' && h.atkCooldown <= 0) {
      const injured = findMostInjuredAlly(aliveHeroes, 0.8);
      if (injured) {
        const healAmt = Math.round(stats.atk * 1.45);
        injured.hp = Math.min(injured.maxHp, injured.hp + healAmt);
        h.atkCooldown = 1 / (stats.atkSpd * rageMult);
        h.attackFlash = 1;
        spawnBurstParticles(state.particles, injured.x, injured.y, '#fef08a', 10, 90);
        pushFloatText(state.floatingTexts, injured.x, injured.y - 28, `+${healAmt} HP`, '#4ade80', 13);
        sound.heal();
        if (target && Math.hypot(target.x - h.x, target.y - h.y) <= stats.range + 40) {
          performHeroAttack(state, h, target, stats, rageMult, charms, rng, 0.75);
        }
        h.walkPhase += clampedDt * (marchSpeed > 30 ? 9 : 4);
        continue;
      }
    }

    if (!target) {
      // No enemies on screen yet: briskly march back toward ideal forward RPG formation!
      const dx = h.formationX - h.x;
      const dy = h.formationY - h.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const spd = Math.min(d / clampedDt, def.moveSpeed * 1.15);
        h.x += (dx / d) * spd * clampedDt;
        h.y += (dy / d) * spd * clampedDt;
      }
      h.facingAngle = 0;
      h.isMoving = true;
      h.walkPhase += clampedDt * 11.5;
      continue;
    }

    const dx = target.x - h.x;
    const dy = target.y - h.y;
    const dist = Math.hypot(dx, dy);
    h.facingAngle = Math.atan2(dy, dx);

    // Effective side-scroll engagement range (generous so ranged heroes fire across corridor)
    const engageRange = def.attackType === 'melee' ? stats.range + target.radius : Math.max(stats.range, 360);

    if (dist > engageRange) {
      // Charge forward rightwards into the dungeon toward the enemy!
      const advanceSpd = def.attackType === 'melee' ? def.moveSpeed * 1.4 : def.moveSpeed * 0.95;
      h.x += (dx / dist) * advanceSpd * clampedDt;
      h.y += (dy / dist) * advanceSpd * 0.85 * clampedDt;
      h.isMoving = true;
      h.walkPhase += clampedDt * 11;
    } else {
      // In combat range — keep subtle forward momentum if corridor is scrolling, or attack!
      if (def.attackType === 'melee' && dist > stats.range * 0.78) {
        h.x += (dx / Math.max(1, dist)) * def.moveSpeed * 0.45 * clampedDt;
        h.y += (dy / Math.max(1, dist)) * def.moveSpeed * 0.45 * clampedDt;
      }
      h.isMoving = state.isMarching;
      h.walkPhase += clampedDt * (state.isMarching ? 7.5 : 3.2);

      if (h.atkCooldown <= 0) {
        performHeroAttack(state, h, target, stats, rageMult, charms, rng, 1.0);
        h.atkCooldown = 1 / (stats.atkSpd * rageMult);
        h.attackFlash = 1.0;

        if (h.feats.includes('twin_spell') && rng() < 0.45) {
          const secondTarget =
            aliveEnemies.find((e) => e.alive && e.id !== target.id && Math.hypot(e.x - h.x, e.y - h.y) <= engageRange + 90) ||
            target;
          if (secondTarget.alive) {
            performHeroAttack(state, h, secondTarget, stats, rageMult, charms, rng, 0.75);
          }
        }
      }
    }

    // Clamp heroes cleanly inside the side-scroll dungeon belt floor
    const maxForwardX = def.attackType === 'melee' ? TABLE_WIDTH - 95 : TABLE_WIDTH * 0.56;
    h.x = Math.max(46, Math.min(maxForwardX, h.x));
    h.y = Math.max(LANE_MIN_Y + 6, Math.min(LANE_MAX_Y - 6, h.y));
  }

  // Soft vertical/horizontal separation so party characters remain readable
  for (let i = 0; i < aliveHeroes.length; i++) {
    for (let j = i + 1; j < aliveHeroes.length; j++) {
      const a = aliveHeroes[i];
      const b = aliveHeroes[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = 32;
      if (d < minD && d > 0.01) {
        const push = (minD - d) * 0.22;
        a.x -= (dx / d) * push * 0.6;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push * 0.6;
        b.y += (dy / d) * push;
      }
    }
  }

  // 5. Update Enemies — Advance leftward from right dungeon depths toward advancing party!
  for (const e of aliveEnemies) {
    if (!e.alive) continue;
    e.hitFlash = Math.max(0, e.hitFlash - clampedDt * 5);
    e.attackFlash = Math.max(0, e.attackFlash - clampedDt * 6);
    e.slowTimer = Math.max(0, e.slowTimer - clampedDt);
    e.markedTimer = Math.max(0, e.markedTimer - clampedDt);
    e.atkCooldown = Math.max(0, e.atkCooldown - clampedDt);
    e.specialCooldown = Math.max(0, e.specialCooldown - clampedDt);

    // Status DoT ticks
    if (e.burnTimer > 0) {
      e.burnTimer = Math.max(0, e.burnTimer - clampedDt);
      damageEnemy(state, e, e.burnDps * clampedDt, null, false, charms, true);
      if (!e.alive) continue;
    }
    if (e.poisonTimer > 0) {
      e.poisonTimer = Math.max(0, e.poisonTimer - clampedDt);
      const poisonDps = e.poisonStacks * (6 + state.wave * 1.4);
      damageEnemy(state, e, poisonDps * clampedDt, null, false, charms, true);
      if (e.poisonTimer <= 0) e.poisonStacks = 0;
      if (!e.alive) continue;
    }

    // Boss special abilities
    if (e.isBoss && e.specialCooldown <= 0 && aliveHeroes.length > 0 && e.x < TABLE_WIDTH - 40) {
      triggerBossSpecial(state, e, aliveHeroes, charms, hacks);
    }

    const slowMult = e.slowTimer > 0 ? 0.58 : 1;
    // Enemies are pulled slightly leftward by the party's forward camera march too!
    const cameraPull = marchSpeed * 0.35;
    const targetHero = findNearestHero(e.x, e.y, aliveHeroes);

    if (targetHero) {
      const dx = targetHero.x - e.x;
      const dy = targetHero.y - e.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= e.range + targetHero.radius + 8 && e.x < TABLE_WIDTH - 12) {
        e.walkPhase += clampedDt * 4;
        if (e.atkCooldown <= 0) {
          e.atkCooldown = 1 / e.atkSpd;
          e.attackFlash = 1.0;
          if (e.ranged) {
            const spd = 300;
            state.projectiles.push({
              id: nextUid('ep'),
              fromHero: false,
              sourceId: e.id,
              x: e.x - e.radius * 0.6,
              y: e.y - 8,
              vx: (dx / Math.max(1, dist)) * spd,
              vy: (dy / Math.max(1, dist)) * spd,
              targetId: targetHero.id,
              damage: e.atk,
              isCrit: false,
              color: e.accentColor,
              radius: e.isBoss ? 7 : 5,
              aoeRadius: 0,
              kind: e.typeId === 'boss_beholder' ? 'beholder_ray' : 'enemy_bolt',
              pierceLeft: 0,
              hitIds: [],
              life: 2.3,
            });
          } else {
            damageHero(state, targetHero, e.atk, e, charms, hacks);
          }
        }
      } else {
        const dirX = dx / Math.max(1, dist);
        const dirY = dy / Math.max(1, dist);
        e.x += (Math.min(-0.35, dirX) * e.speed * slowMult - cameraPull) * clampedDt;
        e.y += dirY * e.speed * 0.72 * slowMult * clampedDt;
        e.walkPhase += clampedDt * 9.5;
      }
    } else {
      e.x -= (e.speed * 1.3 * slowMult + cameraPull) * clampedDt;
      e.walkPhase += clampedDt * 10;
    }

    e.y = Math.max(LANE_MIN_Y + 8, Math.min(LANE_MAX_Y - 8, e.y));

    // Check left retreat border breach
    if (e.x - e.radius <= RETREAT_LINE_X) {
      state.status = 'defeat';
      state.defeatReasonKo = `${e.nameKo}이(가) 아군 후방 진영까지 돌파했습니다!`;
      sound.waveDefeat();
      return;
    }
  }

  // 6. Update Projectiles
  stepProjectiles(state, clampedDt, charms, hacks);

  // 7. Cleanup dead enemies
  state.enemies = state.enemies.filter((e) => e.alive);

  // 8. Victory check
  if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
    state.status = 'victory';
    const waveDef = getWaveDef(state.wave);
    const bagBonus = charms.includes('bag_of_holding') ? 25 : 0;
    state.goldEarned += waveDef.clearGold + bagBonus;
    sound.waveVictory();
  }
}

function performHeroAttack(
  state: BattleState,
  h: HeroEntity,
  target: EnemyEntity,
  stats: ReturnType<typeof getEffectiveHeroStats>,
  rageMult: number,
  charms: CharmId[],
  rng: () => number,
  damageScale: number
) {
  const def = HERO_CLASSES[h.classId];
  state.heroAttackCounts[h.id] = (state.heroAttackCounts[h.id] || 0) + 1;
  const hitNumber = state.heroAttackCounts[h.id];

  const isCrit = rng() < stats.crit;
  let dmg = stats.atk * rageMult * damageScale * (isCrit ? stats.critMult : 1);

  if (h.feats.includes('executioner') && target.hp / target.maxHp <= 0.4) {
    dmg *= 1.55;
  }
  if (h.feats.includes('giant_slayer') && (target.isBoss || target.maxHp >= 350)) {
    dmg *= 1.45;
  }

  const applySlow = h.feats.includes('frost_bite');
  const applyBurn = h.feats.includes('fireball_mastery') ? stats.atk * 0.3 : 0;
  const applyPoison = h.feats.includes('venom_blade');
  const applyMark = h.feats.includes('assassins_mark');

  if (h.classId === 'bard' || h.feats.includes('contagious_inspiration')) {
    const allies = state.heroes
      .filter((a) => a.alive && a.id !== h.id && Math.hypot(a.x - h.x, a.y - h.y) <= 240)
      .slice(0, h.classId === 'bard' ? 3 : 2);
    for (const ally of allies) {
      ally.bardInspireTimer = Math.max(ally.bardInspireTimer, 3.2);
    }
  }

  const dx = target.x - h.x;
  const dy = target.y - h.y;
  const dist = Math.max(1, Math.hypot(dx, dy));

  if (def.attackType === 'melee') {
    sound.attackMelee();
    if (isCrit) sound.critHit();

    if (h.classId === 'barbarian' && def.aoeRadius) {
      spawnShockwaveRing(state.particles, h.x + 18, h.y - 6, '#ef4444', def.aoeRadius + 16);
      for (const e of state.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - h.x, e.y - h.y) <= def.aoeRadius + e.radius + 12) {
          applyHitToEnemy(state, h, e, dmg, isCrit, stats, charms, applySlow, applyBurn, applyPoison, applyMark, false, rng);
          // Knock monsters back rightward!
          e.x = Math.min(TABLE_WIDTH - 24, e.x + (e.isBoss ? 6 : 22));
        }
      }
    } else {
      applyHitToEnemy(state, h, target, dmg, isCrit, stats, charms, applySlow, applyBurn, applyPoison, applyMark, false, rng);
      if (h.classId === 'fighter') {
        target.x = Math.min(TABLE_WIDTH - 24, target.x + (target.isBoss ? 3 : 12));
      }
    }
  } else {
    const projSpeed =
      h.classId === 'ranger'
        ? 520
        : h.classId === 'dragon'
          ? 440
          : h.classId === 'wizard'
            ? 365
            : 430;

    const kind: Projectile['kind'] =
      h.classId === 'wizard'
        ? 'fireball'
        : h.classId === 'dragon'
          ? 'breath'
          : h.classId === 'cleric'
            ? 'holy'
            : h.classId === 'bard'
              ? 'note'
              : 'arrow';

    if (kind === 'fireball' || kind === 'breath') sound.attackFireball();
    else sound.attackBow();

    const ricochet = h.feats.includes('ricochet_shot') ? 2 : 0;

    state.projectiles.push({
      id: nextUid('hp'),
      fromHero: true,
      sourceId: h.id,
      x: h.x + 14,
      y: h.y - (h.classId === 'dragon' ? 36 : 12),
      vx: (dx / dist) * projSpeed,
      vy: (dy / dist) * projSpeed,
      targetId: target.id,
      damage: dmg,
      isCrit,
      color: def.accentColor,
      radius: kind === 'breath' ? 15 : kind === 'fireball' ? 9 : 5,
      aoeRadius: kind === 'breath' ? 98 : kind === 'fireball' ? (def.aoeRadius ?? 72) : 0,
      kind,
      pierceLeft: kind === 'breath' ? 4 : ricochet,
      hitIds: [],
      life: 1.9,
      applySlow,
      applyBurn: kind === 'breath' ? stats.atk * 0.4 : applyBurn,
      applyPoison,
      applyMark,
      vampiricRatio: stats.vampiric,
      undeadBonus: h.classId === 'cleric',
    });
  }

  if (h.feats.includes('divine_smite') && hitNumber % 3 === 0) {
    spawnShockwaveRing(state.particles, target.x, target.y, '#fef08a', 88);
    pushFloatText(state.floatingTexts, target.x, target.y - 34, '☀️ 신성 강타!', '#fde047', 14);
    for (const e of state.enemies) {
      if (e.alive && Math.hypot(e.x - target.x, e.y - target.y) <= 90 + e.radius) {
        damageEnemy(state, e, stats.atk * 1.4, h, true, charms, false);
      }
    }
  }
}

function applyHitToEnemy(
  state: BattleState,
  attacker: HeroEntity,
  target: EnemyEntity,
  rawDamage: number,
  isCrit: boolean,
  stats: ReturnType<typeof getEffectiveHeroStats>,
  charms: CharmId[],
  applySlow: boolean,
  applyBurn: number,
  applyPoison: boolean,
  applyMark: boolean,
  undeadBonus: boolean,
  rng: () => number
) {
  let dmg = rawDamage;
  if (undeadBonus && target.isUndead) dmg *= 1.5;
  if (target.markedTimer > 0) dmg *= 1.25;

  const dealt = damageEnemy(state, target, dmg, attacker, isCrit, charms, false);

  if (stats.vampiric > 0 && dealt > 0 && attacker.alive) {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + dealt * stats.vampiric);
  }

  if (applySlow) target.slowTimer = Math.max(target.slowTimer, 2.5);
  if (applyBurn > 0) {
    target.burnTimer = Math.max(target.burnTimer, 3.0);
    target.burnDps = Math.max(target.burnDps, applyBurn);
  }
  if (applyPoison) {
    target.poisonStacks = Math.min(8, target.poisonStacks + 1);
    target.poisonTimer = 4.0;
  }
  if (applyMark) {
    target.markedTimer = 4.0;
  }

  if (isCrit && attacker.feats.includes('fireball_mastery')) {
    spawnShockwaveRing(state.particles, target.x, target.y, '#fb923c', 75);
    for (const e of state.enemies) {
      if (e.alive && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) <= 75 + e.radius) {
        damageEnemy(state, e, stats.atk * 0.75, attacker, false, charms, false);
      }
    }
  }

  if (isCrit && attacker.feats.includes('arcane_echo')) {
    spawnShockwaveRing(state.particles, target.x, target.y, '#c084fc', 82);
    for (const e of state.enemies) {
      if (e.alive && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) <= 82 + e.radius) {
        damageEnemy(state, e, stats.atk * 0.65, attacker, false, charms, false);
      }
    }
  }

  if (attacker.feats.includes('chain_lightning') && rng() < 0.35) {
    triggerChainLightning(state, attacker, target, stats.atk * 0.55, 3, charms);
  }
}

function triggerChainLightning(
  state: BattleState,
  attacker: HeroEntity | null,
  startEnemy: EnemyEntity,
  damage: number,
  jumps: number,
  charms: CharmId[]
) {
  const visited = new Set<string>([startEnemy.id]);
  const pts: { x: number; y: number }[] = [{ x: startEnemy.x, y: startEnemy.y - 10 }];
  let current = startEnemy;

  for (let i = 0; i < jumps; i++) {
    let next: EnemyEntity | null = null;
    let bestD = 195;
    for (const e of state.enemies) {
      if (!e.alive || visited.has(e.id)) continue;
      const d = Math.hypot(e.x - current.x, e.y - current.y);
      if (d < bestD) {
        bestD = d;
        next = e;
      }
    }
    if (!next) break;
    visited.add(next.id);
    pts.push({ x: next.x, y: next.y - 10 });
    damageEnemy(state, next, damage, attacker, false, charms, false);
    current = next;
  }

  if (pts.length >= 2) {
    state.lightningArcs.push({ points: pts, color: '#38bdf8', life: 0, maxLife: 0.24 });
    sound.attackLightning();
  }
}

function damageEnemy(
  state: BattleState,
  e: EnemyEntity,
  amount: number,
  attacker: HeroEntity | null,
  isCrit: boolean,
  charms: CharmId[],
  isDot: boolean
): number {
  if (!e.alive) return 0;
  const dealt = Math.max(1, amount);
  e.hp -= dealt;
  if (!isDot) e.hitFlash = 1.0;
  if (attacker) attacker.totalDamageDealt += dealt;

  if (!isDot) {
    pushFloatText(
      state.floatingTexts,
      e.x,
      e.y - e.radius - 16,
      isCrit ? `${Math.round(dealt)}!` : `${Math.round(dealt)}`,
      isCrit ? '#ffd700' : '#f8fafc',
      isCrit ? 15 : 11,
      isCrit
    );
  }

  if (e.hp <= 0) {
    e.alive = false;
    state.killedCount += 1;
    const goldMult = charms.includes('crown_of_greed') ? 1.35 : 1;
    const drop = Math.max(1, Math.round(e.goldDrop * goldMult));
    state.goldEarned += drop;

    spawnBurstParticles(state.particles, e.x, e.y - 8, e.accentColor, e.isBoss ? 34 : 12, e.isBoss ? 240 : 125);
    if (e.isBoss) {
      state.screenShake = Math.max(state.screenShake, 14);
      spawnShockwaveRing(state.particles, e.x, e.y - 12, '#ffd700', 180);
      pushFloatText(state.floatingTexts, e.x, e.y - 42, `🏆 ${e.nameKo} 처치! +${drop}G`, '#ffd700', 17);
    }

    if (attacker && attacker.alive) {
      if (attacker.feats.includes('bloodlust')) {
        attacker.killAtkBonus += 2;
      }
      if (attacker.feats.includes('holy_nova')) {
        for (const ally of state.heroes) {
          if (ally.alive && Math.hypot(ally.x - attacker.x, ally.y - attacker.y) <= 210) {
            ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.1);
          }
        }
        spawnShockwaveRing(state.particles, attacker.x, attacker.y, '#fef08a', 90);
      }
    }
  }
  return dealt;
}

function damageHero(
  state: BattleState,
  h: HeroEntity,
  rawDamage: number,
  sourceEnemy: EnemyEntity | null,
  charms: CharmId[],
  hacks: HackId[]
) {
  if (!h.alive) return;
  const stats = getEffectiveHeroStats(h, charms, hacks);
  let dmg = Math.max(1, Math.round(rawDamage * (1 - stats.dmgReduction)));
  h.hitFlash = 1.0;

  if (h.shield > 0) {
    const absorbed = Math.min(h.shield, dmg);
    h.shield -= absorbed;
    dmg -= absorbed;
  }

  h.hp -= dmg;

  if (sourceEnemy && sourceEnemy.alive && h.feats.includes('thorn_mail')) {
    damageEnemy(state, sourceEnemy, stats.atk * 0.55, h, false, charms, false);
  }

  if (h.hp <= 0) {
    if (charms.includes('periapt_of_revival') && !h.revivedThisWave) {
      h.revivedThisWave = true;
      h.hp = Math.round(h.maxHp * 0.5);
      spawnShockwaveRing(state.particles, h.x, h.y - 8, '#fef08a', 85);
      pushFloatText(state.floatingTexts, h.x, h.y - 34, '🕊️ 부활!', '#fef08a', 15);
      sound.heal();
      return;
    }

    h.hp = 0;
    h.alive = false;
    spawnBurstParticles(state.particles, h.x, h.y - 8, HERO_CLASSES[h.classId].color, 16, 150);
    pushFloatText(state.floatingTexts, h.x, h.y - 26, `${HERO_CLASSES[h.classId].nameKo} 쓰러짐!`, '#f87171', 13);
  }
}

function triggerBossSpecial(
  state: BattleState,
  boss: EnemyEntity,
  aliveHeroes: HeroEntity[],
  charms: CharmId[],
  hacks: HackId[]
) {
  boss.specialCooldown = ENEMIES[boss.typeId].specialCooldown ?? 5.5;

  if (boss.typeId === 'boss_owlbear') {
    spawnShockwaveRing(state.particles, boss.x - 24, boss.y, '#fbbf24', 155);
    pushFloatText(state.floatingTexts, boss.x, boss.y - 54, '🐻 오울베어 대지 강타!', '#fbbf24', 15);
    state.screenShake = Math.max(state.screenShake, 8);
    for (const h of aliveHeroes) {
      if (Math.hypot(h.x - boss.x, h.y - boss.y) <= 170) {
        damageHero(state, h, boss.atk * 1.15, boss, charms, hacks);
      }
    }
  } else if (boss.typeId === 'boss_beholder') {
    pushFloatText(state.floatingTexts, boss.x, boss.y - 58, '👁️ 비홀더 삼중 안광!', '#e879f9', 15);
    const targets = aliveHeroes.slice(0, 3);
    for (const h of targets) {
      state.lightningArcs.push({
        points: [{ x: boss.x - 16, y: boss.y - 16 }, { x: h.x, y: h.y - 12 }],
        color: '#e879f9',
        life: 0,
        maxLife: 0.34,
      });
      damageHero(state, h, boss.atk * 0.9, boss, charms, hacks);
    }
    sound.attackLightning();
  } else if (boss.typeId === 'boss_lich') {
    pushFloatText(state.floatingTexts, boss.x, boss.y - 56, '💀 아크 리치: 망자 소환!', '#38bdf8', 15);
    for (let i = -1; i <= 1; i += 2) {
      const sx = Math.max(360, boss.x - 42);
      const sy = Math.max(LANE_MIN_Y + 14, Math.min(LANE_MAX_Y - 14, boss.y + i * 48));
      state.enemies.push(createEnemyEntity('skeleton', state.wave, sx, sy));
      spawnBurstParticles(state.particles, sx, sy, '#7dd3fc', 10, 100);
    }
  } else if (boss.typeId === 'boss_tiamat') {
    pushFloatText(state.floatingTexts, boss.x, boss.y - 62, '🐉 티아맷 화염 브레스!', '#ff4d2e', 16);
    spawnShockwaveRing(state.particles, boss.x - 60, boss.y - 10, '#ff4d2e', 220);
    state.screenShake = Math.max(state.screenShake, 12);
    sound.attackFireball();
    for (const h of aliveHeroes) {
      if (Math.hypot(h.x - boss.x, h.y - boss.y) <= 265) {
        damageHero(state, h, boss.atk * 1.05, boss, charms, hacks);
      }
    }
  }
}

function stepGlobalCharms(state: BattleState, dt: number, charms: CharmId[]) {
  const aliveEnemies = state.enemies.filter((e) => e.alive && e.x < TABLE_WIDTH + 10);
  if (aliveEnemies.length === 0) return;

  if (charms.includes('necklace_of_fireballs')) {
    state.charmFireballTimer -= dt;
    if (state.charmFireballTimer <= 0) {
      state.charmFireballTimer = 4.5;
      const target = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
      const dmg = 55 + state.wave * 18;
      spawnShockwaveRing(state.particles, target.x, target.y, '#fb923c', 105);
      spawnBurstParticles(state.particles, target.x, target.y, '#f97316', 18, 170, 'flame');
      pushFloatText(state.floatingTexts, target.x, target.y - 34, '☄️ 화염구 목걸이!', '#fb923c', 14);
      sound.attackFireball();
      for (const e of aliveEnemies) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= 105 + e.radius) {
          damageEnemy(state, e, dmg, null, false, charms, false);
        }
      }
    }
  }

  if (charms.includes('wand_of_lightning')) {
    state.charmLightningTimer -= dt;
    if (state.charmLightningTimer <= 0) {
      state.charmLightningTimer = 5.5;
      const sorted = [...aliveEnemies].sort((a, b) => b.hp - a.hp).slice(0, 3);
      const dmg = 62 + state.wave * 20;
      const pts = sorted.map((e) => ({ x: e.x, y: e.y - 10 }));
      if (pts.length > 0) {
        state.lightningArcs.push({
          points: [{ x: pts[0].x, y: 20 }, ...pts],
          color: '#38bdf8',
          life: 0,
          maxLife: 0.35,
        });
        sound.attackLightning();
        for (const e of sorted) {
          damageEnemy(state, e, dmg, null, true, charms, false);
        }
      }
    }
  }

  if (charms.includes('scroll_of_frost')) {
    state.charmFrostTimer -= dt;
    if (state.charmFrostTimer <= 0) {
      state.charmFrostTimer = 6.0;
      for (const e of aliveEnemies) {
        e.slowTimer = Math.max(e.slowTimer, 2.5);
      }
      pushFloatText(state.floatingTexts, TABLE_WIDTH / 2, 165, '🧊 서리 폭풍 주문서! 전체 빙결!', '#7dd3fc', 15);
    }
  }
}

function stepProjectiles(
  state: BattleState,
  dt: number,
  charms: CharmId[],
  hacks: HackId[]
) {
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.life <= 0 || p.x < -20 || p.x > TABLE_WIDTH + 60 || p.y < 0 || p.y > 540) {
      state.projectiles.splice(i, 1);
      continue;
    }

    if (p.fromHero) {
      const attacker = state.heroes.find((h) => h.id === p.sourceId) || null;
      const stats = attacker ? getEffectiveHeroStats(attacker, charms, hacks) : null;

      let hitEnemy: EnemyEntity | null = null;
      for (const e of state.enemies) {
        if (!e.alive || p.hitIds.includes(e.id)) continue;
        if (Math.hypot(e.x - p.x, (e.y - 8) - p.y) <= e.radius + p.radius + 8) {
          hitEnemy = e;
          break;
        }
      }

      if (hitEnemy) {
        p.hitIds.push(hitEnemy.id);
        if (p.aoeRadius > 0) {
          spawnShockwaveRing(state.particles, p.x, p.y, p.color, p.aoeRadius);
          spawnBurstParticles(state.particles, p.x, p.y, p.color, 12, 130, 'flame');
          for (const e of state.enemies) {
            if (!e.alive) continue;
            if (Math.hypot(e.x - p.x, e.y - p.y) <= p.aoeRadius + e.radius) {
              if (attacker && stats) {
                applyHitToEnemy(
                  state,
                  attacker,
                  e,
                  p.damage,
                  p.isCrit,
                  stats,
                  charms,
                  !!p.applySlow,
                  p.applyBurn ?? 0,
                  !!p.applyPoison,
                  !!p.applyMark,
                  !!p.undeadBonus,
                  Math.random
                );
              } else {
                damageEnemy(state, e, p.damage, null, p.isCrit, charms, false);
              }
            }
          }
        } else if (attacker && stats) {
          applyHitToEnemy(
            state,
            attacker,
            hitEnemy,
            p.damage,
            p.isCrit,
            stats,
            charms,
            !!p.applySlow,
            p.applyBurn ?? 0,
            !!p.applyPoison,
            !!p.applyMark,
            !!p.undeadBonus,
            Math.random
          );
        }

        if (p.pierceLeft > 0) {
          p.pierceLeft -= 1;
          const next = state.enemies.find(
            (e) => e.alive && !p.hitIds.includes(e.id) && Math.hypot(e.x - p.x, e.y - p.y) <= 230
          );
          if (next) {
            const spd = Math.hypot(p.vx, p.vy);
            const dx = next.x - p.x;
            const dy = next.y - p.y;
            const d = Math.max(1, Math.hypot(dx, dy));
            p.vx = (dx / d) * spd;
            p.vy = (dy / d) * spd;
          }
        } else {
          state.projectiles.splice(i, 1);
        }
      }
    } else {
      for (const h of state.heroes) {
        if (!h.alive) continue;
        if (Math.hypot(h.x - p.x, (h.y - 10) - p.y) <= h.radius + p.radius + 4) {
          const source = state.enemies.find((e) => e.id === p.sourceId) || null;
          damageHero(state, h, p.damage, source, charms, hacks);
          spawnBurstParticles(state.particles, p.x, p.y, p.color, 6, 80);
          state.projectiles.splice(i, 1);
          break;
        }
      }
    }
  }
}

function findPreferredEnemy(h: HeroEntity, enemies: EnemyEntity[]): EnemyEntity | null {
  let best: EnemyEntity | null = null;
  let bestScore = Infinity;
  for (const e of enemies) {
    if (!e.alive) continue;
    // Prefer closest enemies already visible in corridor, prioritizing frontmost threat
    const d = Math.hypot(e.x - h.x, (e.y - h.y) * 1.15);
    const score = d + (e.x > TABLE_WIDTH ? 160 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best;
}

function findNearestHero(x: number, y: number, heroes: HeroEntity[]): HeroEntity | null {
  let best: HeroEntity | null = null;
  let bestScore = Infinity;
  for (const h of heroes) {
    if (!h.alive) continue;
    // Tanks (frontline) naturally draw aggro slightly more than backline!
    const rankWeight = getFormationRank(h.classId) === 'front' ? -36 : 0;
    const d = Math.hypot(h.x - x, h.y - y) + rankWeight;
    if (d < bestScore) {
      bestScore = d;
      best = h;
    }
  }
  return best;
}

function findMostInjuredAlly(heroes: HeroEntity[], threshold: number): HeroEntity | null {
  let worst: HeroEntity | null = null;
  let worstRatio = threshold;
  for (const h of heroes) {
    if (!h.alive) continue;
    const ratio = h.hp / Math.max(1, h.maxHp);
    if (ratio < worstRatio) {
      worstRatio = ratio;
      worst = h;
    }
  }
  return worst;
}
