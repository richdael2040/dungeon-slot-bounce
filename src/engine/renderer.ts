import { HERO_CLASSES } from '../data/classes';
import { getRegionForWave } from '../data/waves';
import {
  DEFENSE_LINE_Y,
  EnemyEntity,
  FloatingText,
  HackId,
  HeroClassId,
  HeroEntity,
  LAUNCHER_X,
  LAUNCHER_Y,
  LightningArc,
  Particle,
  Projectile,
  QueuedHero,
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

  drawTableBackground(ctx, wave, time, 'BOUNCE');
  drawStatPads(ctx, time, hacks, 1.0);
  drawBumpers(ctx, state.bumpers, time);

  // Subtle highlight rings on same-class same-level merge candidates for the queued hero!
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

  // Draw heroes on table
  for (const h of state.heroes) {
    drawHeroToken(ctx, h, time, false, h.id === selectedHeroId);
  }

  // Draw Launcher & Aiming Slingshot
  drawSlingshotLauncher(ctx, nextQueued, aim, time);

  // Particles & floating texts
  drawParticles(ctx, state.particles);
  drawFloatingTexts(ctx, state.floatingTexts);

  // Combo badge in upper-right if active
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
  hacks: HackId[],
  selectedHeroId: string | null
) {
  ctx.save();
  applyScreenShake(ctx, state.screenShake);

  drawTableBackground(ctx, state.wave, time, 'BATTLE');
  // Faint rune pads underneath the battle arena so players feel continuity
  drawStatPads(ctx, time, hacks, 0.2);

  // Top Dungeon Gate Arch
  drawDungeonGate(ctx, time);

  // Bottom Defense Line
  drawDefenseLine(ctx, time);

  // Draw Heroes (dead ghosts faded slightly, alive sharp)
  for (const h of state.heroes) {
    if (!h.alive) continue;
    drawHeroToken(ctx, h, time, true, h.id === selectedHeroId);
  }

  // Draw Enemies
  for (const e of state.enemies) {
    if (!e.alive) continue;
    drawEnemyToken(ctx, e, time);
  }

  // Draw Projectiles
  for (const p of state.projectiles) {
    drawProjectile(ctx, p);
  }

  // Draw Lightning Arcs
  drawLightningArcs(ctx, state.lightningArcs);

  // Particles & Floating Damage Numbers
  drawParticles(ctx, state.particles);
  drawFloatingTexts(ctx, state.floatingTexts);

  ctx.restore();
}

function applyScreenShake(ctx: CanvasRenderingContext2D, shake: number) {
  if (shake > 0.3) {
    const ox = (Math.random() - 0.5) * shake;
    const oy = (Math.random() - 0.5) * shake;
    ctx.translate(ox, oy);
  }
}

function drawTableBackground(
  ctx: CanvasRenderingContext2D,
  wave: number,
  time: number,
  mode: 'BOUNCE' | 'BATTLE'
) {
  const region = getRegionForWave(wave);

  // Outer mahogany brass frame
  ctx.fillStyle = '#0f0a14';
  ctx.fillRect(0, 0, TABLE_WIDTH, TABLE_HEIGHT);

  // Playable felt/stone tabletop gradient
  const grad = ctx.createRadialGradient(
    TABLE_WIDTH / 2,
    TABLE_HEIGHT / 2,
    40,
    TABLE_WIDTH / 2,
    TABLE_HEIGHT / 2,
    TABLE_WIDTH * 0.65
  );
  grad.addColorStop(0, mode === 'BATTLE' ? region.bgTint : '#221730');
  grad.addColorStop(1, '#110c18');

  ctx.fillStyle = grad;
  ctx.fillRect(WALL_PAD, WALL_PAD, TABLE_WIDTH - WALL_PAD * 2, TABLE_HEIGHT - WALL_PAD * 2);

  // Subtle tabletop grid (1-inch D&D battlemat squares!)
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

  // Ornate center magic circle engravings
  ctx.strokeStyle = `rgba(212, 162, 76, ${0.12 + 0.04 * Math.sin(time * 2)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(TABLE_WIDTH / 2, 252, 140, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(TABLE_WIDTH / 2, 252, 148, 0, Math.PI * 2);
  ctx.stroke();

  // Outer brass border
  ctx.strokeStyle = '#c89b3c';
  ctx.lineWidth = 3;
  ctx.strokeRect(WALL_PAD, WALL_PAD, TABLE_WIDTH - WALL_PAD * 2, TABLE_HEIGHT - WALL_PAD * 2);

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(WALL_PAD + 5, WALL_PAD + 5, TABLE_WIDTH - WALL_PAD * 2 - 10, TABLE_HEIGHT - WALL_PAD * 2 - 10);

  // Brass corner studs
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

    // Outer glow
    const grad = ctx.createRadialGradient(pad.x, pad.y, 4, pad.x, pad.y, pad.radius + 8);
    grad.addColorStop(0, `${pad.color}44`);
    grad.addColorStop(0.75, `${pad.color}18`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, pad.radius + 8, 0, Math.PI * 2);
    ctx.fill();

    // Inner rune ring
    ctx.strokeStyle = pad.color;
    ctx.lineWidth = pad.type === 'center_d20' ? 2.8 : 2;
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, pad.radius, 0, Math.PI * 2);
    ctx.stroke();

    if (pad.type === 'center_d20') {
      // Draw rotating d20 icosahedron hexagon inside center bullseye!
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

      // Inner d20 triangle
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
      // Rotating dashed inner rune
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

    // Subtle shimmer dot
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

    // Glow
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

    // Inner arcane diamond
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

  // Wooden brass launcher pedestal
  ctx.fillStyle = 'rgba(212, 162, 76, 0.14)';
  ctx.strokeStyle = 'rgba(212, 162, 76, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(LAUNCHER_X, LAUNCHER_Y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Anchor posts on left & right of launcher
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

  // Elastic bowstring when dragging
  if (aim.dragging) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(leftPost.x, leftPost.y);
    ctx.lineTo(orbX, orbY);
    ctx.lineTo(rightPost.x, rightPost.y);
    ctx.stroke();

    // Dotted trajectory prediction with bounce!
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
    // Pulsing guide arrow upward inviting player to pull & shoot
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

  // Draw the queued Hero miniature in launcher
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
    facingAngle: -Math.PI / 2,
    totalDamageDealt: 0,
  };
  drawHeroToken(ctx, dummyHero, time, false, false);

  ctx.restore();
}

export function drawHeroToken(
  ctx: CanvasRenderingContext2D,
  h: HeroEntity,
  time: number,
  inBattle: boolean,
  isSelected: boolean
) {
  const def = HERO_CLASSES[h.classId];
  ctx.save();
  ctx.translate(h.x, h.y);

  // Subtle attack lunge bounce
  if (h.attackFlash > 0.05) {
    const lunge = Math.sin(h.attackFlash * Math.PI) * 5;
    ctx.translate(Math.cos(h.facingAngle) * lunge, Math.sin(h.facingAngle) * lunge);
  }

  // Bard Inspire aura
  if (h.bardInspireTimer > 0) {
    ctx.strokeStyle = `rgba(236, 72, 153, ${0.5 + 0.3 * Math.sin(time * 9)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, h.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Selection highlight
  if (isSelected) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, h.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, h.radius * 0.72, h.radius * 0.88, h.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Merge/Dragon glow
  if (h.mergeGlow > 0.05 || h.classId === 'dragon' || h.centerMult >= 2) {
    ctx.shadowColor = h.classId === 'dragon' ? '#ff6b00' : '#ffd700';
    ctx.shadowBlur = 12 + h.mergeGlow * 18;
  }

  // Medallion base gradient
  const grad = ctx.createRadialGradient(-h.radius * 0.3, -h.radius * 0.3, 2, 0, 0, h.radius);
  grad.addColorStop(0, h.hitFlash > 0.3 ? '#ffffff' : def.accentColor);
  grad.addColorStop(0.45, def.color);
  grad.addColorStop(1, '#120d19');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
  ctx.fill();

  // Metallic rim colored by Level!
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

  // Custom D&D Class Emblem inside token
  drawHeroClassEmblem(ctx, h.classId, h.radius * 0.62);

  // Level Pill Badge (top-right)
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

  // Center ×2 / ×3 crown pill (top-left)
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

  // Battle HP & Shield bars
  if (inBattle) {
    const bw = h.radius * 2.1;
    const bh = 5;
    const byBar = h.radius + 5;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(-bw / 2, byBar, bw, bh);

    const hpPct = Math.max(0, Math.min(1, h.hp / Math.max(1, h.maxHp)));
    ctx.fillStyle = hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(-bw / 2, byBar, bw * hpPct, bh);

    if (h.shield > 0) {
      const shPct = Math.min(1, h.shield / Math.max(1, h.maxHp));
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-bw / 2, byBar - 2.5, bw * shPct, 2);
    }
  } else if (h.feats.length > 0) {
    // Small golden star pips below hero on Bounce table showing Feat count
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
    // Kite shield + sword cross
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
    // Recurve Bow + Arrow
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
    // Pointed Wizard Hat + Arcane Star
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
    // Crossed Twin Daggers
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
    // Sunburst Radiant Cross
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
    // Double-Headed Greataxe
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
    // Musical Lute / Eighth Note Spark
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
    // Fierce Horned Dragon Crest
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
    // Glowing eyes
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(-s * 0.22, s * 0.06, s * 0.12, 0, Math.PI * 2);
    ctx.arc(s * 0.22, s * 0.06, s * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawEnemyToken(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number) {
  ctx.save();
  ctx.translate(e.x, e.y);

  // Boss ominous ground aura
  if (e.isBoss) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 5);
    ctx.strokeStyle = `rgba(239, 68, 68, ${0.45 + pulse * 0.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 8 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Status aura tints
  if (e.slowTimer > 0) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.burnTimer > 0) {
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Enemy body medallion
  const grad = ctx.createRadialGradient(-e.radius * 0.25, -e.radius * 0.25, 2, 0, 0, e.radius);
  grad.addColorStop(0, e.hitFlash > 0.3 ? '#ffffff' : e.accentColor);
  grad.addColorStop(0.6, e.color);
  grad.addColorStop(1, '#09070d');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = e.isBoss ? '#facc15' : '#1f2937';
  ctx.lineWidth = e.isBoss ? 3.2 : 2;
  ctx.stroke();

  // Iconic D&D Monster Silhouette Details
  const r = e.radius;
  if (e.typeId === 'boss_beholder') {
    // Eyestalks!
    ctx.strokeStyle = '#d8b4fe';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI + (Math.PI / 5) * i + Math.sin(time * 4 + i) * 0.12;
      const ex = Math.cos(a) * (r + 12);
      const ey = Math.sin(a) * (r + 12);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(ex, ey, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Giant central eye
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(0, -2, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, -2, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.typeId === 'boss_tiamat' || e.typeId === 'wyvern' || e.typeId === 'dragonborn') {
    // Dragon horns + fierce glowing eyes
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.55);
    ctx.lineTo(-r * 0.85, -r * 1.15);
    ctx.lineTo(-r * 0.15, -r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(r * 0.45, -r * 0.55);
    ctx.lineTo(r * 0.85, -r * 1.15);
    ctx.lineTo(r * 0.15, -r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-r * 0.26, -r * 0.05, r * 0.14, 0, Math.PI * 2);
    ctx.arc(r * 0.26, -r * 0.05, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.typeId === 'boss_lich' || e.typeId === 'skeleton' || e.typeId === 'wight') {
    // Glowing skull eyes & teeth
    ctx.fillStyle = e.typeId === 'boss_lich' ? '#22d3ee' : '#0f172a';
    ctx.beginPath();
    ctx.arc(-r * 0.26, -r * 0.1, r * 0.18, 0, Math.PI * 2);
    ctx.arc(r * 0.26, -r * 0.1, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-r * 0.3, r * 0.22, r * 0.6, r * 0.18);
  } else if (e.typeId === 'mimic') {
    // Treasure chest latch + jagged teeth!
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-r * 0.55, -r * 0.12, r * 1.1, r * 0.18);
    ctx.fillStyle = '#ffffff';
    for (let t = -2; t <= 2; t++) {
      ctx.beginPath();
      ctx.moveTo(t * r * 0.22 - 3, r * 0.08);
      ctx.lineTo(t * r * 0.22, r * 0.34);
      ctx.lineTo(t * r * 0.22 + 3, r * 0.08);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Fierce monster eyes + fangs/ears
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.1, r * 0.15, 0, Math.PI * 2);
    ctx.arc(r * 0.28, -r * 0.1, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.1, r * 0.07, 0, Math.PI * 2);
    ctx.arc(r * 0.28, -r * 0.1, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }

  // Assassin's Mark indicator
  if (e.markedTimer > 0) {
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r - 12);
    ctx.lineTo(5, -r - 5);
    ctx.lineTo(0, -r + 2);
    ctx.lineTo(-5, -r - 5);
    ctx.closePath();
    ctx.stroke();
  }

  // HP Bar above enemy
  const bw = e.isBoss ? r * 2.8 : r * 2.1;
  const bh = e.isBoss ? 7 : 4.5;
  const by = -r - (e.isBoss ? 14 : 9);
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillRect(-bw / 2, by, bw, bh);
  const pct = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
  ctx.fillStyle = e.isBoss ? '#f43f5e' : '#ef4444';
  ctx.fillRect(-bw / 2, by, bw * pct, bh);

  if (e.isBoss) {
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 11px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(e.nameKo, 0, by - 6);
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
    ctx.moveTo(-9, 0);
    ctx.lineTo(8, 0);
    ctx.lineTo(3, -3.5);
    ctx.moveTo(8, 0);
    ctx.lineTo(3, 3.5);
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
    ctx.moveTo(-12, 0);
    ctx.lineTo(10, 0);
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

function drawDungeonGate(ctx: CanvasRenderingContext2D, time: number) {
  ctx.save();
  const gx = TABLE_WIDTH / 2;
  const glow = 0.4 + 0.25 * Math.sin(time * 3);
  const grad = ctx.createLinearGradient(gx - 150, WALL_PAD, gx + 150, WALL_PAD + 34);
  grad.addColorStop(0, 'rgba(127, 29, 29, 0)');
  grad.addColorStop(0.5, `rgba(220, 38, 38, ${glow})`);
  grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(gx - 150, WALL_PAD, 300, 22);

  ctx.fillStyle = '#fca5a5';
  ctx.font = '800 10px Cinzel, "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▼ DUNGEON GATE · 몬스터 침공구 ▼', gx, WALL_PAD + 14);
  ctx.restore();
}

function drawDefenseLine(ctx: CanvasRenderingContext2D, time: number) {
  ctx.save();
  const pulse = 0.5 + 0.35 * Math.sin(time * 4);
  ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(WALL_PAD + 6, DEFENSE_LINE_Y);
  ctx.lineTo(TABLE_WIDTH - WALL_PAD - 6, DEFENSE_LINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
  ctx.font = '700 10px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🛡️ 성채 방어선 — 적이 이 선을 넘으면 하트 -1', TABLE_WIDTH / 2, DEFENSE_LINE_Y + 15);
  ctx.restore();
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
