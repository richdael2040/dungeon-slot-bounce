import { getEffectiveHeroStats, HERO_CLASSES } from '../data/classes';
import { nextUid } from '../data/patterns';
import { ENEMIES, getWaveDef, getWaveDifficultyMult } from '../data/waves';
import {
  CharmId,
  DEFENSE_LINE_Y,
  EnemyEntity,
  EnemyTypeId,
  FloatingText,
  HackId,
  HeroEntity,
  LightningArc,
  Particle,
  Projectile,
  TABLE_WIDTH,
  WALL_PAD,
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
  status: 'running' | 'victory' | 'defeat';
  defeatReasonKo?: string;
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

  const heroes: HeroEntity[] = tableHeroes.map((h) => {
    const stats = getEffectiveHeroStats(h, charms, hacks);
    const hasFighterSyn = h.bumpSynergies.includes('fighter');
    const hasSentinel = h.feats.includes('sentinel_shield');
    const startShield =
      (hasFighterSyn ? Math.round(stats.maxHp * 0.16) : 0) +
      (hasSentinel ? Math.round(stats.maxHp * 0.3) : 0);

    return {
      ...h,
      x: Math.max(WALL_PAD + 24, Math.min(TABLE_WIDTH - WALL_PAD - 24, h.homeX)),
      y: Math.max(150, Math.min(DEFENSE_LINE_Y - 30, h.homeY)),
      vx: 0,
      vy: 0,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      shield: startShield,
      atkCooldown: Math.random() * 0.25,
      alive: true,
      revivedThisWave: false,
      bardInspireTimer: 0,
      hitFlash: 0,
      attackFlash: 0,
      totalDamageDealt: 0,
    };
  });

  return {
    wave,
    elapsed: 0,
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
    speed: def.speed,
    range: def.range,
    atkSpd: def.atkSpd,
    atkCooldown: 0.4,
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

  // 1. Spawn scheduled enemies from top dungeon gate
  while (state.spawnQueue.length > 0 && state.spawnQueue[0].time <= state.elapsed) {
    const next = state.spawnQueue.shift()!;
    const isBoss = ENEMIES[next.typeId].isBoss;
    const spawnX = isBoss
      ? TABLE_WIDTH / 2
      : WALL_PAD + 55 + rng() * (TABLE_WIDTH - (WALL_PAD + 55) * 2);
    const spawnY = isBoss ? 48 : 34 + rng() * 18;
    const enemy = createEnemyEntity(next.typeId, state.wave, spawnX, spawnY);
    state.enemies.push(enemy);
    spawnBurstParticles(state.particles, spawnX, spawnY, enemy.accentColor, isBoss ? 20 : 8, isBoss ? 180 : 90);
    if (isBoss) {
      state.screenShake = Math.max(state.screenShake, 10);
      pushFloatText(state.floatingTexts, spawnX, spawnY + 30, `⚠️ ${enemy.nameKo} 출현!`, '#ff4d4d', 18);
    }
  }

  // 2. Global Magic Charm periodic effects
  stepGlobalCharms(state, clampedDt, charms);

  const aliveHeroes = state.heroes.filter((h) => h.alive);
  const aliveEnemies = state.enemies.filter((e) => e.alive);

  // 3. Update Heroes
  for (const h of aliveHeroes) {
    h.hitFlash = Math.max(0, h.hitFlash - clampedDt * 5);
    h.attackFlash = Math.max(0, h.attackFlash - clampedDt * 6);
    h.bardInspireTimer = Math.max(0, h.bardInspireTimer - clampedDt);
    h.atkCooldown = Math.max(0, h.atkCooldown - clampedDt);

    const def = HERO_CLASSES[h.classId];
    const stats = getEffectiveHeroStats(h, charms, hacks);

    // Berserker Rage dynamic scaling
    let rageMult = 1;
    if (h.feats.includes('berserker_rage')) {
      const missingRatio = 1 - h.hp / Math.max(1, stats.maxHp);
      rageMult = 1 + missingRatio * 0.6;
    }

    // Find closest alive enemy
    const target = findNearestEnemy(h.x, h.y, aliveEnemies);

    // Cleric check: heal injured ally first if someone is below 78% HP
    if (h.classId === 'cleric' && h.atkCooldown <= 0) {
      const injured = findMostInjuredAlly(aliveHeroes, 0.8);
      if (injured) {
        const healAmt = Math.round(stats.atk * 1.45);
        injured.hp = Math.min(injured.maxHp, injured.hp + healAmt);
        h.atkCooldown = 1 / (stats.atkSpd * rageMult);
        h.attackFlash = 1;
        spawnBurstParticles(state.particles, injured.x, injured.y, '#fef08a', 10, 90);
        pushFloatText(state.floatingTexts, injured.x, injured.y - 18, `+${healAmt} HP`, '#4ade80', 13);
        sound.heal();
        // Cleric still also zaps an enemy if in range with a light bolt!
        if (target && Math.hypot(target.x - h.x, target.y - h.y) <= stats.range) {
          performHeroAttack(state, h, target, stats, rageMult, charms, hacks, rng, 0.75);
        }
        continue;
      }
    }

    if (!target) continue;

    const dx = target.x - h.x;
    const dy = target.y - h.y;
    const dist = Math.hypot(dx, dy);
    h.facingAngle = Math.atan2(dy, dx);

    if (dist > stats.range) {
      // Move toward target (keep ranged heroes slightly safer in mid-lower arena)
      const moveRatio = def.attackType === 'melee' ? 1 : 0.72;
      h.x += (dx / dist) * def.moveSpeed * moveRatio * clampedDt;
      h.y += (dy / dist) * def.moveSpeed * moveRatio * clampedDt;
      h.x = Math.max(WALL_PAD + h.radius, Math.min(TABLE_WIDTH - WALL_PAD - h.radius, h.x));
      h.y = Math.max(WALL_PAD + 30, Math.min(DEFENSE_LINE_Y - h.radius - 4, h.y));
    } else if (h.atkCooldown <= 0) {
      performHeroAttack(state, h, target, stats, rageMult, charms, hacks, rng, 1.0);
      h.atkCooldown = 1 / (stats.atkSpd * rageMult);
      h.attackFlash = 1.0;

      // Twin Spell feat: 45% chance for immediate bonus attack!
      if (h.feats.includes('twin_spell') && rng() < 0.45) {
        const secondTarget =
          aliveEnemies.find((e) => e.alive && e.id !== target.id && Math.hypot(e.x - h.x, e.y - h.y) <= stats.range + 60) ||
          target;
        if (secondTarget.alive) {
          performHeroAttack(state, h, secondTarget, stats, rageMult, charms, hacks, rng, 0.75);
        }
      }
    }
  }

  // Gentle separation between alive heroes so melee fighters don't stack on 1 pixel
  for (let i = 0; i < aliveHeroes.length; i++) {
    for (let j = i + 1; j < aliveHeroes.length; j++) {
      const a = aliveHeroes[i];
      const b = aliveHeroes[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = (a.radius + b.radius) * 0.85;
      if (d < minD && d > 0.01) {
        const push = (minD - d) * 0.25;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }

  // 4. Update Enemies
  for (const e of aliveEnemies) {
    if (!e.alive) continue;
    e.hitFlash = Math.max(0, e.hitFlash - clampedDt * 5);
    e.slowTimer = Math.max(0, e.slowTimer - clampedDt);
    e.markedTimer = Math.max(0, e.markedTimer - clampedDt);
    e.atkCooldown = Math.max(0, e.atkCooldown - clampedDt);
    e.specialCooldown = Math.max(0, e.specialCooldown - clampedDt);

    // Status DoT ticks (burn & poison)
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

    // Boss special abilities!
    if (e.isBoss && e.specialCooldown <= 0 && aliveHeroes.length > 0) {
      triggerBossSpecial(state, e, aliveHeroes, charms, hacks);
    }

    const slowMult = e.slowTimer > 0 ? 0.58 : 1;
    const targetHero = findNearestHero(e.x, e.y, aliveHeroes);

    if (targetHero) {
      const dx = targetHero.x - e.x;
      const dy = targetHero.y - e.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= e.range + targetHero.radius) {
        if (e.atkCooldown <= 0) {
          e.atkCooldown = 1 / e.atkSpd;
          if (e.ranged) {
            const spd = 290;
            state.projectiles.push({
              id: nextUid('ep'),
              fromHero: false,
              sourceId: e.id,
              x: e.x,
              y: e.y,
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
              life: 2.2,
            });
          } else {
            damageHero(state, targetHero, e.atk, e, charms, hacks);
          }
        }
      } else {
        // Advance toward hero while steadily pushing downward
        const dirX = dx / dist;
        const dirY = dy / dist;
        e.x += dirX * e.speed * slowMult * clampedDt;
        e.y += Math.max(0.28, dirY) * e.speed * slowMult * clampedDt;
      }
    } else {
      // No alive heroes — march straight to Defense Line!
      e.y += e.speed * 1.4 * slowMult * clampedDt;
    }

    e.x = Math.max(WALL_PAD + e.radius, Math.min(TABLE_WIDTH - WALL_PAD - e.radius, e.x));

    // Check Defense Line breach
    if (e.y + e.radius >= DEFENSE_LINE_Y) {
      state.status = 'defeat';
      state.defeatReasonKo = `${e.nameKo}이(가) 던전 방어선을 돌파했습니다!`;
      sound.waveDefeat();
      return;
    }
  }

  // 5. Update Projectiles
  stepProjectiles(state, clampedDt, charms, hacks);

  // 6. Cleanup dead enemies
  state.enemies = state.enemies.filter((e) => e.alive);

  // 7. Check Victory / Defeat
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
  hacks: HackId[],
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

  // Contagious inspiration or Bard passive buff
  if (h.classId === 'bard' || h.feats.includes('contagious_inspiration')) {
    const allies = state.heroes
      .filter((a) => a.alive && a.id !== h.id && Math.hypot(a.x - h.x, a.y - h.y) <= 210)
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
      // Cleave spin attack!
      spawnShockwaveRing(state.particles, h.x, h.y, '#ef4444', def.aoeRadius + 16);
      for (const e of state.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - h.x, e.y - h.y) <= def.aoeRadius + e.radius) {
          applyHitToEnemy(state, h, e, dmg, isCrit, stats, charms, applySlow, applyBurn, applyPoison, applyMark, false, rng);
          // Knockback!
          e.y = Math.max(WALL_PAD + 20, e.y - (e.isBoss ? 5 : 18));
        }
      }
    } else {
      applyHitToEnemy(state, h, target, dmg, isCrit, stats, charms, applySlow, applyBurn, applyPoison, applyMark, false, rng);
      if (h.classId === 'fighter') {
        // Shield bash slight pushback
        target.y = Math.max(WALL_PAD + 20, target.y - (target.isBoss ? 2 : 9));
      }
    }
  } else {
    // Ranged / AoE / Heal / Buff / Dragon Breath projectile
    const projSpeed =
      h.classId === 'ranger'
        ? 490
        : h.classId === 'dragon'
          ? 420
          : h.classId === 'wizard'
            ? 340
            : 410;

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
      x: h.x,
      y: h.y,
      vx: (dx / dist) * projSpeed,
      vy: (dy / dist) * projSpeed,
      targetId: target.id,
      damage: dmg,
      isCrit,
      color: def.accentColor,
      radius: kind === 'breath' ? 14 : kind === 'fireball' ? 9 : 5,
      aoeRadius: kind === 'breath' ? 95 : kind === 'fireball' ? (def.aoeRadius ?? 68) : 0,
      kind,
      pierceLeft: kind === 'breath' ? 4 : ricochet,
      hitIds: [],
      life: 1.8,
      applySlow,
      applyBurn: kind === 'breath' ? stats.atk * 0.4 : applyBurn,
      applyPoison,
      applyMark,
      vampiricRatio: stats.vampiric,
      undeadBonus: h.classId === 'cleric',
    });
  }

  // Divine Smite feat: every 3rd attack explodes in radiant damage!
  if (h.feats.includes('divine_smite') && hitNumber % 3 === 0) {
    spawnShockwaveRing(state.particles, target.x, target.y, '#fef08a', 86);
    pushFloatText(state.floatingTexts, target.x, target.y - 26, '☀️ 신성 강타!', '#fde047', 14);
    for (const e of state.enemies) {
      if (e.alive && Math.hypot(e.x - target.x, e.y - target.y) <= 88 + e.radius) {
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

  // Vampiric heal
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

  // Fireball Mastery crit explosion
  if (isCrit && attacker.feats.includes('fireball_mastery')) {
    spawnShockwaveRing(state.particles, target.x, target.y, '#fb923c', 75);
    for (const e of state.enemies) {
      if (e.alive && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) <= 75 + e.radius) {
        damageEnemy(state, e, stats.atk * 0.75, attacker, false, charms, false);
      }
    }
  }

  // Arcane Echo crit shockwave
  if (isCrit && attacker.feats.includes('arcane_echo')) {
    spawnShockwaveRing(state.particles, target.x, target.y, '#c084fc', 82);
    for (const e of state.enemies) {
      if (e.alive && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) <= 82 + e.radius) {
        damageEnemy(state, e, stats.atk * 0.65, attacker, false, charms, false);
      }
    }
  }

  // Chain Lightning feat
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
  const pts: { x: number; y: number }[] = [{ x: startEnemy.x, y: startEnemy.y }];
  let current = startEnemy;

  for (let i = 0; i < jumps; i++) {
    let next: EnemyEntity | null = null;
    let bestD = 185;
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
    pts.push({ x: next.x, y: next.y });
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
      e.y - e.radius,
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

    spawnBurstParticles(state.particles, e.x, e.y, e.accentColor, e.isBoss ? 32 : 12, e.isBoss ? 240 : 120);
    if (e.isBoss) {
      state.screenShake = Math.max(state.screenShake, 14);
      spawnShockwaveRing(state.particles, e.x, e.y, '#ffd700', 180);
      pushFloatText(state.floatingTexts, e.x, e.y - 20, `🏆 ${e.nameKo} 처치! +${drop}G`, '#ffd700', 17);
    }

    // On-kill feats
    if (attacker && attacker.alive) {
      if (attacker.feats.includes('bloodlust')) {
        attacker.killAtkBonus += 2;
      }
      if (attacker.feats.includes('holy_nova')) {
        for (const ally of state.heroes) {
          if (ally.alive && Math.hypot(ally.x - attacker.x, ally.y - attacker.y) <= 180) {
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

  // Thorn Mail feat reflection
  if (sourceEnemy && sourceEnemy.alive && h.feats.includes('thorn_mail')) {
    damageEnemy(state, sourceEnemy, stats.atk * 0.55, h, false, charms, false);
  }

  if (h.hp <= 0) {
    // Periapt of Revival charm: 1 free revive per hero per wave!
    if (charms.includes('periapt_of_revival') && !h.revivedThisWave) {
      h.revivedThisWave = true;
      h.hp = Math.round(h.maxHp * 0.5);
      spawnShockwaveRing(state.particles, h.x, h.y, '#fef08a', 85);
      pushFloatText(state.floatingTexts, h.x, h.y - 24, '🕊️ 부활!', '#fef08a', 15);
      sound.heal();
      return;
    }

    h.hp = 0;
    h.alive = false;
    spawnBurstParticles(state.particles, h.x, h.y, HERO_CLASSES[h.classId].color, 16, 150);
    pushFloatText(state.floatingTexts, h.x, h.y - 16, `${HERO_CLASSES[h.classId].nameKo} 쓰러짐!`, '#f87171', 13);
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
    spawnShockwaveRing(state.particles, boss.x, boss.y, '#fbbf24', 140);
    pushFloatText(state.floatingTexts, boss.x, boss.y - 36, '🐻 오울베어 대지 강타!', '#fbbf24', 15);
    state.screenShake = Math.max(state.screenShake, 8);
    for (const h of aliveHeroes) {
      if (Math.hypot(h.x - boss.x, h.y - boss.y) <= 145) {
        damageHero(state, h, boss.atk * 1.15, boss, charms, hacks);
      }
    }
  } else if (boss.typeId === 'boss_beholder') {
    pushFloatText(state.floatingTexts, boss.x, boss.y - 36, '👁️ 비홀더 삼중 안광!', '#e879f9', 15);
    const targets = aliveHeroes.slice(0, 3);
    for (const h of targets) {
      state.lightningArcs.push({
        points: [{ x: boss.x, y: boss.y }, { x: h.x, y: h.y }],
        color: '#e879f9',
        life: 0,
        maxLife: 0.32,
      });
      damageHero(state, h, boss.atk * 0.9, boss, charms, hacks);
    }
    sound.attackLightning();
  } else if (boss.typeId === 'boss_lich') {
    pushFloatText(state.floatingTexts, boss.x, boss.y - 36, '💀 아크 리치: 망자 소환!', '#38bdf8', 15);
    for (let i = -1; i <= 1; i += 2) {
      const sx = Math.max(WALL_PAD + 30, Math.min(TABLE_WIDTH - WALL_PAD - 30, boss.x + i * 52));
      const sy = boss.y + 24;
      state.enemies.push(createEnemyEntity('skeleton', state.wave, sx, sy));
      spawnBurstParticles(state.particles, sx, sy, '#7dd3fc', 10, 100);
    }
  } else if (boss.typeId === 'boss_tiamat') {
    pushFloatText(state.floatingTexts, boss.x, boss.y - 40, '🐉 티아맷 화염 브레스!', '#ff4d2e', 16);
    spawnShockwaveRing(state.particles, boss.x, boss.y + 40, '#ff4d2e', 210);
    state.screenShake = Math.max(state.screenShake, 12);
    sound.attackFireball();
    for (const h of aliveHeroes) {
      if (Math.hypot(h.x - boss.x, h.y - boss.y) <= 230) {
        damageHero(state, h, boss.atk * 1.05, boss, charms, hacks);
      }
    }
  }
}

function stepGlobalCharms(state: BattleState, dt: number, charms: CharmId[]) {
  const aliveEnemies = state.enemies.filter((e) => e.alive);
  if (aliveEnemies.length === 0) return;

  if (charms.includes('necklace_of_fireballs')) {
    state.charmFireballTimer -= dt;
    if (state.charmFireballTimer <= 0) {
      state.charmFireballTimer = 4.5;
      const target = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
      const dmg = 55 + state.wave * 18;
      spawnShockwaveRing(state.particles, target.x, target.y, '#fb923c', 100);
      spawnBurstParticles(state.particles, target.x, target.y, '#f97316', 18, 170, 'flame');
      pushFloatText(state.floatingTexts, target.x, target.y - 24, '☄️ 화염구 목걸이!', '#fb923c', 14);
      sound.attackFireball();
      for (const e of aliveEnemies) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= 102 + e.radius) {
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
      const pts = sorted.map((e) => ({ x: e.x, y: e.y }));
      if (pts.length > 0) {
        state.lightningArcs.push({
          points: [{ x: TABLE_WIDTH / 2, y: 12 }, ...pts],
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
      pushFloatText(state.floatingTexts, TABLE_WIDTH / 2, 110, '🧊 서리 폭풍 주문서! 전체 빙결!', '#7dd3fc', 15);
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

    if (p.life <= 0 || p.x < 0 || p.x > TABLE_WIDTH || p.y < 0 || p.y > DEFENSE_LINE_Y + 40) {
      state.projectiles.splice(i, 1);
      continue;
    }

    if (p.fromHero) {
      const attacker = state.heroes.find((h) => h.id === p.sourceId) || null;
      const stats = attacker ? getEffectiveHeroStats(attacker, charms, hacks) : null;

      let hitEnemy: EnemyEntity | null = null;
      for (const e of state.enemies) {
        if (!e.alive || p.hitIds.includes(e.id)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + p.radius + 4) {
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
          // Ricochet toward nearest unhit enemy
          const next = state.enemies.find(
            (e) => e.alive && !p.hitIds.includes(e.id) && Math.hypot(e.x - p.x, e.y - p.y) <= 220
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
      // Enemy projectile hitting heroes
      for (const h of state.heroes) {
        if (!h.alive) continue;
        if (Math.hypot(h.x - p.x, h.y - p.y) <= h.radius + p.radius) {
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

function findNearestEnemy(x: number, y: number, enemies: EnemyEntity[]): EnemyEntity | null {
  let best: EnemyEntity | null = null;
  let bestDist = Infinity;
  for (const e of enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

function findNearestHero(x: number, y: number, heroes: HeroEntity[]): HeroEntity | null {
  let best: HeroEntity | null = null;
  let bestDist = Infinity;
  for (const h of heroes) {
    if (!h.alive) continue;
    const d = Math.hypot(h.x - x, h.y - y);
    if (d < bestDist) {
      bestDist = d;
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
