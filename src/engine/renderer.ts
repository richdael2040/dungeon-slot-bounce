import { HERO_CLASSES } from '../data/classes';
import { getRegionForWave } from '../data/waves';
import {
  EnemyEntity,
  FloatingText,
  HackId,
  HeroClassId,
  HeroEntity,
  LANE_MAX_Y,
  LANE_MIN_Y,
  LAUNCHER_X,
  LAUNCHER_Y,
  LightningArc,
  Particle,
  Projectile,
  QueuedHero,
  RETREAT_LINE_X,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  TableBumper,
  WALL_PAD,
} from '../types/game';
import { BattleState } from './battle';
import { BounceSimulationState, DEFAULT_TABLE_PADS, predictAimTrajectory } from './physics';

export interface AimState {
  dragging: boolean;
  dragX: number;
  dragY: number;
  vx: number;
  vy: number;
  powerRatio: number;
}

export function renderBounceFrame(
  ctx: CanvasRenderingContext2D,
  state: BounceSimulationState,
  time: number,
  wave: number,
  hacks: HackId[],
  nextQueued: QueuedHero | null,
  aim: AimState,
  selectedHeroId: string | null
) {
  ctx.save();
  applyScreenShake(ctx, state.screenShake);

  drawTableBackground(ctx, wave, time);
  drawStatPads(ctx, time, hacks, 1.0);
  drawBumpers(ctx, state.bumpers, time);

  // Highlight same-class same-level merge targets for queued hero
  if (nextQueued) {
    for (const h of state.heroes) {
      if (h.classId === nextQueued.classId && h.level === nextQueued.level) {
        const pulse = 0.65 + 0.35 * Math.sin(time * 7);
        ctx.save();
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.45 + pulse * 0.45})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius + 7 + pulse * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  for (const h of state.heroes) {
    drawHeroToken(ctx, h, time, h.id === selectedHeroId);
  }

  drawSlingshotLauncher(ctx, nextQueued, aim, time);
  drawParticles(ctx, state.particles);
  drawFloatingTexts(ctx, state.floatingTexts);

  if (state.comboCount >= 2) {
    ctx.save();
    ctx.font = '900 20px Cinzel, "Noto Sans KR", serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fde047';
    ctx.shadowColor = 'rgba(250, 204, 21, 0.8)';
    ctx.shadowBlur = 12;
    ctx.fillText(`${state.comboCount}× BUMP COMBO!`, TABLE_WIDTH - WALL_PAD - 12, WALL_PAD + 28);
    ctx.restore();
  }

  ctx.restore();
}

export function renderBattleFrame(
  ctx: CanvasRenderingContext2D,
  state: BattleState,
  time: number,
  _hacks: HackId[],
  selectedHeroId: string | null
) {
  ctx.save();
  applyScreenShake(ctx, state.screenShake);

  // 1. Parallax Scrolling Side-View D&D Dungeon Corridor
  drawScrollingDungeon(ctx, state, time);

  // 2. Depth-Sorted (2.5D Y-order) Animated SD Heroes & Monsters
  type Drawable =
    | { kind: 'hero'; y: number; hero: HeroEntity }
    | { kind: 'enemy'; y: number; enemy: EnemyEntity };

  const entities: Drawable[] = [];
  for (const h of state.heroes) {
    if (h.alive) entities.push({ kind: 'hero', y: h.y, hero: h });
  }
  for (const e of state.enemies) {
    if (e.alive) entities.push({ kind: 'enemy', y: e.y, enemy: e });
  }
  entities.sort((a, b) => a.y - b.y);

  for (const item of entities) {
    if (item.kind === 'hero') {
      drawSideHeroCharacter(ctx, item.hero, time, item.hero.id === selectedHeroId);
    } else {
      drawSideEnemyCharacter(ctx, item.enemy, time);
    }
  }

  // 3. Projectiles, Lightning, Particles & Floating Combat Text
  for (const p of state.projectiles) {
    drawProjectile(ctx, p);
  }
  drawLightningArcs(ctx, state.lightningArcs);
  drawParticles(ctx, state.particles);
  drawFloatingTexts(ctx, state.floatingTexts);

  // 4. Bottom Dungeon March Progress Strip
  drawMarchFooter(ctx, state, time);

  ctx.restore();
}

function applyScreenShake(ctx: CanvasRenderingContext2D, shake: number) {
  if (shake > 0.3) {
    const ox = (Math.random() - 0.5) * shake;
    const oy = (Math.random() - 0.5) * shake;
    ctx.translate(ox, oy);
  }
}

/* =========================================================================
   SIDE-SCROLLING DUNGEON CORRIDOR RENDERER (PHASE 3)
   ========================================================================= */

function drawScrollingDungeon(ctx: CanvasRenderingContext2D, state: BattleState, time: number) {
  const region = getRegionForWave(state.wave);
  const floorTop = LANE_MIN_Y - 34;
  const floorBot = LANE_MAX_Y + 26;

  // Region atmospheric palettes
  const palettes: Record<
    number,
    { wallTop: string; wallBot: string; pillar: string; floorTop: string; floorBot: string; torch: string; accent: string }
  > = {
    1: {
      wallTop: '#0d1510',
      wallBot: '#1c2b21',
      pillar: '#152019',
      floorTop: '#2a241e',
      floorBot: '#1a1512',
      torch: '#f59e0b',
      accent: '#4ade80',
    },
    2: {
      wallTop: '#120b1f',
      wallBot: '#24163c',
      pillar: '#1a102d',
      floorTop: '#241c33',
      floorBot: '#140f1f',
      torch: '#c084fc',
      accent: '#a855f7',
    },
    3: {
      wallTop: '#0b131d',
      wallBot: '#162838',
      pillar: '#101e2b',
      floorTop: '#202936',
      floorBot: '#111720',
      torch: '#38bdf8',
      accent: '#7dd3fc',
    },
    4: {
      wallTop: '#1b0b0b',
      wallBot: '#381512',
      pillar: '#260e0d',
      floorTop: '#2e1d19',
      floorBot: '#190e0c',
      torch: '#ff5722',
      accent: '#fb923c',
    },
  };
  const pal = palettes[region.id] ?? palettes[1];

  // Upper dungeon stone wall gradient
  const wallGrad = ctx.createLinearGradient(0, 0, 0, floorTop);
  wallGrad.addColorStop(0, pal.wallTop);
  wallGrad.addColorStop(1, pal.wallBot);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, TABLE_WIDTH, floorTop);

  // Far parallax stone brick texture (0.35x scroll)
  const brickOffset = -(state.scrollX * 0.35) % 64;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let row = 0; row < 5; row++) {
    const y = 26 + row * 34;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(TABLE_WIDTH, y);
    ctx.stroke();
    const rowShift = (row % 2) * 32;
    for (let x = brickOffset - 64 + rowShift; x < TABLE_WIDTH + 64; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 34);
      ctx.stroke();
    }
  }

  // Mid parallax Gothic Archways + Wall Torches / Crystals (0.7x scroll)
  const archSpan = 180;
  const archOffset = -(state.scrollX * 0.7) % archSpan;
  for (let x = archOffset - archSpan; x < TABLE_WIDTH + archSpan; x += archSpan) {
    // Stone pillar
    ctx.fillStyle = pal.pillar;
    ctx.fillRect(x, 16, 32, floorTop - 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, 16, 32, floorTop - 16);

    // Archway recess between pillars
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.arc(x + archSpan / 2 + 16, 118, 44, Math.PI, 0);
    ctx.lineTo(x + archSpan / 2 + 60, floorTop);
    ctx.lineTo(x + archSpan / 2 - 28, floorTop);
    ctx.closePath();
    ctx.fill();

    // Region-specific background flavor inside archway
    if (region.id === 4) {
      // Glowing magma crack in Dragon's Caldera
      ctx.strokeStyle = 'rgba(255, 92, 34, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + archSpan / 2 + 8, floorTop);
      ctx.lineTo(x + archSpan / 2 + 20, floorTop - 44);
      ctx.lineTo(x + archSpan / 2 + 10, floorTop - 75);
      ctx.stroke();
    } else if (region.id === 2) {
      // Glowing Underdark crystal cluster
      ctx.fillStyle = 'rgba(192, 132, 252, 0.45)';
      ctx.beginPath();
      ctx.moveTo(x + archSpan / 2 + 8, floorTop);
      ctx.lineTo(x + archSpan / 2 + 16, floorTop - 36);
      ctx.lineTo(x + archSpan / 2 + 24, floorTop);
      ctx.closePath();
      ctx.fill();
    }

    // Flickering wall torch mounted on each pillar!
    const tx = x + 16;
    const ty = 104;
    const flicker = 0.85 + 0.15 * Math.sin(time * 13 + x * 0.1);

    const glow = ctx.createRadialGradient(tx, ty - 8, 3, tx, ty - 8, 62 * flicker);
    glow.addColorStop(0, `${pal.torch}66`);
    glow.addColorStop(0.5, `${pal.torch}1a`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tx, ty - 8, 62 * flicker, 0, Math.PI * 2);
    ctx.fill();

    // Torch sconce
    ctx.fillStyle = '#57534e';
    ctx.fillRect(tx - 3, ty, 6, 18);
    // Torch flame
    ctx.fillStyle = pal.torch;
    ctx.beginPath();
    ctx.ellipse(tx, ty - 6, 6 * flicker, 10 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.ellipse(tx, ty - 4, 3 * flicker, 5.5 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stone wall baseboard trim
  ctx.fillStyle = '#0c0a12';
  ctx.fillRect(0, floorTop - 6, TABLE_WIDTH, 8);
  ctx.fillStyle = 'rgba(212, 162, 76, 0.35)';
  ctx.fillRect(0, floorTop - 6, TABLE_WIDTH, 2);

  // 2.5D Belt-Scroll Dungeon Floor (1.0x scroll!)
  const floorGrad = ctx.createLinearGradient(0, floorTop, 0, floorBot);
  floorGrad.addColorStop(0, pal.floorTop);
  floorGrad.addColorStop(1, pal.floorBot);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorTop, TABLE_WIDTH, floorBot - floorTop);

  // Scrolling flagstones & lane perspective lines
  const tileW = 72;
  const tileOffset = -state.scrollX % tileW;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.065)';
  ctx.lineWidth = 1.2;

  const laneRows = 4;
  const rowH = (floorBot - floorTop) / laneRows;
  for (let r = 0; r <= laneRows; r++) {
    const y = floorTop + r * rowH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(TABLE_WIDTH, y);
    ctx.stroke();

    if (r < laneRows) {
      const stagger = (r % 2) * (tileW / 2);
      for (let x = tileOffset - tileW + stagger; x < TABLE_WIDTH + tileW; x += tileW) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 14, y + rowH);
        ctx.stroke();
      }
    }
  }

  // Subtle floor directional chevron arrows reinforcing LEFT -> RIGHT advance!
  const chevOffset = -(state.scrollX * 1.0) % 160;
  ctx.strokeStyle = `${pal.accent}1f`;
  ctx.lineWidth = 2.5;
  for (let x = chevOffset; x < TABLE_WIDTH + 160; x += 160) {
    const cy = (LANE_MIN_Y + LANE_MAX_Y) / 2;
    ctx.beginPath();
    ctx.moveTo(x - 10, cy - 16);
    ctx.lineTo(x + 8, cy);
    ctx.lineTo(x - 10, cy + 16);
    ctx.stroke();
  }

  // Left Retreat Border indicator (subtle dashed safety border)
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(RETREAT_LINE_X, floorTop + 4);
  ctx.lineTo(RETREAT_LINE_X, floorBot - 4);
  ctx.stroke();
  ctx.setLineDash([]);

  // Top-left Marching Indicator Banner
  ctx.save();
  ctx.fillStyle = 'rgba(11, 8, 17, 0.72)';
  ctx.strokeStyle = 'rgba(212, 162, 76, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(14, 12, 232, 30, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = state.isMarching ? '#4ade80' : '#facc15';
  ctx.font = '800 12px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    state.isMarching ? '▶ 던전 전진 중! (좌 → 우 돌파)' : '⚔️ 몬스터 군단과 교전 중!',
    26,
    27
  );
  ctx.restore();
}

function drawMarchFooter(ctx: CanvasRenderingContext2D, state: BattleState, _time: number) {
  const y0 = LANE_MAX_Y + 26;
  ctx.fillStyle = '#0d0914';
  ctx.fillRect(0, y0, TABLE_WIDTH, TABLE_HEIGHT - y0);
  ctx.fillStyle = 'rgba(212, 162, 76, 0.4)';
  ctx.fillRect(0, y0, TABLE_WIDTH, 2);

  const progress = state.totalEnemiesCount > 0 ? state.killedCount / state.totalEnemiesCount : 0;
  const barX = 160;
  const barW = TABLE_WIDTH - 280;
  const barY = y0 + 21;

  ctx.fillStyle = '#fde68a';
  ctx.font = '800 12px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`🏃 진군 ${Math.floor(state.distanceMeters)}m`, 22, barY + 2);

  // Track bar
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.roundRect(barX, barY - 4, barW, 10, 5);
  ctx.fill();

  const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  fillGrad.addColorStop(0, '#34d399');
  fillGrad.addColorStop(1, '#facc15');
  ctx.fillStyle = fillGrad;
  ctx.beginPath();
  ctx.roundRect(barX, barY - 4, Math.max(10, barW * progress), 10, 5);
  ctx.fill();

  // Moving party marker on progress bar
  const mx = barX + barW * progress;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx, barY + 1, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fca5a5';
  ctx.textAlign = 'right';
  ctx.fillText(state.bossEntered ? '👹 BOSS 교전!' : `남은 적 ${Math.max(0, state.totalEnemiesCount - state.killedCount)}`, TABLE_WIDTH - 20, barY + 2);
}

/* =========================================================================
   ANIMATED SIDE-VIEW D&D SD HERO CHARACTERS
   ========================================================================= */

function drawSideHeroCharacter(
  ctx: CanvasRenderingContext2D,
  h: HeroEntity,
  time: number,
  isSelected: boolean
) {
  const def = HERO_CLASSES[h.classId];
  const scale = 0.92 + Math.min(0.45, (h.level - 1) * 0.11);
  const walkBob = h.classId === 'dragon' ? Math.sin(time * 5.5 + h.walkPhase) * 7 : Math.abs(Math.sin(h.walkPhase)) * 4.5;
  const legSwing = Math.sin(h.walkPhase) * 6;
  const lunge = h.attackFlash > 0.05 ? Math.sin(h.attackFlash * Math.PI) * 9 : 0;

  ctx.save();
  ctx.translate(h.x, h.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 12 * scale, (h.classId === 'dragon' ? 24 : 15) * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Selection ring on ground
  if (isSelected) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(0, 12 * scale, 22 * scale, 9 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Bard Inspire aura ring on floor
  if (h.bardInspireTimer > 0) {
    ctx.strokeStyle = `rgba(236, 72, 153, ${0.55 + 0.3 * Math.sin(time * 9)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 12 * scale, 20 * scale, 8 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Center x2/x3 golden hero aura
  if (h.centerMult >= 2) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 12 * scale, 18 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Translate up for walk bob & lunge forward
  ctx.save();
  const dragonHover = h.classId === 'dragon' ? -28 : 0;
  ctx.translate(lunge, -walkBob + dragonHover);
  ctx.scale(scale, scale);

  if (h.classId === 'dragon') {
    drawSideDragonHero(ctx, h, time);
  } else {
    drawSideHumanoidHero(ctx, h, def.color, def.accentColor, legSwing, time);
  }

  // Melee Weapon Swing Slash VFX!
  if (h.attackFlash > 0.25 && def.attackType === 'melee') {
    ctx.save();
    ctx.strokeStyle = h.classId === 'barbarian' ? '#ff6b4a' : h.classId === 'rogue' ? '#fde047' : '#93c5fd';
    ctx.lineWidth = h.classId === 'barbarian' ? 5 : 3.5;
    ctx.globalAlpha = h.attackFlash;
    ctx.beginPath();
    ctx.arc(14, -8, h.classId === 'barbarian' ? 28 : 22, -Math.PI * 0.45, Math.PI * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // Level badge & HP/Shield bars above character head
  const headTopY = (h.classId === 'dragon' ? -66 : -40) * scale;
  const bw = 36 * Math.min(1.25, scale);
  const bh = 4.5;

  // Level tag pill
  ctx.fillStyle = h.level >= 3 ? '#b45309' : h.level === 2 ? '#6b21a8' : '#1e293b';
  ctx.strokeStyle = h.level >= 3 ? '#ffd700' : h.level === 2 ? '#c084fc' : '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-bw / 2 - 15, headTopY - 3, 14, 11, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 8px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${h.level}`, -bw / 2 - 8, headTopY + 3);

  // HP Bar
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillRect(-bw / 2 + 1, headTopY, bw, bh);
  const hpPct = Math.max(0, Math.min(1, h.hp / Math.max(1, h.maxHp)));
  ctx.fillStyle = hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(-bw / 2 + 1, headTopY, bw * hpPct, bh);

  if (h.shield > 0) {
    const shPct = Math.min(1, h.shield / Math.max(1, h.maxHp));
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-bw / 2 + 1, headTopY - 2.5, bw * shPct, 2);
  }

  ctx.restore();
}

function drawSideHumanoidHero(
  ctx: CanvasRenderingContext2D,
  h: HeroEntity,
  color: string,
  accent: string,
  legSwing: number,
  time: number
) {
  const flash = h.hitFlash > 0.3;
  const bodyColor = flash ? '#ffffff' : color;
  const trimColor = flash ? '#ffffff' : accent;

  // Flowing back cloak / cape (waves dynamically as hero marches forward!)
  const capeWave = Math.sin(time * 9 + h.walkPhase) * 3.5;
  ctx.fillStyle = h.classId === 'cleric' ? '#fef3c7' : bodyColor;
  ctx.beginPath();
  ctx.moveTo(-4, -15);
  ctx.quadraticCurveTo(-18, -8 + capeWave, -19, 6 + capeWave * 0.6);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();

  // Animated Legs / Boots striding right!
  ctx.strokeStyle = '#1e1b2e';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  // Back leg
  ctx.beginPath();
  ctx.moveTo(-2, 2);
  ctx.lineTo(-2 - legSwing * 0.85, 11);
  ctx.stroke();
  // Front leg
  ctx.beginPath();
  ctx.moveTo(3, 2);
  ctx.lineTo(3 + legSwing * 0.85, 11);
  ctx.stroke();

  // Torso / Armor / Robe
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#0f0a18';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-8, -16, 16, 19, 5);
  ctx.fill();
  ctx.stroke();

  // Armor chest trim / belt
  ctx.fillStyle = trimColor;
  ctx.fillRect(-7, -4, 14, 3);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, -4.5, 4, 4);

  // Head (warm fantasy skin + expressive eye facing right)
  ctx.fillStyle = flash ? '#ffffff' : '#fde6c4';
  ctx.beginPath();
  ctx.arc(1, -22, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Eyes facing RIGHT
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(4.8, -22.5, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Class-specific Headgear & Weapon!
  const swingAngle = h.attackFlash > 0.05 ? Math.sin(h.attackFlash * Math.PI) * 1.15 : 0;

  if (h.classId === 'fighter') {
    // Knight steel helm + blue plume
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(1, -24, 9, Math.PI, 0);
    ctx.lineTo(10, -21);
    ctx.lineTo(-8, -21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.ellipse(-5, -32, 7, 3.5, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Sword swinging forward
    ctx.save();
    ctx.translate(7, -10);
    ctx.rotate(-0.45 + swingAngle);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-2, -20, 4, 20);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-5, -2, 10, 3);
    ctx.restore();

    // Kite shield held in front
    ctx.fillStyle = '#2563eb';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(9, -14);
    ctx.lineTo(17, -11);
    ctx.lineTo(15, 2);
    ctx.lineTo(9, 6);
    ctx.lineTo(5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (h.classId === 'ranger') {
    // Green ranger hood
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(0, -23, 9.5, Math.PI * 0.85, -Math.PI * 0.15);
    ctx.lineTo(-10, -17);
    ctx.closePath();
    ctx.fill();
    // Recurve Bow held forward right
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(10, -9, 12, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, -20);
    ctx.lineTo(12, 2);
    ctx.stroke();
  } else if (h.classId === 'wizard') {
    // Tall pointed arcane Wizard Hat!
    ctx.fillStyle = '#7e22ce';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(1, -28, 13, 3.5, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -28);
    ctx.lineTo(-2, -45);
    ctx.lineTo(9, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Arcane Staff with glowing purple orb!
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(11, 8);
    ctx.lineTo(14, -22);
    ctx.stroke();
    ctx.fillStyle = '#e879f9';
    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(14, -24, 5 + h.attackFlash * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (h.classId === 'rogue') {
    // Dark bandit hood + golden scarf
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.arc(0, -23, 9.2, Math.PI * 0.8, -Math.PI * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-7, -16, 15, 3.5);
    // Twin curved daggers!
    ctx.save();
    ctx.translate(9, -9);
    ctx.rotate(-0.3 + swingAngle * 1.2);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14, -6);
    ctx.lineTo(10, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (h.classId === 'cleric') {
    // Golden halo crown
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(1, -33, 8, 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Radiant Sunburst Mace
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(10, 2);
    ctx.lineTo(13, -18);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(13, -20, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (h.classId === 'barbarian') {
    // Horned Viking/Barbarian Helm
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.arc(1, -24, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(-5, -28);
    ctx.lineTo(-12, -37);
    ctx.lineTo(-1, -30);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, -28);
    ctx.lineTo(13, -37);
    ctx.lineTo(2, -30);
    ctx.closePath();
    ctx.fill();

    // Giant Double-Headed Greataxe!
    ctx.save();
    ctx.translate(8, -10);
    ctx.rotate(-0.6 + swingAngle * 1.25);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -22);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.quadraticCurveTo(11, -25, 10, -14);
    ctx.quadraticCurveTo(10, -8, 0, -12);
    ctx.quadraticCurveTo(-10, -8, -10, -14);
    ctx.quadraticCurveTo(-11, -25, 0, -20);
    ctx.fill();
    ctx.restore();
  } else if (h.classId === 'bard') {
    // Feathered Cavalier Hat
    ctx.fillStyle = '#be185d';
    ctx.beginPath();
    ctx.ellipse(1, -28, 11, 3.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(-6, -34, 7, 2.5, -0.6, 0, Math.PI * 2);
    ctx.fill();

    // Golden Lute
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(9, -6, 6.5, 5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(13, -9);
    ctx.lineTo(20, -16);
    ctx.stroke();
  }
}

function drawSideDragonHero(ctx: CanvasRenderingContext2D, h: HeroEntity, time: number) {
  const flap = Math.sin(time * 10 + h.walkPhase) * 16;
  const flash = h.hitFlash > 0.3;

  // Back wing
  ctx.fillStyle = flash ? '#ffffff' : '#991b1b';
  ctx.beginPath();
  ctx.moveTo(-4, -8);
  ctx.lineTo(-26, -24 + flap * 0.7);
  ctx.lineTo(-8, -2);
  ctx.closePath();
  ctx.fill();

  // Spiked tail
  ctx.strokeStyle = flash ? '#ffffff' : '#dc2626';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 2);
  ctx.quadraticCurveTo(-28, 8 + Math.sin(time * 7) * 5, -36, -2);
  ctx.stroke();

  // Dragon muscular crimson body
  ctx.fillStyle = flash ? '#ffffff' : '#dc2626';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 11, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden belly scales
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.ellipse(2, 5, 11, 4.5, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Front animated flapping wing
  ctx.fillStyle = flash ? '#ffffff' : '#ef4444';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-2, -4);
  ctx.lineTo(-18, -30 + flap);
  ctx.lineTo(4, -18 + flap * 0.65);
  ctx.lineTo(8, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horned Dragon Head facing RIGHT
  ctx.fillStyle = flash ? '#ffffff' : '#dc2626';
  ctx.beginPath();
  ctx.ellipse(19, -9, 11, 7.5, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Horns
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(14, -15);
  ctx.lineTo(6, -25);
  ctx.lineTo(18, -16);
  ctx.closePath();
  ctx.fill();
  // Fierce golden eye
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(23, -10, 2.3, 0, Math.PI * 2);
  ctx.fill();
}

/* =========================================================================
   ANIMATED SIDE-VIEW D&D MONSTERS & BOSSES (FACING LEFT)
   ========================================================================= */

function drawSideEnemyCharacter(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number) {
  const r = e.radius;
  const bob = Math.abs(Math.sin(e.walkPhase)) * (e.isBoss ? 5 : 3.5);
  const lunge = e.attackFlash > 0.05 ? -Math.sin(e.attackFlash * Math.PI) * 8 : 0;
  const flash = e.hitFlash > 0.3;

  ctx.save();
  ctx.translate(e.x, e.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.72, r * 0.95, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boss ground danger ring
  if (e.isBoss) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 5);
    ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 + pulse * 0.35})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.72, r * 1.25 + pulse * 4, r * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Status rings
  if (e.slowTimer > 0) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.72, r * 1.05, r * 0.38, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  const hoverY =
    e.typeId === 'boss_beholder' || e.typeId === 'boss_lich' || e.typeId === 'wyvern' || e.typeId === 'boss_tiamat'
      ? -18 + Math.sin(time * 4 + e.walkPhase) * 6
      : -bob;
  ctx.translate(lunge, hoverY);

  const mainFill = flash ? '#ffffff' : e.color;
  const accFill = flash ? '#ffffff' : e.accentColor;

  if (e.typeId === 'boss_beholder') {
    // Iconic Giant Floating Beholder facing LEFT!
    ctx.strokeStyle = accFill;
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.85 + (Math.PI * 0.7 / 5) * i + Math.sin(time * 5 + i) * 0.14;
      const ex = Math.cos(a) * (r + 15);
      const ey = Math.sin(a) * (r + 15) - 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8 - 6);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(ex, ey, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = mainFill;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -6, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Giant central eye looking left
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(-r * 0.32, -10, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(-r * 0.42, -10, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    // Gaping toothy maw
    ctx.fillStyle = '#1e1b2e';
    ctx.beginPath();
    ctx.arc(-r * 0.25, 8, r * 0.35, 0, Math.PI);
    ctx.fill();
  } else if (e.typeId === 'boss_tiamat' || e.typeId === 'wyvern') {
    // Side-view Boss Dragon / Wyvern facing LEFT!
    const flap = Math.sin(time * 9 + e.walkPhase) * (e.isBoss ? 22 : 12);
    ctx.fillStyle = mainFill;
    ctx.strokeStyle = accFill;
    ctx.lineWidth = 2;
    // Wing
    ctx.beginPath();
    ctx.moveTo(4, -6);
    ctx.lineTo(r * 0.9, -r * 1.15 + flap);
    ctx.lineTo(-4, -r * 0.55 + flap * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Body
    ctx.beginPath();
    ctx.ellipse(2, -2, r * 0.95, r * 0.58, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Snout facing left
    ctx.beginPath();
    ctx.ellipse(-r * 0.85, -10, r * 0.52, r * 0.34, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Glowing Eye
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-r * 1.0, -12, e.isBoss ? 4 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.typeId === 'mimic') {
    // Hopping Treasure Chest Mimic with snapping jagged teeth!
    ctx.fillStyle = mainFill;
    ctx.strokeStyle = accFill;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-r, -r * 0.9, r * 2, r * 1.5, 4);
    ctx.fill();
    ctx.stroke();
    // Snapping mouth gap
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(-r, -4, r * 1.8, 9);
    // White teeth
    ctx.fillStyle = '#ffffff';
    for (let t = -2; t <= 1; t++) {
      ctx.beginPath();
      ctx.moveTo(t * 7 - 2, -4);
      ctx.lineTo(t * 7 + 1, 2);
      ctx.lineTo(t * 7 + 4, -4);
      ctx.closePath();
      ctx.fill();
    }
    // Purple tongue
    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.ellipse(-r * 0.7, 4, 7, 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.typeId === 'boss_owlbear') {
    // Hulking Tyrant Owlbear facing LEFT
    ctx.fillStyle = mainFill;
    ctx.strokeStyle = accFill;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(2, -4, r * 0.92, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Owl Head + Golden Beak
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.arc(-r * 0.42, -r * 0.62, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-r * 0.82, -r * 0.66);
    ctx.lineTo(-r * 1.25, -r * 0.45);
    ctx.lineTo(-r * 0.75, -r * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-r * 0.62, -r * 0.72, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Humanoid / Monster side sprite (Goblin, Orc, Skeleton, Lich, Mind Flayer, etc.)
    const leg = Math.sin(e.walkPhase) * 5;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = Math.max(3, r * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3, 2);
    ctx.lineTo(-3 - leg, r * 0.7);
    ctx.moveTo(4, 2);
    ctx.lineTo(4 + leg, r * 0.7);
    ctx.stroke();

    // Body
    ctx.fillStyle = mainFill;
    ctx.strokeStyle = '#09070d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-r * 0.65, -r * 0.8, r * 1.3, r * 1.15, 5);
    ctx.fill();
    ctx.stroke();

    // Head facing LEFT
    ctx.fillStyle = e.isUndead ? '#e2e8f0' : mainFill;
    ctx.beginPath();
    ctx.arc(-2, -r * 1.05, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Monster ears / crown / tentacles
    if (e.typeId === 'goblin' || e.typeId === 'hobgoblin' || e.typeId === 'orc') {
      ctx.fillStyle = mainFill;
      ctx.beginPath();
      ctx.moveTo(4, -r * 1.12);
      ctx.lineTo(r * 0.95, -r * 1.38);
      ctx.lineTo(5, -r * 0.85);
      ctx.closePath();
      ctx.fill();
    } else if (e.typeId === 'boss_lich') {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-10, -r * 1.5);
      ctx.lineTo(-4, -r * 1.95);
      ctx.lineTo(2, -r * 1.55);
      ctx.lineTo(8, -r * 1.9);
      ctx.lineTo(10, -r * 1.45);
      ctx.closePath();
      ctx.fill();
    } else if (e.typeId === 'mindflayer') {
      ctx.strokeStyle = '#f0abfc';
      ctx.lineWidth = 2;
      for (let t = -1; t <= 1; t++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, -r * 0.85);
        ctx.quadraticCurveTo(-r * 0.95, -r * 0.5 + t * 5, -r * 0.7, -r * 0.2 + t * 4);
        ctx.stroke();
      }
    }

    // Fierce glowing eye facing LEFT
    ctx.fillStyle = e.typeId === 'boss_lich' ? '#22d3ee' : '#fef08a';
    ctx.beginPath();
    ctx.arc(-r * 0.34, -r * 1.1, Math.max(2, r * 0.14), 0, Math.PI * 2);
    ctx.fill();

    // Weapon held leftwards
    ctx.strokeStyle = accFill;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, -r * 0.2);
    ctx.lineTo(-r * 1.18, -r * 0.72);
    ctx.stroke();
  }

  ctx.restore();

  // Burn flame indicator
  if (e.burnTimer > 0) {
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(r * 0.6, -r * 1.1, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Assassin's Mark diamond
  if (e.markedTimer > 0) {
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.95 - 8);
    ctx.lineTo(5, -r * 1.95 - 2);
    ctx.lineTo(0, -r * 1.95 + 4);
    ctx.lineTo(-5, -r * 1.95 - 2);
    ctx.closePath();
    ctx.stroke();
  }

  // HP Bar above enemy
  const bw = e.isBoss ? r * 2.8 : Math.max(28, r * 2.1);
  const bh = e.isBoss ? 7 : 4.5;
  const by = -r * (e.isBoss ? 1.85 : 1.78);
  ctx.fillStyle = 'rgba(0,0,0,0.82)';
  ctx.fillRect(-bw / 2, by, bw, bh);
  const pct = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
  ctx.fillStyle = e.isBoss ? '#f43f5e' : '#ef4444';
  ctx.fillRect(-bw / 2, by, bw * pct, bh);

  if (e.isBoss) {
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 11px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(e.nameKo, 0, by - 7);
  }

  ctx.restore();
}

/* =========================================================================
   BOUNCE PHYSICS TABLE RENDERER (PHASE 2)
   ========================================================================= */

function drawTableBackground(ctx: CanvasRenderingContext2D, _wave: number, time: number) {
  ctx.fillStyle = '#0f0a14';
  ctx.fillRect(0, 0, TABLE_WIDTH, TABLE_HEIGHT);

  const grad = ctx.createRadialGradient(
    TABLE_WIDTH / 2,
    TABLE_HEIGHT / 2,
    40,
    TABLE_WIDTH / 2,
    TABLE_HEIGHT / 2,
    TABLE_WIDTH * 0.65
  );
  grad.addColorStop(0, '#221730');
  grad.addColorStop(1, '#110c18');

  ctx.fillStyle = grad;
  ctx.fillRect(WALL_PAD, WALL_PAD, TABLE_WIDTH - WALL_PAD * 2, TABLE_HEIGHT - WALL_PAD * 2);

  ctx.save();
  ctx.strokeStyle = 'rgba(212, 162, 76, 0.065)';
  ctx.lineWidth = 1;
  const cell = 36;
  for (let x = WALL_PAD; x <= TABLE_WIDTH - WALL_PAD; x += cell) {
    ctx.beginPath();
    ctx.moveTo(x, WALL_PAD);
    ctx.lineTo(x, TABLE_HEIGHT - WALL_PAD);
    ctx.stroke();
  }
  for (let y = WALL_PAD; y <= TABLE_HEIGHT - WALL_PAD; y += cell) {
    ctx.beginPath();
    ctx.moveTo(WALL_PAD, y);
    ctx.lineTo(TABLE_WIDTH - WALL_PAD, y);
    ctx.stroke();
  }

  ctx.strokeStyle = `rgba(212, 162, 76, ${0.12 + 0.04 * Math.sin(time * 2)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(TABLE_WIDTH / 2, 252, 140, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(TABLE_WIDTH / 2, 252, 148, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#c89b3c';
  ctx.lineWidth = 3;
  ctx.strokeRect(WALL_PAD, WALL_PAD, TABLE_WIDTH - WALL_PAD * 2, TABLE_HEIGHT - WALL_PAD * 2);

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(WALL_PAD + 5, WALL_PAD + 5, TABLE_WIDTH - WALL_PAD * 2 - 10, TABLE_HEIGHT - WALL_PAD * 2 - 10);

  const corners = [
    [WALL_PAD, WALL_PAD],
    [TABLE_WIDTH - WALL_PAD, WALL_PAD],
    [WALL_PAD, TABLE_HEIGHT - WALL_PAD],
    [TABLE_WIDTH - WALL_PAD, TABLE_HEIGHT - WALL_PAD],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStatPads(
  ctx: CanvasRenderingContext2D,
  time: number,
  hacks: HackId[],
  alphaScale: number
) {
  const overcharged = hacks.includes('pad_overcharge');
  const tripleCenter = hacks.includes('bullseye_triple');

  ctx.save();
  ctx.globalAlpha = alphaScale;

  for (const pad of DEFAULT_TABLE_PADS) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3 + pad.x * 0.02);

    const grad = ctx.createRadialGradient(pad.x, pad.y, 4, pad.x, pad.y, pad.radius + 8);
    grad.addColorStop(0, `${pad.color}44`);
    grad.addColorStop(0.75, `${pad.color}18`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, pad.radius + 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pad.color;
    ctx.lineWidth = pad.type === 'center_d20' ? 2.8 : 2;
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, pad.radius, 0, Math.PI * 2);
    ctx.stroke();

    if (pad.type === 'center_d20') {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(time * 0.45);
      const r = pad.radius * 0.72;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = ((Math.PI * 2) / 3) * i - Math.PI / 2;
        const px = Math.cos(a) * r * 0.62;
        const py = Math.sin(a) * r * 0.62;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 13px Cinzel, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('d20', pad.x, pad.y - 7);
      ctx.font = '900 15px "Noto Sans KR", sans-serif';
      ctx.fillStyle = '#ffd700';
      ctx.fillText(tripleCenter ? '×3' : '×2', pad.x, pad.y + 11);
    } else {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(time * 0.6 * (pad.x < TABLE_WIDTH / 2 ? 1 : -1));
      ctx.strokeStyle = `${pad.color}88`;
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, pad.radius - 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const labelBonus =
        pad.type === 'atk'
          ? overcharged ? '+26%' : '+16%'
          : pad.type === 'spd'
            ? overcharged ? '+24%' : '+15%'
            : pad.type === 'hp'
              ? overcharged ? '+32%' : '+20%'
              : overcharged ? '+16%' : '+10%';

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 12px Cinzel, "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pad.labelKo, pad.x, pad.y - 7);
      ctx.fillStyle = pad.color;
      ctx.font = '800 12px "Noto Sans KR", sans-serif';
      ctx.fillText(labelBonus, pad.x, pad.y + 9);
    }

    if (pulse > 0.7 && alphaScale > 0.5) {
      ctx.fillStyle = `${pad.color}44`;
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, pad.radius + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawBumpers(ctx: CanvasRenderingContext2D, bumpers: TableBumper[], time: number) {
  for (const b of bumpers) {
    ctx.save();
    const scale = 1 + b.hitFlash * 0.28;
    ctx.translate(b.x, b.y);
    ctx.scale(scale, scale);

    ctx.shadowColor = b.hitFlash > 0.1 ? '#ffd700' : '#f59e0b';
    ctx.shadowBlur = 10 + b.hitFlash * 16;

    const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, b.radius);
    g.addColorStop(0, b.hitFlash > 0.2 ? '#ffffff' : '#fde68a');
    g.addColorStop(0.55, '#d97706');
    g.addColorStop(1, '#78350f');

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.rotate(time * 0.8);
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

function drawSlingshotLauncher(
  ctx: CanvasRenderingContext2D,
  nextQueued: QueuedHero | null,
  aim: AimState,
  time: number
) {
  ctx.save();

  ctx.fillStyle = 'rgba(212, 162, 76, 0.14)';
  ctx.strokeStyle = 'rgba(212, 162, 76, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(LAUNCHER_X, LAUNCHER_Y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const leftPost = { x: LAUNCHER_X - 34, y: LAUNCHER_Y - 4 };
  const rightPost = { x: LAUNCHER_X + 34, y: LAUNCHER_Y - 4 };
  for (const post of [leftPost, rightPost]) {
    ctx.fillStyle = '#c89b3c';
    ctx.beginPath();
    ctx.arc(post.x, post.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!nextQueued) {
    ctx.fillStyle = 'rgba(203, 213, 225, 0.55)';
    ctx.font = '700 11px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('대기 영웅 없음', LAUNCHER_X, LAUNCHER_Y + 4);
    ctx.restore();
    return;
  }

  const orbX = aim.dragging ? aim.dragX : LAUNCHER_X;
  const orbY = aim.dragging ? aim.dragY : LAUNCHER_Y;

  if (aim.dragging) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(leftPost.x, leftPost.y);
    ctx.lineTo(orbX, orbY);
    ctx.lineTo(rightPost.x, rightPost.y);
    ctx.stroke();

    const pts = predictAimTrajectory(LAUNCHER_X, LAUNCHER_Y, aim.vx, aim.vy, 20, 34);
    for (let i = 0; i < pts.length; i += 2) {
      const p = pts[i];
      const alpha = Math.max(0.15, 1 - i / pts.length);
      ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2 - (i / pts.length) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const bob = Math.sin(time * 5) * 4;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(LAUNCHER_X, LAUNCHER_Y - 36 + bob);
    ctx.lineTo(LAUNCHER_X, LAUNCHER_Y - 56 + bob);
    ctx.moveTo(LAUNCHER_X - 7, LAUNCHER_Y - 49 + bob);
    ctx.lineTo(LAUNCHER_X, LAUNCHER_Y - 58 + bob);
    ctx.lineTo(LAUNCHER_X + 7, LAUNCHER_Y - 49 + bob);
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.font = '700 11px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('아래로 당겨 발사! (클릭=자동)', LAUNCHER_X, LAUNCHER_Y + 42);
  }

  const dummyHero: HeroEntity = {
    id: nextQueued.id,
    classId: nextQueued.classId,
    level: nextQueued.level,
    x: orbX,
    y: orbY,
    vx: 0,
    vy: 0,
    homeX: orbX,
    homeY: orbY,
    radius: nextQueued.classId === 'dragon' ? 25 : 21,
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
    hp: 100,
    maxHp: 100,
    shield: 0,
    atkCooldown: 0,
    alive: true,
    revivedThisWave: false,
    bardInspireTimer: 0,
    hitFlash: 0,
    attackFlash: 0,
    mergeGlow: nextQueued.fromJackpot ? 0.8 : 0,
    facingAngle: 0,
    walkPhase: 0,
    isMoving: false,
    formationX: orbX,
    formationY: orbY,
    totalDamageDealt: 0,
  };
  drawHeroToken(ctx, dummyHero, time, false);

  ctx.restore();
}

export function drawHeroToken(
  ctx: CanvasRenderingContext2D,
  h: HeroEntity,
  _time: number,
  isSelected: boolean
) {
  const def = HERO_CLASSES[h.classId];
  ctx.save();
  ctx.translate(h.x, h.y);

  if (isSelected) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, h.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, h.radius * 0.72, h.radius * 0.88, h.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (h.mergeGlow > 0.05 || h.classId === 'dragon' || h.centerMult >= 2) {
    ctx.shadowColor = h.classId === 'dragon' ? '#ff6b00' : '#ffd700';
    ctx.shadowBlur = 12 + h.mergeGlow * 18;
  }

  const grad = ctx.createRadialGradient(-h.radius * 0.3, -h.radius * 0.3, 2, 0, 0, h.radius);
  grad.addColorStop(0, h.hitFlash > 0.3 ? '#ffffff' : def.accentColor);
  grad.addColorStop(0.45, def.color);
  grad.addColorStop(1, '#120d19');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
  ctx.fill();

  const rimColor =
    h.level >= 4
      ? '#ff6b4a'
      : h.level === 3
        ? '#ffd700'
        : h.level === 2
          ? '#c084fc'
          : '#e2e8f0';
  ctx.lineWidth = h.level >= 2 ? 3.2 : 2.2;
  ctx.strokeStyle = rimColor;
  ctx.stroke();
  ctx.shadowBlur = 0;

  drawHeroClassEmblem(ctx, h.classId, h.radius * 0.62);

  // Level Pill Badge
  const bx = h.radius * 0.72;
  const by = -h.radius * 0.72;
  ctx.fillStyle = h.level >= 3 ? '#b45309' : h.level === 2 ? '#6b21a8' : '#1e293b';
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bx, by, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 10px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${h.level}`, bx, by + 0.5);

  if (h.centerMult >= 2) {
    const cx = -h.radius * 0.72;
    const cy = -h.radius * 0.72;
    ctx.fillStyle = '#ca8a04';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 9px "Noto Sans KR", sans-serif';
    ctx.fillText(`×${h.centerMult}`, cx, cy + 0.5);
  }

  if (h.feats.length > 0) {
    const pips = Math.min(4, h.feats.length);
    for (let i = 0; i < pips; i++) {
      const px = (i - (pips - 1) / 2) * 7;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(px, h.radius + 6, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawHeroClassEmblem(ctx: CanvasRenderingContext2D, classId: HeroClassId, s: number) {
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.8, s * 0.14);

  if (classId === 'fighter') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.85);
    ctx.lineTo(s * 0.68, -s * 0.52);
    ctx.lineTo(s * 0.55, s * 0.28);
    ctx.lineTo(0, s * 0.9);
    ctx.lineTo(-s * 0.55, s * 0.28);
    ctx.lineTo(-s * 0.68, -s * 0.52);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.65);
    ctx.lineTo(0, s * 0.65);
    ctx.moveTo(-s * 0.35, -s * 0.1);
    ctx.lineTo(s * 0.35, -s * 0.1);
    ctx.stroke();
  } else if (classId === 'ranger') {
    ctx.beginPath();
    ctx.arc(-s * 0.22, 0, s * 0.78, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.02, -s * 0.74);
    ctx.lineTo(s * 0.02, s * 0.74);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.8, s * 0.14);
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, 0);
    ctx.lineTo(s * 0.78, 0);
    ctx.lineTo(s * 0.46, -s * 0.26);
    ctx.moveTo(s * 0.78, 0);
    ctx.lineTo(s * 0.46, s * 0.26);
    ctx.stroke();
  } else if (classId === 'wizard') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.92);
    ctx.lineTo(s * 0.56, s * 0.42);
    ctx.lineTo(-s * 0.56, s * 0.42);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, s * 0.46, s * 0.85, s * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, -s * 0.1, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (classId === 'rogue') {
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.rotate(sign * 0.68);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.85);
      ctx.lineTo(s * 0.18, s * 0.22);
      ctx.lineTo(-s * 0.18, s * 0.22);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, s * 0.26);
      ctx.lineTo(s * 0.34, s * 0.26);
      ctx.moveTo(0, s * 0.26);
      ctx.lineTo(0, s * 0.78);
      ctx.stroke();
      ctx.restore();
    }
  } else if (classId === 'cleric') {
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(254, 249, 195, 0.35)';
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i;
      const len = i % 2 === 0 ? s * 0.88 : s * 0.62;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
  } else if (classId === 'barbarian') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.82);
    ctx.lineTo(0, s * 0.88);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.38);
      ctx.quadraticCurveTo(sign * s * 0.88, -s * 0.66, sign * s * 0.82, -s * 0.08);
      ctx.quadraticCurveTo(sign * s * 0.82, s * 0.45, 0, s * 0.16);
      ctx.closePath();
      ctx.fill();
    }
  } else if (classId === 'bard') {
    ctx.beginPath();
    ctx.ellipse(-s * 0.2, s * 0.38, s * 0.36, s * 0.28, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 0.1, s * 0.3);
    ctx.lineTo(s * 0.1, -s * 0.72);
    ctx.lineTo(s * 0.72, -s * 0.42);
    ctx.lineTo(s * 0.72, -s * 0.08);
    ctx.stroke();
  } else if (classId === 'dragon') {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.82);
    ctx.lineTo(s * 0.55, s * 0.1);
    ctx.lineTo(s * 0.85, -s * 0.75);
    ctx.lineTo(s * 0.32, -s * 0.32);
    ctx.lineTo(0, -s * 0.65);
    ctx.lineTo(-s * 0.32, -s * 0.32);
    ctx.lineTo(-s * 0.85, -s * 0.75);
    ctx.lineTo(-s * 0.55, s * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(-s * 0.22, s * 0.06, s * 0.12, 0, Math.PI * 2);
    ctx.arc(s * 0.22, s * 0.06, s * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const angle = Math.atan2(p.vy, p.vx);
  ctx.rotate(angle);

  if (p.kind === 'arrow') {
    ctx.strokeStyle = '#bef264';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(9, 0);
    ctx.lineTo(4, -3.5);
    ctx.moveTo(9, 0);
    ctx.lineTo(4, 3.5);
    ctx.stroke();
  } else if (p.kind === 'fireball' || p.kind === 'breath') {
    ctx.shadowColor = '#ff5722';
    ctx.shadowBlur = 14;
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius);
    g.addColorStop(0, '#fff7ed');
    g.addColorStop(0.45, '#fb923c');
    g.addColorStop(1, 'rgba(239, 68, 68, 0.2)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'beholder_ray') {
    ctx.shadowColor = '#e879f9';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
  } else {
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawLightningArcs(ctx: CanvasRenderingContext2D, arcs: LightningArc[]) {
  for (const arc of arcs) {
    if (arc.points.length < 2) continue;
    const alpha = Math.max(0, 1 - arc.life / arc.maxLife);
    ctx.save();
    ctx.strokeStyle = arc.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3;
    ctx.shadowColor = arc.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(arc.points[0].x, arc.points[0].y);
    for (let i = 1; i < arc.points.length; i++) {
      const prev = arc.points[i - 1];
      const curr = arc.points[i];
      const midX = (prev.x + curr.x) / 2 + (Math.random() - 0.5) * 18;
      const midY = (prev.y + curr.y) / 2 + (Math.random() - 0.5) * 18;
      ctx.lineTo(midX, midY);
      ctx.lineTo(curr.x, curr.y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3.2 * p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'star') {
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 8);
      ctx.fillRect(-p.radius, -p.radius * 0.4, p.radius * 2, p.radius * 0.8);
      ctx.fillRect(-p.radius * 0.4, -p.radius, p.radius * 0.8, p.radius * 2);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]) {
  for (const f of texts) {
    const alpha = Math.max(0, 1 - Math.pow(f.life / f.maxLife, 1.8));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `${f.bold ? '900' : '700'} ${f.size}px "Noto Sans KR", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = 'rgba(10, 6, 16, 0.9)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}
