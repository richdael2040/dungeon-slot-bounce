import React, { useEffect, useRef } from 'react';
import { BattleState, stepBattleState } from '../engine/battle';
import {
  BounceSimulationState,
  launchHeroOntoTable,
  stepBouncePhysics,
} from '../engine/physics';
import { AimState, renderBattleFrame, renderBounceFrame } from '../engine/renderer';
import {
  CharmId,
  GamePhase,
  HackId,
  LAUNCHER_X,
  LAUNCHER_Y,
  QueuedHero,
  TABLE_HEIGHT,
  TABLE_WIDTH,
} from '../types/game';

interface TableCanvasProps {
  phase: GamePhase;
  wave: number;
  battleSpeed: 1 | 2;
  hacks: HackId[];
  charms: CharmId[];
  bounceRef: React.MutableRefObject<BounceSimulationState>;
  battleRef: React.MutableRefObject<BattleState | null>;
  queuedHeroes: QueuedHero[];
  selectedHeroId: string | null;
  paused: boolean;
  hasLaunchedThisWave: boolean;
  onSelectHero: (heroId: string | null) => void;
  onHeroLaunched: (launchedQueuedId: string) => void;
  onBounceSync: () => void;
  onBattleEnd: (victory: boolean, goldEarned: number, reasonKo?: string) => void;
}

export const TableCanvas: React.FC<TableCanvasProps> = ({
  phase,
  wave,
  battleSpeed,
  hacks,
  charms,
  bounceRef,
  battleRef,
  queuedHeroes,
  selectedHeroId,
  paused,
  hasLaunchedThisWave,
  onSelectHero,
  onHeroLaunched,
  onBounceSync,
  onBattleEnd,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const aimRef = useRef<AimState>({
    dragging: false,
    dragX: LAUNCHER_X,
    dragY: LAUNCHER_Y,
    vx: 0,
    vy: -650,
    powerRatio: 0,
  });
  const battleEndedRef = useRef(false);

  // Keep latest props in refs so RAF loop never restarts unnecessarily
  const propsRef = useRef({
    phase,
    wave,
    battleSpeed,
    hacks,
    charms,
    queuedHeroes,
    selectedHeroId,
    paused,
    hasLaunchedThisWave,
    onSelectHero,
    onHeroLaunched,
    onBounceSync,
    onBattleEnd,
  });
  propsRef.current = {
    phase,
    wave,
    battleSpeed,
    hacks,
    charms,
    queuedHeroes,
    selectedHeroId,
    paused,
    hasLaunchedThisWave,
    onSelectHero,
    onHeroLaunched,
    onBounceSync,
    onBattleEnd,
  };

  useEffect(() => {
    if (phase === 'BATTLE') {
      battleEndedRef.current = false;
    }
  }, [phase, wave]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let syncTimer = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const p = propsRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      if (ctx) {
        if (p.phase === 'BOUNCE') {
          if (!p.paused) {
            stepBouncePhysics(bounceRef.current, rawDt, p.hacks, p.charms);
          }

          syncTimer += rawDt;
          const bState = bounceRef.current;
          if (
            syncTimer >= 0.12 ||
            bState.pendingMerges.length > 0 ||
            bState.d20Events.length > 0 ||
            bState.goldEarned > 0
          ) {
            syncTimer = 0;
            p.onBounceSync();
          }

          renderBounceFrame(
            ctx,
            bState,
            now / 1000,
            p.wave,
            p.hacks,
            p.queuedHeroes[0] ?? null,
            aimRef.current,
            p.selectedHeroId
          );
        } else if (p.phase === 'BATTLE' && battleRef.current) {
          const btl = battleRef.current;
          if (!p.paused && btl.status === 'running') {
            const steps = p.battleSpeed;
            for (let i = 0; i < steps; i++) {
              stepBattleState(btl, rawDt, p.charms, p.hacks);
              if (btl.status !== 'running') break;
            }
          }

          renderBattleFrame(ctx, btl, now / 1000, p.hacks, p.selectedHeroId);

          if (btl.status !== 'running' && !battleEndedRef.current) {
            battleEndedRef.current = true;
            p.onBattleEnd(btl.status === 'victory', btl.goldEarned, btl.defeatReasonKo);
          }

          syncTimer += rawDt;
          if (syncTimer >= 0.16) {
            syncTimer = 0;
            p.onBounceSync();
          }
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [bounceRef, battleRef]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: LAUNCHER_X, y: LAUNCHER_Y };
    const rect = canvas.getBoundingClientRect();
    const scaleX = TABLE_WIDTH / rect.width;
    const scaleY = TABLE_HEIGHT / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);

    // Allow selecting heroes during BOTH Bounce and Battle to inspect stats or Sacrifice!
    const currentHeroes =
      phase === 'BATTLE' && battleRef.current ? battleRef.current.heroes : bounceRef.current.heroes;

    if (phase === 'BOUNCE' && queuedHeroes.length > 0 && !paused) {
      // Check if clicking near launcher or bottom launching area
      const distLauncher = Math.hypot(pt.x - LAUNCHER_X, pt.y - LAUNCHER_Y);
      if (distLauncher <= 72 || pt.y >= LAUNCHER_Y - 35) {
        e.currentTarget.setPointerCapture(e.pointerId);
        aimRef.current = {
          dragging: true,
          dragX: LAUNCHER_X,
          dragY: LAUNCHER_Y,
          vx: 0,
          vy: -680,
          powerRatio: 0.65,
        };
        return;
      }
    }

    // Check clicking a hero on the table or marching in battle
    for (let i = currentHeroes.length - 1; i >= 0; i--) {
      const h = currentHeroes[i];
      if (!h.alive && phase === 'BATTLE') continue;
      const hitCenterY = phase === 'BATTLE' ? h.y - (h.classId === 'dragon' ? 26 : 12) : h.y;
      const hitR = phase === 'BATTLE' ? Math.max(26, h.radius + 8) : h.radius + 7;
      if (Math.hypot(pt.x - h.x, pt.y - hitCenterY) <= hitR) {
        onSelectHero(h.id);
        return;
      }
    }

    // If clicking empty upper tabletop while heroes are queued in BOUNCE, allow direct slingshot drag from anywhere!
    if (phase === 'BOUNCE' && queuedHeroes.length > 0 && !paused) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const dx = pt.x - LAUNCHER_X;
      const dy = pt.y - LAUNCHER_Y;
      const len = Math.max(1, Math.hypot(dx, dy));
      // Quick aim directly toward clicked spot!
      const speed = 780;
      const vx = (dx / len) * speed;
      const vy = Math.min(-180, (dy / len) * speed);
      aimRef.current = {
        dragging: true,
        dragX: LAUNCHER_X - (vx / speed) * 48,
        dragY: LAUNCHER_Y - (vy / speed) * 48,
        vx,
        vy,
        powerRatio: 0.78,
      };
      return;
    }

    onSelectHero(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!aimRef.current.dragging) return;
    const pt = getCanvasPoint(e);

    // Classic slingshot pull: dragging downward/sideways pulls back the bow;
    // dragging upward above launcher aims directly toward cursor (intuitive for mouse players too!)
    let dx = LAUNCHER_X - pt.x;
    let dy = LAUNCHER_Y - pt.y;

    if (pt.y < LAUNCHER_Y - 22) {
      // Direct aim mode when cursor is above launcher
      dx = pt.x - LAUNCHER_X;
      dy = pt.y - LAUNCHER_Y;
    }

    const rawDist = Math.hypot(dx, dy);
    const maxPull = 115;
    const clampedPull = Math.min(maxPull, Math.max(24, rawDist));
    const nx = rawDist > 1 ? dx / rawDist : 0;
    let ny = rawDist > 1 ? dy / rawDist : -1;

    // Ensure ball launches upward into the table, never straight into bottom wall
    if (ny > -0.18) {
      ny = -0.18;
      const renorm = Math.hypot(nx, ny);
      dx = nx / renorm;
      dy = ny / renorm;
    } else {
      dx = nx;
      dy = ny;
    }

    const powerRatio = clampedPull / maxPull;
    const speed = 440 + powerRatio * 520;

    aimRef.current = {
      dragging: true,
      dragX: LAUNCHER_X - dx * Math.min(58, clampedPull * 0.55),
      dragY: LAUNCHER_Y - dy * Math.min(58, clampedPull * 0.55),
      vx: dx * speed,
      vy: dy * speed,
      powerRatio,
    };
  };

  const handlePointerUp = () => {
    if (!aimRef.current.dragging) return;
    const aim = aimRef.current;
    aimRef.current = { ...aim, dragging: false };

    const next = queuedHeroes[0];
    if (!next || phase !== 'BOUNCE' || paused) return;

    // If barely dragged (quick tap), shoot slightly randomized upward toward center/targets
    let vx = aim.vx;
    let vy = aim.vy;
    if (Math.hypot(vx, vy) < 120) {
      const spread = (Math.random() - 0.5) * 260;
      vx = spread;
      vy = -740;
    }

    launchHeroOntoTable(
      bounceRef.current,
      next.classId,
      next.level,
      vx,
      vy,
      hacks,
      !hasLaunchedThisWave
    );
    onHeroLaunched(next.id);
    onBounceSync();
  };

  return (
    <div className="canvas-stage-wrap">
      <canvas
        ref={canvasRef}
        width={TABLE_WIDTH}
        height={TABLE_HEIGHT}
        className={`table-canvas ${phase === 'BOUNCE' && queuedHeroes.length > 0 ? 'aim-cursor' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      />
    </div>
  );
};
