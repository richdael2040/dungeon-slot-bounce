import { ADVANCED, PROMOTE_LEVEL, RECIPES } from '../data/advanced';
import { CORE_CLASSES, HERO_CLASSES, higherGrade, rollHeroGrade } from '../data/classes';
import { nextUid, rollGrid, spinSlot } from '../data/patterns';
import { starsForWave } from '../data/stars';
import { CHARMS, HACKS, MAX_CHARM_LV, MAX_CHARMS, MAX_HACKS, RARITY, rollTraits, sellPrice, weightedSample } from '../data/upgrades';
import { CAMPAIGN_WAVES, getWaveDef } from '../data/waves';
import {
  AdvancedDef,
  AdvancedId,
  CharmId,
  FightReport,
  HackId,
  Hero,
  PendingMerge,
  QueuedOrb,
  Rng,
  SlotSymbol,
  SpinResult,
  StarId,
  TraitId,
} from '../types/game';
import { sound } from './audio';
import { Battle, battleEntries, createBattle, stepBattle } from './battle';
import { floatText, ring } from './fx';
import { loadMeta, recordWave, saveMeta } from './meta';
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
  charmLv: Partial<Record<CharmId, number>>; // missing = Lv.1
  promotions: number;
  /** Lit star-tree nodes. */
  stars: StarId[];
  starsEarned: number;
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
/** HP and ATK bonus on top of the summed stats when a hero is promoted. */
export const PROMOTE_BOOST = 1.15;

const starred = (r: Run, id: StarId) => r.stars.includes(id);
export const maxHearts = (r: Run) => MAX_HEARTS + (starred(r, 'heart') ? 1 : 0);
export const charmLevel = (r: Run, id: CharmId) => (r.charms.includes(id) ? (r.charmLv[id] ?? 1) : 0);
/** Owned charms with each id repeated once per level, the form the engines count effects in. */
export const activeCharms = (r: Run): CharmId[] => r.charms.flatMap((id) => Array<CharmId>(charmLevel(r, id)).fill(id));
const bagSpace = (lv: number) => (lv ? lv + 1 : 0);
export const space = (r: Run) =>
  BASE_SPACE + bagSpace(charmLevel(r, 'bag_of_holding')) + (starred(r, 'room1') ? 1 : 0) + (starred(r, 'room2') ? 1 : 0);
export const usedSpace = (r: Run) => r.table.heroes.length + r.queue.length;
export const rerollCost = (r: Run) => 15 + r.rerolls * 10;
export const bossCut = (r: Run) => Math.min(0.3, (r.table.statue?.hits ?? 0) * 0.02);

export function summonCost(r: Run): number {
  const paid = r.hacks.includes('free_first_reroll') ? r.summons - 1 : r.summons;
  return paid < 0 ? 0 : 30 + paid * (starred(r, 'cheap') ? 25 : 30);
}

export function newRun(rng: Rng = Math.random, stars: StarId[] = []): Run {
  const r: Run = {
    mode: 'prep',
    wave: 1,
    hearts: MAX_HEARTS + (stars.includes('heart') ? 1 : 0),
    gold: START_GOLD + (stars.includes('purse') ? 60 : 0),
    summons: 0,
    launches: 0,
    refunded: false,
    endless: false,
    grid: rollGrid([], rng, stars),
    spin: null,
    lastSpin: null,
    caption: null,
    queue: [],
    table: createTable(),
    battle: null,
    speed: 1,
    hacks: [],
    charms: [],
    charmLv: {},
    promotions: 0,
    stars,
    starsEarned: 0,
    stock: [],
    rerolls: 0,
    merges: [],
    hackOffer: null,
    report: null,
    version: 0,
  };
  if (stars.includes('gift')) {
    const common = Object.values(CHARMS).filter((c) => c.rarity === 'common');
    r.charms.push(common[Math.floor(rng() * common.length)].id);
  }
  if (stars.includes('recruit')) {
    const classId = CORE_CLASSES[Math.floor(rng() * CORE_CLASSES.length)];
    r.queue.push({ id: nextUid('orb'), classId, level: 2, grade: rollHeroGrade(rng, 'regular') });
  }
  if (stars.includes('hack0')) r.hackOffer = rollHacks(r, rng);
  enterWave(r, rng);
  return r;
}

const rollHacks = (r: Run, rng: Rng) =>
  weightedSample(
    Object.values(HACKS).filter((h) => !r.hacks.includes(h.id)),
    starred(r, 'hack4') ? 4 : 3,
    rng
  ).map((h) => h.id);

function enterWave(r: Run, rng: Rng) {
  r.mode = 'prep';
  r.summons = 0;
  r.launches = 0;
  r.refunded = false;
  r.rerolls = 0;
  r.battle = null;
  setupTableForWave(r.table, r.wave, activeCharms(r), rng, r.stars);
  restock(r, rng);
  r.version++;
}

function restock(r: Run, rng: Rng) {
  const pool = Object.values(CHARMS).filter((c) => !r.charms.includes(c.id));
  r.stock = weightedSample(pool, starred(r, 'stock4') ? 4 : 3, rng).map((c) => ({ id: c.id, sold: false }));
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
    if (r.mode === 'prep' && !r.spin && usedSpace(r) >= space(r)) say(r, '자리가 꽉 찼어요. 합체나 전직을 하거나 한 명을 희생하세요.');
    else if (r.mode === 'prep' && !r.spin && r.gold < summonCost(r)) say(r, '골드가 모자라요.');
    return false;
  }
  r.gold -= summonCost(r);
  r.summons++;
  r.spin = { result: spinSlot(r.hacks, rng, r.stars), t: 0 };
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
  const shot = autoAim(r.table, r.queue[0], r.hacks, activeCharms(r), samples, rng);
  return launch(r, shot.angle, shot.power, rng);
}

export const canSacrifice = (r: Run) =>
  r.mode === 'prep' && !r.table.moving && !r.merges.length && !r.hackOffer && r.table.heroes.length >= 2;

export function doSacrifice(r: Run, heroId: string): boolean {
  if (!canSacrifice(r)) return false;
  const gone = sacrifice(r.table, heroId);
  if (!gone) return false;
  r.caption = null;
  if (starred(r, 'legacy')) {
    const n = r.table.heroes.length;
    for (const h of r.table.heroes) {
      h.atk += Math.max(1, Math.round((gone.atk * 0.5) / n));
      h.hp += Math.max(1, Math.round((gone.hp * 0.5) / n));
    }
  }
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

const discount = (r: Run) => (starred(r, 'sale') ? 0.85 : 1);
export const charmPrice = (r: Run, id: CharmId) => Math.round(CHARMS[id].cost * discount(r));
export const maxCharmLevel = (r: Run) => MAX_CHARM_LV + (starred(r, 'smith') ? 1 : 0);
/** Cost of the next charm level: x1.2, then x2, then x3 the shelf price. */
export const upgradePrice = (r: Run, id: CharmId) =>
  Math.round(CHARMS[id].cost * ([1.2, 2, 3][charmLevel(r, id) - 1] ?? 3) * discount(r));

export function upgradeCharm(r: Run, id: CharmId): boolean {
  const lv = charmLevel(r, id);
  if (!lv || lv >= maxCharmLevel(r) || r.gold < upgradePrice(r, id)) return false;
  r.gold -= upgradePrice(r, id);
  r.charmLv[id] = lv + 1;
  sound.merge(lv + 1);
  r.version++;
  return true;
}

export const promoteCost = (r: Run) => Math.round((80 + 40 * r.promotions) * (starred(r, 'mentor') ? 0.5 : 1));

/** Who would take part in a recipe: the strongest main, and the weakest partner so the best ones are kept. */
export function promotePair(r: Run, def: AdvancedDef): { main?: Hero; partner?: Hero } {
  const fit = (classId: string) =>
    r.table.heroes.filter((h) => h.classId === classId && h.level >= PROMOTE_LEVEL && !h.adv).sort((a, b) => b.level - a.level || b.atk - a.atk);
  return { main: fit(def.main)[0], partner: fit(def.partner).at(-1) };
}

export const canPromote = (r: Run, def: AdvancedDef) => {
  const { main, partner } = promotePair(r, def);
  return r.mode === 'prep' && !busy(r) && !!main && !!partner && r.gold >= promoteCost(r);
};

export const anyPromotion = (r: Run) => RECIPES.some((d) => canPromote(r, d));

/** Promotion: the partner's stats and traits join the main hero, who takes the advanced job. */
export function promote(r: Run, id: AdvancedId): boolean {
  const def = ADVANCED[id];
  if (!canPromote(r, def)) return false;
  const { main, partner } = promotePair(r, def) as { main: Hero; partner: Hero };
  r.gold -= promoteCost(r);
  r.promotions++;
  r.table.heroes = r.table.heroes.filter((h) => h !== partner);
  main.hp = Math.round((main.hp + partner.hp) * PROMOTE_BOOST);
  main.atk = Math.round((main.atk + partner.atk) * PROMOTE_BOOST);
  main.birthAtk += partner.birthAtk;
  for (const k of ['spd', 'crit', 'regen', 'mana', 'blessings'] as const) main[k] += partner[k];
  main.traits = [...main.traits, ...partner.traits, ...def.traits];
  main.grade = higherGrade(main.grade, partner.grade);
  main.adv = id;
  main.glow = 1;
  ring(r.table, main.x, main.y, def.color, 120, 0.7);
  floatText(r.table, main.x, main.y - main.r - 8, `${def.nameKo}!`, def.color, 1.8, 1.8);
  sound.dragonJackpot();
  say(r, `${HERO_CLASSES[def.main].nameKo} + ${HERO_CLASSES[def.partner].nameKo} → ${def.nameKo}!`, 4);
  return true;
}

export function buyCharm(r: Run, id: CharmId): boolean {
  const item = r.stock.find((s) => s.id === id && !s.sold);
  if (!item || r.gold < charmPrice(r, id) || r.charms.length >= MAX_CHARMS) return false;
  r.gold -= charmPrice(r, id);
  item.sold = true;
  r.charms.push(id);
  sound.buyItem();
  r.version++;
  return true;
}

export function sellCharm(r: Run, id: CharmId): boolean {
  if (!r.charms.includes(id)) return false;
  // Selling the bag is only allowed while everyone still fits without it.
  if (id === 'bag_of_holding' && usedSpace(r) > space(r) - bagSpace(charmLevel(r, id))) return false;
  r.gold += sellPrice(id, charmLevel(r, id));
  r.charms = r.charms.filter((c) => c !== id);
  delete r.charmLv[id];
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
  r.battle = createBattle(r.table.heroes, r.wave, activeCharms(r), r.hacks, bossCut(r), r.stars);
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
  const gold = b.gold + (won ? def.clearGold + 20 * charmLevel(r, 'bag_of_holding') : starred(r, 'comfort') ? 90 : 45);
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
    r.hackOffer = rollHacks(r, rng);
  }
  const heal = (r.wave % 10 === 0 ? 1 : 0) + (def.boss && starred(r, 'mend') ? 1 : 0);
  r.hearts = Math.min(maxHearts(r), r.hearts + heal);
  const stars = starsForWave(r.wave);
  r.starsEarned += stars;
  const meta = loadMeta();
  saveMeta({ ...meta, stars: meta.stars + stars });
  if (r.wave === CAMPAIGN_WAVES && !r.endless) {
    r.mode = 'victory';
    r.version++;
    return;
  }
  r.wave++;
  enterWave(r, rng);
  say(r, `승리! +${gold}골드 · 별 +${stars}`, 3);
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
    const charms = activeCharms(r);
    // Sub-step so 3x speed stays as accurate as 1x.
    for (let i = 0; i < r.speed && !r.battle.done; i++) stepBattle(r.battle, dt, charms, rng);
    if (r.battle.done) endFight(r, rng);
    return;
  }
  if (r.mode !== 'prep' || r.merges.length) return;
  const wasMoving = r.table.moving;
  stepTable(r.table, dt, r.hacks, activeCharms(r), rng, r.stars);
  if (r.table.gold) {
    r.gold += r.table.gold;
    r.table.gold = 0;
    r.version++;
  }
  if (r.table.merges.length && r.table.hitstop <= 0) {
    if (starred(r, 'card4') || starred(r, 'cardrare')) {
      const common = RARITY.common.weight * (starred(r, 'cardrare') ? 0.5 : 1);
      for (const m of r.table.merges) {
        const owned = r.table.heroes.find((h) => h.id === m.heroId)?.traits ?? [];
        m.options = rollTraits(owned, starred(r, 'card4') ? 4 : 3, rng, common);
      }
    }
    r.merges.push(...r.table.merges);
    r.table.merges = [];
    r.version++;
  }
  if (wasMoving !== r.table.moving) r.version++;
}

// ------------------------------------------------------------------ autosave

const SAVE_KEY = 'dungeon-slot-bounce/run-v2';

export function saveRun(r: Run) {
  try {
    if (r.mode === 'gameover') return localStorage.removeItem(SAVE_KEY);
    if ((r.mode !== 'prep' && r.mode !== 'victory') || r.spin || r.table.moving || r.merges.length) return;
    const { spin: _s, caption: _c, battle: _b, merges: _m, table, version: _v, speed: _x, lastSpin: _l, stars: _t, ...keep } = r;
    const { heroes, pads, coins, statue } = table;
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ ...keep, table: { heroes, pads, coins, statue } })
    );
    recordWave(r.wave);
  } catch {
    /* storage unavailable: the run simply isn't saved */
  }
}

export function loadRun(): Run | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const { table, ...rest } = JSON.parse(raw);
    const base = newRun(Math.random, loadMeta().nodes);
    base.queue = [];
    base.hackOffer = null;
    base.charms = [];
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
