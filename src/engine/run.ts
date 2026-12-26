import { nextUid, rollGrid, spinSlot } from '../data/patterns';
import { CHARMS, HACKS, MAX_CHARMS, MAX_HACKS, sellPrice, weightedSample } from '../data/upgrades';
import { CAMPAIGN_WAVES, getWaveDef } from '../data/waves';
import {
  CharmId,
  FightReport,
  HackId,
  PendingMerge,
  QueuedOrb,
  Rng,
  SlotSymbol,
  SpinResult,
  TraitId,
} from '../types/game';
import { sound } from './audio';
import { Battle, battleEntries, createBattle, stepBattle } from './battle';
import { autoAim, createTable, launchOrb, sacrifice, setupTableForWave, stepTable, TableState } from './table';

export type RunMode = 'prep' | 'battle' | 'gameover' | 'victory';

export interface Run {
  mode: RunMode;
  wave: number;
  hearts: number;
  gold: number;
  summons: number; // paid + free summons this wave
  launches: number; // launches this wave
  refunded: boolean; // soul refund already used this wave
  endless: boolean;
  grid: SlotSymbol[][];
  spin: { result: SpinResult; t: number } | null;
  lastSpin: SpinResult | null;
  caption: { text: string; t: number } | null;
  queue: QueuedOrb[];
  table: TableState;
  battle: Battle | null;
  speed: 1 | 2 | 3;
  hacks: HackId[];
  charms: CharmId[];
  stock: { id: CharmId; sold: boolean }[];
  rerolls: number;
  merges: PendingMerge[];
  hackOffer: HackId[] | null;
  report: FightReport | null;
  /** Bumped whenever something the panels show has changed. */
  version: number;
}

export const START_GOLD = 100;
export const MAX_HEARTS = 3;
export const SPIN_TIME = 1.25;
export const BASE_SPACE = 12;

export const space = (r: Run) => BASE_SPACE + (r.charms.includes('bag_of_holding') ? 2 : 0);
export const usedSpace = (r: Run) => r.table.heroes.length + r.queue.length;
export const rerollCost = (r: Run) => 15 + r.rerolls * 10;
export const bossCut = (r: Run) => Math.min(0.3, (r.table.statue?.hits ?? 0) * 0.02);

export function summonCost(r: Run): number {
  const paid = r.hacks.includes('free_first_reroll') ? r.summons - 1 : r.summons;
  return paid < 0 ? 0 : 30 + paid * 30;
}

export function newRun(rng: Rng = Math.random): Run {
  const r: Run = {
    mode: 'prep',
    wave: 1,
    hearts: MAX_HEARTS,
    gold: START_GOLD,
    summons: 0,
    launches: 0,
    refunded: false,
    endless: false,
    grid: rollGrid([], rng),
    spin: null,
    lastSpin: null,
    caption: null,
    queue: [],
    table: createTable(),
    battle: null,
    speed: 1,
    hacks: [],
    charms: [],
    stock: [],
    rerolls: 0,
    merges: [],
    hackOffer: null,
    report: null,
    version: 0,
  };
  enterWave(r, rng);
  return r;
}

function enterWave(r: Run, rng: Rng) {
  r.mode = 'prep';
  r.summons = 0;
  r.launches = 0;
  r.refunded = false;
  r.rerolls = 0;
  r.battle = null;
  setupTableForWave(r.table, r.wave, r.charms, rng);
  restock(r, rng);
  r.version++;
}

function restock(r: Run, rng: Rng) {
  const pool = Object.values(CHARMS).filter((c) => !r.charms.includes(c.id));
  r.stock = weightedSample(pool, 3, rng).map((c) => ({ id: c.id, sold: false }));
}

export function say(r: Run, text: string, t = 3) {
  r.caption = { text, t };
  r.version++;
}

export const busy = (r: Run) => !!r.spin || r.table.moving || r.merges.length > 0 || !!r.hackOffer;

export function canSummon(r: Run): boolean {
  return r.mode === 'prep' && !r.spin && !r.merges.length && !r.hackOffer && r.gold >= summonCost(r) && usedSpace(r) < space(r);
}

export function summon(r: Run, rng: Rng = Math.random): boolean {
  if (!canSummon(r)) {
    if (r.mode === 'prep' && !r.spin && usedSpace(r) >= space(r)) say(r, '자리가 꽉 찼어요. 합체하거나 한 명을 희생하세요.');
    else if (r.mode === 'prep' && !r.spin && r.gold < summonCost(r)) say(r, '골드가 모자라요.');
    return false;
  }
  r.gold -= summonCost(r);
  r.summons++;
  r.spin = { result: spinSlot(r.hacks, rng), t: 0 };
  r.lastSpin = null;
  r.version++;
  return true;
}

function commitSpin(r: Run) {
  const res = r.spin!.result;
  r.spin = null;
  r.grid = res.grid;
  r.lastSpin = res;
  let refund = 0;
  for (const orb of res.orbs) {
    if (usedSpace(r) < space(r)) r.queue.push(orb);
    else refund += 12 * orb.level;
  }
  r.gold += refund;
  if (res.orbs.some((o) => o.classId === 'dragon')) sound.dragonJackpot();
  else if (res.matches.length) sound.slotWin(res.matches.length + 1);
  else sound.d20Roll(false);
  say(r, res.captionKo + (refund ? ` (자리 부족 +${refund}골드)` : ''), 4);
}

export const canLaunch = (r: Run) =>
  r.mode === 'prep' && r.queue.length > 0 && !r.table.moving && !r.merges.length && !r.hackOffer && r.table.hitstop <= 0;

export function launch(r: Run, angle: number, power: number, rng: Rng = Math.random): boolean {
  if (!canLaunch(r)) return false;
  const orb = r.queue.shift()!;
  const twin = r.launches === 0 && r.hacks.includes('twin_launch') && r.table.heroes.length + 2 <= space(r);
  launchOrb(r.table, orb, angle, power, { twin, rng });
  r.launches++;
  r.version++;
  return true;
}

export function autoLaunch(r: Run, samples = 12, rng: Rng = Math.random): boolean {
  if (!canLaunch(r)) return false;
  const shot = autoAim(r.table, r.queue[0], r.hacks, r.charms, samples, rng);
  return launch(r, shot.angle, shot.power, rng);
}

export const canSacrifice = (r: Run) =>
  r.mode === 'prep' && !r.table.moving && !r.merges.length && !r.hackOffer && r.table.heroes.length >= 2;

export function doSacrifice(r: Run, heroId: string): boolean {
  if (!canSacrifice(r)) return false;
  const gone = sacrifice(r.table, heroId);
  if (!gone) return false;
  r.caption = null;
  // Once per wave: an endless sacrifice/refund loop would print gold and stats.
  if (r.hacks.includes('sacrifice_refund') && !r.refunded) {
    r.refunded = true;
    r.gold += 15;
    r.queue.push({ id: nextUid('orb'), classId: gone.classId, level: 1, grade: gone.grade });
  }
  r.version++;
  return true;
}

export function pickTrait(r: Run, id: TraitId) {
  const m = r.merges.shift();
  if (!m) return;
  r.table.heroes.find((h) => h.id === m.heroId)?.traits.push(id);
  sound.buyItem();
  r.version++;
}

export function pickHack(r: Run, id: HackId | null) {
  if (id && r.hacks.length < MAX_HACKS) r.hacks.push(id);
  r.hackOffer = null;
  sound.buyItem();
  r.version++;
}

export function buyCharm(r: Run, id: CharmId): boolean {
  const item = r.stock.find((s) => s.id === id && !s.sold);
  if (!item || r.gold < CHARMS[id].cost || r.charms.length >= MAX_CHARMS) return false;
  r.gold -= CHARMS[id].cost;
  item.sold = true;
  r.charms.push(id);
  sound.buyItem();
  r.version++;
  return true;
}

export function sellCharm(r: Run, id: CharmId): boolean {
  if (!r.charms.includes(id)) return false;
  // Selling the bag is only allowed while everyone still fits without it.
  if (id === 'bag_of_holding' && usedSpace(r) > BASE_SPACE) return false;
  r.charms = r.charms.filter((c) => c !== id);
  r.gold += sellPrice(id);
  sound.buyItem();
  r.version++;
  return true;
}

export function rerollShop(r: Run, rng: Rng = Math.random): boolean {
  if (r.gold < rerollCost(r)) return false;
  r.gold -= rerollCost(r);
  r.rerolls++;
  restock(r, rng);
  sound.slotTick();
  r.version++;
  return true;
}

export const canFight = (r: Run) => r.mode === 'prep' && !busy(r) && r.queue.length === 0 && r.table.heroes.length > 0;

export function startFight(r: Run): boolean {
  if (!canFight(r)) return false;
  r.battle = createBattle(r.table.heroes, r.wave, r.charms, r.hacks, bossCut(r));
  r.mode = 'battle';
  r.caption = null;
  r.table.particles = [];
  r.table.texts = [];
  r.version++;
  return true;
}

function endFight(r: Run, rng: Rng) {
  const b = r.battle!;
  const won = b.result === 'won';
  for (const u of b.units) {
    const h = u.bloodlust && r.table.heroes.find((x) => x.id === u.heroId);
    if (h) h.atk += u.bloodlust;
  }
  const def = getWaveDef(r.wave);
  const gold = b.gold + (won ? def.clearGold + (r.charms.includes('bag_of_holding') ? 20 : 0) : 45);
  const entries = battleEntries(b).sort((x, y) => y.damage - x.damage);
  r.report = {
    wave: r.wave,
    won,
    gold,
    damage: entries.reduce((s, e) => s + e.damage, 0),
    healing: entries.reduce((s, e) => s + e.healing, 0),
    entries,
  };
  r.gold += gold;
  if (!won) {
    r.hearts--;
    if (r.hearts <= 0) {
      r.mode = 'gameover';
      r.version++;
      return;
    }
    enterWave(r, rng);
    say(r, `패배… 하트 -1. 위로금 ${gold}골드로 다시 준비하세요.`, 5);
    return;
  }
  if (def.boss && r.hacks.length < MAX_HACKS) {
    const pool = Object.values(HACKS).filter((h) => !r.hacks.includes(h.id));
    r.hackOffer = weightedSample(pool, 3, rng).map((h) => h.id);
  }
  if (r.wave % 10 === 0) r.hearts = Math.min(MAX_HEARTS, r.hearts + 1);
  if (r.wave === CAMPAIGN_WAVES && !r.endless) {
    r.mode = 'victory';
    r.version++;
    return;
  }
  r.wave++;
  enterWave(r, rng);
  say(r, `승리! +${gold}골드`, 3);
}

export function continueEndless(r: Run, rng: Rng = Math.random) {
  r.endless = true;
  r.wave++;
  enterWave(r, rng);
}

/** Advances whatever is currently animating: reels, orbs or the fight. */
export function stepRun(r: Run, dt: number, rng: Rng = Math.random) {
  if (r.caption && (r.caption.t -= dt) <= 0) {
    r.caption = null;
    r.version++;
  }
  if (r.spin) {
    r.spin.t += dt;
    if (r.spin.t >= SPIN_TIME) commitSpin(r);
  }
  if (r.mode === 'battle' && r.battle) {
    // Sub-step so 3x speed stays as accurate as 1x.
    for (let i = 0; i < r.speed && !r.battle.done; i++) stepBattle(r.battle, dt, r.charms, rng);
    if (r.battle.done) endFight(r, rng);
    return;
  }
  if (r.mode !== 'prep' || r.merges.length) return;
  const wasMoving = r.table.moving;
  stepTable(r.table, dt, r.hacks, r.charms, rng);
  if (r.table.gold) {
    r.gold += r.table.gold;
    r.table.gold = 0;
    r.version++;
  }
  if (r.table.merges.length && r.table.hitstop <= 0) {
    r.merges.push(...r.table.merges);
    r.table.merges = [];
    r.version++;
  }
  if (wasMoving !== r.table.moving) r.version++;
}

// ------------------------------------------------------------------ autosave

const SAVE_KEY = 'dungeon-slot-bounce/run-v2';
const BEST_KEY = 'dungeon-slot-bounce/best';

export function saveRun(r: Run) {
  try {
    if (r.mode === 'gameover') return localStorage.removeItem(SAVE_KEY);
    if (r.mode !== 'prep' || busy(r)) return;
    const { wave, hearts, gold, summons, launches, refunded, endless, grid, queue, hacks, charms, stock, rerolls, report } = r;
    const { heroes, pads, coins, statue } = r.table;
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ wave, hearts, gold, summons, launches, refunded, endless, grid, queue, hacks, charms, stock, rerolls, report, table: { heroes, pads, coins, statue } })
    );
    if (wave > bestWave()) localStorage.setItem(BEST_KEY, String(wave));
  } catch {
    /* storage unavailable: the run simply isn't saved */
  }
}

export function loadRun(): Run | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const { table, ...rest } = JSON.parse(raw);
    const base = newRun();
    return { ...base, ...rest, table: { ...base.table, ...table }, version: 1 };
  } catch {
    return null;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}

export function bestWave(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}
