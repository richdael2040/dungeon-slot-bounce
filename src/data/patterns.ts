import { ALL_SYMBOLS, CORE_CLASSES, HERO_CLASSES, heroName, rollHeroGrade } from './classes';
import {
  GridCoord,
  HackId,
  HeroClassId,
  PatternDef,
  PatternMatch,
  QueuedOrb,
  Rng,
  SlotSymbol,
  SpinResult,
  StarId,
} from '../types/game';

export const ROWS = 3;
export const COLS = 5;

let uid = 0;
export function nextUid(prefix: string): string {
  uid += 1;
  return `${prefix}_${Date.now().toString(36)}_${uid}`;
}

/** The 29 patterns: every horizontal run of 3-5 (18), every column (5), every 3-cell diagonal (6). */
export const PATTERNS: PatternDef[] = (() => {
  const list: PatternDef[] = [];
  const rowName = ['윗줄', '가운뎃줄', '아랫줄'];
  for (let len = 5; len >= 3; len--) {
    for (let row = 0; row < ROWS; row++) {
      for (let start = 0; start + len <= COLS; start++) {
        const cells: GridCoord[] = Array.from({ length: len }, (_, i) => ({ row, col: start + i }));
        list.push({ id: `row${row}_${start}_${len}`, nameKo: `${rowName[row]} ${len}칸`, kind: 'row', cells });
      }
    }
  }
  for (let col = 0; col < COLS; col++) {
    const cells = [0, 1, 2].map((row) => ({ row, col }));
    list.push({ id: `col${col}`, nameKo: '세로 3칸', kind: 'col', cells });
  }
  for (let col = 0; col + 2 < COLS; col++) {
    list.push({
      id: `diagD${col}`,
      nameKo: '대각선 3칸',
      kind: 'diag',
      cells: [0, 1, 2].map((i) => ({ row: i, col: col + i })),
    });
    list.push({
      id: `diagU${col}`,
      nameKo: '대각선 3칸',
      kind: 'diag',
      cells: [0, 1, 2].map((i) => ({ row: 2 - i, col: col + i })),
    });
  }
  return list;
})();

/** Orbs a finished pattern pays out: 3칸 = Lv.1, 4칸 = Lv.1 + Lv.2, 5칸 = Lv.3. */
export function patternLevels(len: number): number[] {
  return len >= 5 ? [3] : len === 4 ? [1, 2] : [1];
}

export function symbolWeights(hacks: HackId[], stars: StarId[] = []): Record<SlotSymbol, number> {
  const w = Object.fromEntries(ALL_SYMBOLS.map((s) => [s, HERO_CLASSES[s].slotWeight])) as Record<SlotSymbol, number>;
  if (hacks.includes('loaded_dice_fighter')) w.fighter *= 2;
  if (hacks.includes('loaded_dice_wizard')) w.wizard *= 2;
  if (hacks.includes('loaded_dice_ranger')) w.ranger *= 2;
  if (hacks.includes('loaded_dice_rogue')) w.rogue *= 2;
  if (hacks.includes('dragon_magnet')) w.dragon *= 2;
  if (stars.includes('rainbow')) w.dragon *= 1.5;
  return w;
}

function pick(weights: Record<SlotSymbol, number>, pool: HeroClassId[], rng: Rng): HeroClassId {
  let r = rng() * pool.reduce((sum, s) => sum + weights[s], 0);
  for (const s of pool) {
    r -= weights[s];
    if (r <= 0) return s;
  }
  return pool[pool.length - 1];
}

export function rollGrid(hacks: HackId[], rng: Rng = Math.random, stars: StarId[] = []): SlotSymbol[][] {
  const w = symbolWeights(hacks, stars);
  return Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => pick(w, ALL_SYMBOLS, rng)));
}

export function evaluateGrid(grid: SlotSymbol[][]): PatternMatch[] {
  const matches: PatternMatch[] = [];
  const rowClaims: PatternMatch[] = [];
  for (const pattern of PATTERNS) {
    const syms = pattern.cells.map((c) => grid[c.row][c.col]);
    const solid: SlotSymbol[] = syms.filter((s) => s !== 'dragon');
    if (solid.some((s) => s !== solid[0])) continue;
    const symbol: SlotSymbol = solid.length ? solid[0] : 'dragon';
    // A shorter run inside a longer one on the same row is not a separate win.
    if (
      pattern.kind === 'row' &&
      rowClaims.some((m) => m.symbol === symbol && pattern.cells.every((c) => m.pattern.cells.some((d) => d.row === c.row && d.col === c.col)))
    )
      continue;
    const match: PatternMatch = {
      pattern,
      symbol,
      levels: symbol === 'dragon' ? [Math.max(1, pattern.cells.length - 2)] : patternLevels(pattern.cells.length),
    };
    if (pattern.kind === 'row') rowClaims.push(match);
    matches.push(match);
  }
  return matches;
}

export const MAX_ORBS_PER_SPIN = 5;

export function spinSlot(hacks: HackId[], rng: Rng = Math.random, stars: StarId[] = []): SpinResult {
  const grid = rollGrid(hacks, rng, stars);
  const floor = stars.includes('noble') ? 'regular' : 'apprentice';
  const matches = evaluateGrid(grid);
  const orbs: QueuedOrb[] = [];
  const add = (classId: HeroClassId, level: number, grade = rollHeroGrade(rng, floor)) =>
    orbs.push({ id: nextUid('orb'), classId, level, grade });

  for (const m of matches) {
    for (const lv of m.levels) {
      if (orbs.length >= MAX_ORBS_PER_SPIN) break;
      add(m.symbol, lv, m.symbol === 'dragon' ? 'legendary' : rollHeroGrade(rng, floor));
    }
  }

  let pityRoll: number | undefined;
  let captionKo: string;
  if (matches.length === 0) {
    // No pattern: the DM rolls a d20 and sends one reinforcement.
    pityRoll = Math.min(20, 1 + Math.floor(rng() * 20) + (stars.includes('luck') ? 3 : 0));
    const crit = pityRoll >= (hacks.includes('expanded_crit_18') ? 18 : 20);
    if (crit) {
      add('dragon', 1, 'legendary');
      captionKo = `d20 ${pityRoll}! 홍룡이 응답했다!`;
    } else {
      const c = pick(symbolWeights(hacks), CORE_CLASSES, rng);
      if (pityRoll >= 15) add(c, 2);
      else add(c, 1, pityRoll >= 10 ? rollHeroGrade(rng, 'regular') : floor);
      captionKo = `패턴 없음 · d20 ${pityRoll} → ${heroName(c, 1)} Lv.${orbs[0].level}`;
    }
  } else {
    const best = matches[0];
    const label = best.symbol === 'dragon' ? '무지개! 홍룡' : heroName(best.symbol, 1);
    captionKo =
      `${best.pattern.nameKo} ${label} ${best.levels.map((l) => `Lv.${l}`).join(' + ')}` +
      (matches.length > 1 ? ` 외 ${matches.length - 1}패턴` : '');
  }
  return { grid, matches, orbs, pityRoll, captionKo };
}
