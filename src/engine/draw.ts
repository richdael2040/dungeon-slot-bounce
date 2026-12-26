import { ADVANCED } from '../data/advanced';
import { HERO_CLASSES, HERO_GRADES } from '../data/classes';
import { AdvancedId, Hero, HeroClassId, HeroGrade, Particle } from '../types/game';
import { FxLayer } from './fx';
import { bake, HERO_SPRITES, heroSpriteOpts } from './pixelSprites';

export const FONT = "'Galmuri11', 'Noto Sans KR', sans-serif";

export function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  px: number,
  color: string,
  align: CanvasTextAlign = 'center',
  outline = '#15101c'
) {
  ctx.font = `700 ${px}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, px * 0.28);
    ctx.strokeStyle = outline;
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** Sizes the backing store to real device pixels and returns the px-per-unit factor. */
export function fitCanvas(canvas: HTMLCanvasElement, w: number, h: number): number {
  const shown = canvas.getBoundingClientRect().width || w;
  const k = Math.max(1, Math.min(2.5, (shown / w) * (window.devicePixelRatio || 1)));
  const cw = Math.round(w * k);
  const ch = Math.round(h * k);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }
  return cw / w;
}

export function drawFx(
  ctx: CanvasRenderingContext2D,
  fx: FxLayer,
  toScreen: (x: number, y: number) => [number, number],
  unit: number,
  textPx: number
) {
  for (const p of fx.particles) {
    const [x, y] = toScreen(p.x, p.y);
    const t = p.life / p.maxLife;
    ctx.globalAlpha = 1 - t * t;
    drawParticle(ctx, p, x, y, unit, t);
  }
  ctx.globalAlpha = 1;
  for (const f of fx.texts) {
    const [x, y] = toScreen(f.x, f.y);
    const t = f.life / f.maxLife;
    ctx.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
    const pop = f.life < 0.1 ? 0.7 + f.life * 3 : 1;
    text(ctx, f.text, x, y, Math.round(textPx * f.size * pop), f.color);
  }
  ctx.globalAlpha = 1;
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle, x: number, y: number, u: number, t: number) {
  ctx.fillStyle = ctx.strokeStyle = p.color;
  const px = Math.max(2, Math.round(u));
  switch (p.kind) {
    case 'ring': {
      const r = p.size * u * (0.25 + 0.75 * (1 - (1 - t) ** 3));
      ctx.lineWidth = Math.max(2, px * 1.6 * (1 - t));
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'slash': {
      const r = p.size * u;
      ctx.lineWidth = Math.max(2, px * 2.2 * (1 - t));
      ctx.beginPath();
      if (p.vx > 0) ctx.arc(x - r * 0.4, y, r, -1.2 + t, 0.9 + t * 0.6);
      else ctx.arc(x + r * 0.4, y, r, Math.PI - 0.9 - t * 0.6, Math.PI + 1.2 - t);
      ctx.stroke();
      break;
    }
    case 'star': {
      const s = Math.max(1, Math.round(p.size * u * (1 - t)));
      ctx.fillRect(Math.round(x - s * 1.5), Math.round(y - s / 2), s * 3, s);
      ctx.fillRect(Math.round(x - s / 2), Math.round(y - s * 1.5), s, s * 3);
      break;
    }
    case 'flame':
    case 'puff': {
      const s = Math.round(p.size * u * (1.8 - t));
      ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
      break;
    }
    default: {
      const s = Math.max(2, Math.round(p.size * u * (1 - t * 0.6)));
      ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
    }
  }
}

/** Head crop used for orb and list portraits: [x, y, size] in baked-sprite pixels. */
export function portraitCrop(classId: HeroClassId): [number, number, number] {
  return classId === 'dragon' ? [17, 0, 14] : [2, 0, 14];
}

export function drawOrb(
  ctx: CanvasRenderingContext2D,
  o: { classId: HeroClassId; level: number; grade: HeroGrade; adv?: AdvancedId },
  x: number,
  y: number,
  r: number,
  glow = 0,
  flash = 0
) {
  const color = o.adv ? ADVANCED[o.adv].color : HERO_CLASSES[o.classId].color;
  const rim = HERO_GRADES[o.grade].color;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + r * 0.35, r, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  if (glow > 0 || o.grade === 'legendary') {
    ctx.fillStyle = rim;
    ctx.globalAlpha = 0.25 + glow * 0.4;
    ctx.beginPath();
    ctx.arc(x, y, r + 5 + glow * 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#15101c';
  ctx.beginPath();
  ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r - 3, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#211c33';
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
  const b = bake(HERO_SPRITES[o.classId], { ...heroSpriteOpts(o.classId, o.level, o.adv), tint: flash > 0.5 ? 'white' : undefined });
  const [cx, cy, cs] = portraitCrop(o.classId);
  ctx.imageSmoothingEnabled = false;
  const s = r * 1.82;
  ctx.drawImage(b.canvas, cx, cy, cs, cs, x - s / 2, y - s / 2 + 1, s, s);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(Math.round(x - r * 0.62), Math.round(y - r * 0.72), 4, 3);
}

export function drawLevelBox(ctx: CanvasRenderingContext2D, level: number, x: number, y: number, s: number) {
  ctx.fillStyle = '#15101c';
  ctx.fillRect(Math.round(x - s / 2 - 1), Math.round(y - s / 2 - 1), s + 2, s + 2);
  ctx.fillStyle = level >= 5 ? '#ffb02e' : level === 4 ? '#c98bff' : level === 3 ? '#5fd0ff' : level === 2 ? '#8dff9a' : '#ffffff';
  ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  text(ctx, `${level}`, x + 0.5, y + 1, Math.round(s * 0.85), '#15101c', 'center', '');
}

export const heroBonus = (h: Hero) => Math.round(h.atk - h.birthAtk);
