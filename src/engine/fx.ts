import { FloatText, Particle } from '../types/game';

export interface FxLayer {
  particles: Particle[];
  texts: FloatText[];
  shake: number;
  silent?: boolean;
}

export function burst(fx: FxLayer, x: number, y: number, color: string, n = 10, speed = 60, kind: Particle['kind'] = 'spark') {
  if (fx.silent || fx.particles.length > 420) return;
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.6;
    const v = speed * (0.4 + Math.random() * 0.8);
    fx.particles.push({
      kind,
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      size: 1 + Math.random() * 1.4,
      color,
      life: 0,
      maxLife: 0.3 + Math.random() * 0.35,
    });
  }
}

export function ring(fx: FxLayer, x: number, y: number, color: string, radius: number, maxLife = 0.4) {
  if (fx.silent) return;
  fx.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, size: radius, color, life: 0, maxLife });
}

export function slash(fx: FxLayer, x: number, y: number, color: string, size: number, dir: number) {
  if (fx.silent) return;
  fx.particles.push({ kind: 'slash', x, y, vx: dir, vy: 0, size, color, life: 0, maxLife: 0.2 });
}

export function floatText(fx: FxLayer, x: number, y: number, text: string, color: string, size = 1, maxLife = 0.9) {
  if (fx.silent) return;
  if (fx.texts.length > 70) fx.texts.shift();
  fx.texts.push({ x, y, vy: -26, text, color, size, life: 0, maxLife });
}

export function stepFx(fx: FxLayer, dt: number) {
  fx.shake = Math.max(0, fx.shake - dt * 18);
  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const p = fx.particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      fx.particles.splice(i, 1);
      continue;
    }
    if (p.kind === 'ring' || p.kind === 'slash') continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const drag = Math.pow(0.92, dt * 60);
    p.vx *= drag;
    p.vy *= drag;
    if (p.kind === 'flame') p.vy -= 60 * dt;
  }
  for (let i = fx.texts.length - 1; i >= 0; i--) {
    const t = fx.texts[i];
    t.life += dt;
    if (t.life >= t.maxLife) {
      fx.texts.splice(i, 1);
      continue;
    }
    t.y += t.vy * dt;
    t.vy *= Math.pow(0.93, dt * 60);
  }
}
