import { starsForWave, STARS } from '../data/stars';
import { StarId } from '../types/game';

/** What survives a lost run: unspent stars and the lit nodes of the star tree. */
export interface Meta {
  stars: number;
  nodes: StarId[];
}

const KEY = 'dungeon-slot-bounce/stars';
const BEST_KEY = 'dungeon-slot-bounce/best';

export function bestWave(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function recordWave(wave: number) {
  if (wave > bestWave()) localStorage.setItem(BEST_KEY, String(wave));
}

export function loadMeta(): Meta {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const { stars, nodes } = JSON.parse(raw);
      return { stars: Number(stars) || 0, nodes: (nodes as StarId[]).filter((n) => n in STARS) };
    }
    // Players from before the star tree get the stars their best run would have earned.
    let stars = 0;
    for (let w = 1; w < bestWave(); w++) stars += starsForWave(w);
    const meta: Meta = { stars, nodes: [] };
    saveMeta(meta); // settle the refund now, so later progress isn't counted twice
    return meta;
  } catch {
    return { stars: 0, nodes: [] };
  }
}

export function saveMeta(m: Meta) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* storage unavailable: stars last until the tab closes */
  }
}

export const canUnlock = (m: Meta, id: StarId) => {
  const s = STARS[id];
  return !m.nodes.includes(id) && m.stars >= s.cost && (!s.req || m.nodes.includes(s.req));
};

export function unlock(m: Meta, id: StarId): Meta {
  return canUnlock(m, id) ? { stars: m.stars - STARS[id].cost, nodes: [...m.nodes, id] } : m;
}
