import { ALL_SLOT_SYMBOLS, CORE_HERO_CLASSES, HERO_CLASSES } from './classes';
import {
  GridCoord,
  HackId,
  HeroClassId,
  PaylineDef,
  PaylineMatch,
  QueuedHero,
  SlotSpinResult,
  SlotSymbol,
} from '../types/game';

/**
 * 29 Payline Patterns on a 5×3 Slot Grid (rows 0..2, cols 0..4)
 * - 9 five-cell patterns (3 rows, V, Inv-V, 2 waves, Crown, Valley)
 * - 20 three-cell patterns (5 columns, 6 diagonals, 6 mini-Vs, 3 diamond/cross triads)
 */
export const PAYLINES: PaylineDef[] = [
  // 1-3: Horizontal 5-cell rows
  {
    id: 'row_top',
    nameKo: '상단 일직선',
    kind: 'line5',
    color: '#facc15',
    cells: [
      { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 0, col: 3 }, { row: 0, col: 4 },
    ],
  },
  {
    id: 'row_mid',
    nameKo: '중앙 일직선',
    kind: 'line5',
    color: '#fb923c',
    cells: [
      { row: 1, col: 0 }, { row: 1, col: 1 }, { row: 1, col: 2 }, { row: 1, col: 3 }, { row: 1, col: 4 },
    ],
  },
  {
    id: 'row_bot',
    nameKo: '하단 일직선',
    kind: 'line5',
    color: '#f87171',
    cells: [
      { row: 2, col: 0 }, { row: 2, col: 1 }, { row: 2, col: 2 }, { row: 2, col: 3 }, { row: 2, col: 4 },
    ],
  },

  // 4-9: 6 five-cell shape patterns
  {
    id: 'v_shape',
    nameKo: '대형 V 패턴',
    kind: 'line5',
    color: '#38bdf8',
    cells: [
      { row: 0, col: 0 }, { row: 1, col: 1 }, { row: 2, col: 2 }, { row: 1, col: 3 }, { row: 0, col: 4 },
    ],
  },
  {
    id: 'inv_v_shape',
    nameKo: '역 V 산봉우리',
    kind: 'line5',
    color: '#a78bfa',
    cells: [
      { row: 2, col: 0 }, { row: 1, col: 1 }, { row: 0, col: 2 }, { row: 1, col: 3 }, { row: 2, col: 4 },
    ],
  },
  {
    id: 'wave_down',
    nameKo: '하강 계단',
    kind: 'line5',
    color: '#34d399',
    cells: [
      { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 1, col: 2 }, { row: 2, col: 3 }, { row: 2, col: 4 },
    ],
  },
  {
    id: 'wave_up',
    nameKo: '상승 계단',
    kind: 'line5',
    color: '#2dd4bf',
    cells: [
      { row: 2, col: 0 }, { row: 2, col: 1 }, { row: 1, col: 2 }, { row: 0, col: 3 }, { row: 0, col: 4 },
    ],
  },
  {
    id: 'crown_arch',
    nameKo: '왕관 아치',
    kind: 'line5',
    color: '#f472b6',
    cells: [
      { row: 1, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 0, col: 3 }, { row: 1, col: 4 },
    ],
  },
  {
    id: 'valley_bowl',
    nameKo: '협곡 아치',
    kind: 'line5',
    color: '#fb7185',
    cells: [
      { row: 1, col: 0 }, { row: 2, col: 1 }, { row: 2, col: 2 }, { row: 2, col: 3 }, { row: 1, col: 4 },
    ],
  },

  // 10-14: 5 Vertical 3-cell columns
  ...([0, 1, 2, 3, 4] as const).map((col): PaylineDef => ({
    id: `col_${col}`,
    nameKo: `${col + 1}열 세로`,
    kind: 'line3',
    color: '#60a5fa',
    cells: [
      { row: 0, col }, { row: 1, col }, { row: 2, col },
    ],
  })),

  // 15-17: 3 Down-Right diagonals
  ...([0, 1, 2] as const).map((col): PaylineDef => ({
    id: `diag_dr_${col}`,
    nameKo: `우하향 대각선 ${col + 1}`,
    kind: 'line3',
    color: '#c084fc',
    cells: [
      { row: 0, col }, { row: 1, col: col + 1 }, { row: 2, col: col + 2 },
    ],
  })),

  // 18-20: 3 Up-Right diagonals
  ...([0, 1, 2] as const).map((col): PaylineDef => ({
    id: `diag_ur_${col}`,
    nameKo: `우상향 대각선 ${col + 1}`,
    kind: 'line3',
    color: '#f59e0b',
    cells: [
      { row: 2, col }, { row: 1, col: col + 1 }, { row: 0, col: col + 2 },
    ],
  })),

  // 21-23: 3 Mini-V top dips
  ...([0, 1, 2] as const).map((col): PaylineDef => ({
    id: `mini_v_${col}`,
    nameKo: `미니 V ${col + 1}`,
    kind: 'line3',
    color: '#4ade80',
    cells: [
      { row: 0, col }, { row: 1, col: col + 1 }, { row: 0, col: col + 2 },
    ],
  })),

  // 24-26: 3 Mini-Inverted-V bottom peaks
  ...([0, 1, 2] as const).map((col): PaylineDef => ({
    id: `mini_inv_v_${col}`,
    nameKo: `미니 역V ${col + 1}`,
    kind: 'line3',
    color: '#f43f5e',
    cells: [
      { row: 2, col }, { row: 1, col: col + 1 }, { row: 2, col: col + 2 },
    ],
  })),

  // 27-29: 3 Mystic Triad patterns (left/center/right diamond chevrons)
  {
    id: 'triad_left',
    nameKo: '좌측 트라이어드',
    kind: 'line3',
    color: '#22d3ee',
    cells: [
      { row: 0, col: 1 }, { row: 1, col: 0 }, { row: 2, col: 1 },
    ],
  },
  {
    id: 'triad_center',
    nameKo: '중앙 룬 트라이어드',
    kind: 'line3',
    color: '#fde047',
    cells: [
      { row: 0, col: 2 }, { row: 1, col: 1 }, { row: 1, col: 3 },
    ],
  },
  {
    id: 'triad_right',
    nameKo: '우측 트라이어드',
    kind: 'line3',
    color: '#818cf8',
    cells: [
      { row: 0, col: 3 }, { row: 1, col: 4 }, { row: 2, col: 3 },
    ],
  },
];

let uidCounter = 1;
export function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export function getSymbolWeights(hacks: HackId[]): Record<SlotSymbol, number> {
  const weights = {} as Record<SlotSymbol, number>;
  for (const sym of ALL_SLOT_SYMBOLS) {
    weights[sym] = HERO_CLASSES[sym].slotWeight;
  }
  if (hacks.includes('loaded_dice_fighter')) weights.fighter *= 2.1;
  if (hacks.includes('loaded_dice_wizard')) weights.wizard *= 2.1;
  if (hacks.includes('loaded_dice_ranger')) weights.ranger *= 2.1;
  if (hacks.includes('loaded_dice_rogue')) weights.rogue *= 2.1;
  if (hacks.includes('dragon_magnet')) weights.dragon *= 2.6;
  return weights;
}

function pickWeightedSymbol(weights: Record<SlotSymbol, number>, rng: () => number): SlotSymbol {
  let total = 0;
  for (const sym of ALL_SLOT_SYMBOLS) total += weights[sym];
  let r = rng() * total;
  for (const sym of ALL_SLOT_SYMBOLS) {
    r -= weights[sym];
    if (r <= 0) return sym;
  }
  return 'fighter';
}

export function generateSlotGrid(hacks: HackId[], rng: () => number = Math.random): SlotSymbol[][] {
  const weights = getSymbolWeights(hacks);
  const grid: SlotSymbol[][] = [];
  for (let r = 0; r < 3; r++) {
    const row: SlotSymbol[] = [];
    for (let c = 0; c < 5; c++) {
      row.push(pickWeightedSymbol(weights, rng));
    }
    grid.push(row);
  }
  return grid;
}

/**
 * Resolve a contiguous run of symbols along a payline, treating 'dragon' as wildcard.
 */
function findBestRun(
  grid: SlotSymbol[][],
  cells: GridCoord[]
): { symbol: HeroClassId; matchedCells: GridCoord[]; allDragons: boolean } | null {
  let best: { symbol: HeroClassId; matchedCells: GridCoord[]; allDragons: boolean } | null = null;

  for (let start = 0; start < cells.length; start++) {
    let target: HeroClassId | null = null;
    const run: GridCoord[] = [];
    let pureDragon = true;

    for (let i = start; i < cells.length; i++) {
      const sym = grid[cells[i].row][cells[i].col];
      if (sym === 'dragon') {
        run.push(cells[i]);
      } else if (target === null) {
        target = sym;
        pureDragon = false;
        run.push(cells[i]);
      } else if (sym === target) {
        run.push(cells[i]);
      } else {
        break;
      }
    }

    if (run.length >= 3) {
      const resolvedSymbol: HeroClassId = pureDragon ? 'dragon' : target!;
      if (!best || run.length > best.matchedCells.length || (run.length === best.matchedCells.length && pureDragon)) {
        best = {
          symbol: resolvedSymbol,
          matchedCells: run,
          allDragons: pureDragon,
        };
      }
    }
  }

  return best;
}

export function evaluateSlotGrid(grid: SlotSymbol[][]): PaylineMatch[] {
  const matches: PaylineMatch[] = [];
  const seenSignatures = new Set<string>();

  for (const payline of PAYLINES) {
    if (payline.kind === 'line5') {
      const run = findBestRun(grid, payline.cells);
      if (!run) continue;

      const isRow = payline.id.startsWith('row_');
      const isDragonJackpot =
        (isRow && run.matchedCells.length === 5 && run.allDragons) ||
        (run.allDragons && run.matchedCells.length >= 4);

      const sig = `${run.symbol}:${run.matchedCells.map((c) => `${c.row},${c.col}`).sort().join('|')}`;
      if (seenSignatures.has(sig)) continue;
      seenSignatures.add(sig);

      const summonLevel = isDragonJackpot
        ? 2
        : run.matchedCells.length >= 5
          ? 3
          : run.matchedCells.length === 4
            ? 2
            : 1;

      matches.push({
        paylineId: payline.id,
        paylineNameKo: isDragonJackpot ? '🐉 드래곤 레인보우 잭팟!' : `${payline.nameKo} (${run.matchedCells.length}연속)`,
        symbol: isDragonJackpot ? 'dragon' : run.symbol,
        matchedCells: run.matchedCells,
        matchCount: run.matchedCells.length,
        summonLevel,
        isDragonJackpot,
        color: isDragonJackpot ? '#ffd700' : payline.color,
      });
    } else {
      // 3-cell exact match (wild dragon allowed)
      const syms = payline.cells.map((c) => grid[c.row][c.col]);
      const nonDragons = syms.filter((s) => s !== 'dragon');
      const allSame =
        nonDragons.length === 0 || nonDragons.every((s) => s === nonDragons[0]);
      if (!allSame) continue;

      const allDragons = nonDragons.length === 0;
      const resolved: HeroClassId = allDragons ? 'dragon' : nonDragons[0];
      const sig = `${resolved}:${payline.cells.map((c) => `${c.row},${c.col}`).sort().join('|')}`;
      if (seenSignatures.has(sig)) continue;
      seenSignatures.add(sig);

      matches.push({
        paylineId: payline.id,
        paylineNameKo: allDragons ? '🐉 트리플 드래곤!' : payline.nameKo,
        symbol: resolved,
        matchedCells: payline.cells,
        matchCount: 3,
        summonLevel: allDragons ? 1 : 1,
        isDragonJackpot: allDragons,
        color: allDragons ? '#ffd700' : payline.color,
      });
    }
  }

  // Sort best matches first (Dragon jackpot > higher count > 5-lines)
  matches.sort((a, b) => {
    if (a.isDragonJackpot !== b.isDragonJackpot) return a.isDragonJackpot ? -1 : 1;
    if (b.summonLevel !== a.summonLevel) return b.summonLevel - a.summonLevel;
    return b.matchCount - a.matchCount;
  });

  return matches;
}

const MAX_HEROES_PER_SPIN = 5;

export function spinSlotMachine(
  hacks: HackId[],
  rng: () => number = Math.random
): SlotSpinResult {
  const grid = generateSlotGrid(hacks, rng);
  const matches = evaluateSlotGrid(grid);

  const summonedHeroes: QueuedHero[] = [];
  let bonusGold = 0;
  let dragonAwakened = false;

  for (const m of matches) {
    if (m.isDragonJackpot) dragonAwakened = true;
    if (summonedHeroes.length < MAX_HEROES_PER_SPIN) {
      summonedHeroes.push({
        id: nextUid('qhero'),
        classId: m.symbol,
        level: m.summonLevel,
        fromJackpot: m.isDragonJackpot,
      });
    } else {
      // Overflow matches convert cleanly into extra tavern gold!
      bonusGold += 10 * m.summonLevel;
    }
  }

  let pityD20Roll: number | undefined;
  // Minimum guarantee: if fewer than 2 heroes matched, roll a d20 DM pity save!
  if (summonedHeroes.length < 2) {
    pityD20Roll = Math.floor(rng() * 20) + 1;
    const nat20Threshold = hacks.includes('expanded_crit_18') ? 18 : 20;
    const needed = 2 - summonedHeroes.length;
    const weights = getSymbolWeights(hacks);
    // Use only core classes unless nat 20!
    for (let i = 0; i < needed; i++) {
      let chosen: HeroClassId = CORE_HERO_CLASSES[Math.floor(rng() * CORE_HERO_CLASSES.length)];
      if (pityD20Roll >= nat20Threshold && i === 0) {
        chosen = 'dragon';
        dragonAwakened = true;
      } else {
        // pick weighted core class
        let sum = 0;
        for (const c of CORE_HERO_CLASSES) sum += weights[c];
        let r = rng() * sum;
        for (const c of CORE_HERO_CLASSES) {
          r -= weights[c];
          if (r <= 0) {
            chosen = c;
            break;
          }
        }
      }
      summonedHeroes.push({
        id: nextUid('qhero'),
        classId: chosen,
        level: pityD20Roll >= 15 ? 2 : 1,
        fromJackpot: pityD20Roll >= nat20Threshold && i === 0,
      });
    }
    bonusGold += pityD20Roll >= 12 ? 12 : 6;
  }

  return {
    grid,
    matches,
    summonedHeroes,
    bonusGold,
    pityD20Roll,
    dragonAwakened,
  };
}
