import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bumpGift, combatStats } from '../src/data/classes';
import { evaluateGrid, PATTERNS, spinSlot } from '../src/data/patterns';
import { CHARMS, HACKS, MAX_CHARMS, TRAITS } from '../src/data/upgrades';
import { CAMPAIGN_WAVES, ENEMIES, enemyFormation, enemyScale, getRegion, getWaveDef } from '../src/data/waves';
import { ADVANCED, RECIPES } from '../src/data/advanced';
import { STAR_LIST, STARS, starsForWave } from '../src/data/stars';
import { battleShare, createBattle, stepBattle } from '../src/engine/battle';
import { bestWave, canUnlock, loadMeta, saveMeta, unlock } from '../src/engine/meta';
import * as R from '../src/engine/run';
import { BULLSEYE, createTable, launchOrb, makeHero, previewAim, ringMultAt, sacrifice, stepTable, TableState } from '../src/engine/table';
import { Hero, HeroClassId, Rng, SlotSymbol } from '../src/types/game';

/** Deterministic rng so a failing test fails every time. */
function seeded(seed: number): Rng {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let n = 0;
const orb = (classId: HeroClassId, level = 1) => ({ id: `t${n++}`, classId, level, grade: 'regular' as const });
const hero = (classId: HeroClassId, level = 1, x = 300, y = 170): Hero => makeHero(orb(classId, level), x, y, () => 0.5);

const settle = (t: TableState, rng: Rng = seeded(1)) => {
  for (let i = 0; i < 3000 && (t.moving || t.hitstop > 0); i++) stepTable(t, 1 / 60, [], [], rng);
};
/** Runs the clock until nothing is animating, answering every trait choice. */
const rest = (r: R.Run, rng: Rng) => {
  for (let i = 0; i < 4000 && R.busy(r); i++) {
    if (r.merges.length) R.pickTrait(r, r.merges[0].options[0].id);
    if (r.hackOffer) R.pickHack(r, r.hackOffer[0]);
    R.stepRun(r, 1 / 60, rng);
  }
  expect(R.busy(r)).toBe(false);
};
const fightOut = (r: R.Run, rng: Rng) => {
  expect(R.startFight(r)).toBe(true);
  for (let i = 0; i < 60 * 240 && r.mode === 'battle'; i++) R.stepRun(r, 1 / 60, rng);
  expect(r.mode).not.toBe('battle');
};

describe('슬롯: 29개 패턴', () => {
  const filler: SlotSymbol[][] = [
    ['ranger', 'wizard', 'rogue', 'cleric', 'bard'],
    ['barbarian', 'cleric', 'bard', 'ranger', 'wizard'],
    ['wizard', 'rogue', 'ranger', 'barbarian', 'cleric'],
  ];
  const withRow = (row: SlotSymbol[]) => [filler[0], row, filler[2]];

  it('가로 18 · 세로 5 · 대각선 6, 모두 서로 다르고 판 안에 있다', () => {
    const by = (k: string) => PATTERNS.filter((p) => p.kind === k).length;
    expect([PATTERNS.length, by('row'), by('col'), by('diag')]).toEqual([29, 18, 5, 6]);
    expect(new Set(PATTERNS.map((p) => p.cells.map((c) => `${c.row}${c.col}`).join())).size).toBe(29);
    for (const c of PATTERNS.flatMap((p) => p.cells)) expect(c.row >= 0 && c.row < 3 && c.col >= 0 && c.col < 5).toBe(true);
  });

  it('3칸 Lv.1, 4칸 Lv.1+Lv.2, 5칸 Lv.3이고 긴 줄 안의 짧은 줄은 따로 세지 않는다', () => {
    expect(evaluateGrid(filler)).toEqual([]);
    const levels = (row: SlotSymbol[]) => evaluateGrid(withRow(row)).map((m) => m.levels);
    expect(levels(['fighter', 'fighter', 'fighter', 'ranger', 'wizard'])).toEqual([[1]]);
    expect(levels(['fighter', 'fighter', 'fighter', 'fighter', 'wizard'])).toEqual([[1, 2]]);
    expect(levels(['fighter', 'fighter', 'fighter', 'fighter', 'fighter'])).toEqual([[3]]);
  });

  it('무지개는 아무 직업이나 되고, 전부 무지개면 홍룡이다', () => {
    const wild = evaluateGrid(withRow(['fighter', 'dragon', 'fighter', 'ranger', 'wizard']));
    expect(wild.some((m) => m.symbol === 'fighter' && m.levels[0] === 1)).toBe(true);
    const all = evaluateGrid(withRow(['dragon', 'dragon', 'dragon', 'dragon', 'dragon']));
    expect(all.find((m) => m.pattern.cells.length === 5)!.symbol).toBe('dragon');
  });

  it('어떤 결과든 오브를 1~5개 준다. 꽝이면 d20이 한 명을 보낸다', () => {
    const rng = seeded(7);
    let pity = 0;
    for (let i = 0; i < 400; i++) {
      const s = spinSlot([], rng);
      expect(s.orbs.length).toBeGreaterThanOrEqual(1);
      expect(s.orbs.length).toBeLessThanOrEqual(5);
      if (!s.matches.length) {
        pity++;
        expect(s.orbs.length).toBe(1);
        expect(s.pityRoll).toBeGreaterThanOrEqual(1);
        expect(s.pityRoll).toBeLessThanOrEqual(20);
      }
    }
    expect(pity).toBeGreaterThan(0);
  });
});

describe('당구판', () => {
  it('같은 직업·같은 레벨이 부딪히면 스탯이 그대로 더해지고 특성 3택이 뜬다', () => {
    const t = createTable();
    const target = hero('wizard', 1, 200, 170);
    target.traits = ['iron_will'];
    target.crit = 0.1;
    t.heroes = [target];
    const shot = launchOrb(t, orb('wizard'), 0, 0.6, { rng: () => 0.5 });
    const want = { hp: shot.hp + target.hp, atk: shot.atk + target.atk, crit: shot.crit + target.crit };
    settle(t);
    expect(t.heroes).toHaveLength(1);
    expect(t.heroes[0].level).toBe(2);
    expect(t.heroes[0].traits).toEqual(['iron_will']);
    expect(t.merges).toHaveLength(1);
    expect(t.merges[0].summary.total).toMatchObject(want);
    expect(new Set(t.merges[0].options.map((o) => o.id)).size).toBe(3);
  });

  it('레벨이 다르면 합쳐지지 않고 서로 특기를 나눠 준다', () => {
    const t = createTable();
    const rogue = hero('rogue', 2, 200, 170);
    t.heroes = [rogue];
    const fighter = launchOrb(t, orb('fighter'), 0, 0.5, { rng: () => 0.5 });
    const hp = rogue.hp;
    settle(t);
    expect(t.heroes).toHaveLength(2);
    expect(fighter.crit).toBeCloseTo(bumpGift('rogue', 2, 1).crit!);
    expect(rogue.hp).toBe(hp + bumpGift('fighter', 1, 1).hp!);
  });

  it('벽의 스탯 바는 오브마다 웨이브당 한 번만 발동한다', () => {
    const t = createTable();
    t.pads = [{ id: 'p', type: 'atk', x0: 640, y0: 0, x1: 640, y1: 340, flash: 0 }];
    // Cover the whole right wall wherever it is: find it by bouncing a ghost shot.
    const probe = launchOrb(t, orb('ranger'), 0, 1, { rng: () => 0.5 });
    let wallX = 0;
    for (let i = 0; i < 400 && t.moving; i++) {
      stepTable(t, 1 / 60, [], []);
      wallX = Math.max(wallX, probe.x + probe.r);
    }
    t.heroes = [];
    t.pads = [{ id: 'p', type: 'atk', x0: wallX, y0: 60, x1: wallX, y1: 280, flash: 0 }];
    const h = launchOrb(t, orb('ranger'), 0, 1, { rng: () => 0.5 });
    const atk = h.atk;
    settle(t);
    expect(h.padsHit).toEqual(['p']);
    expect(h.atk).toBeGreaterThan(atk);
  });

  it('과녁은 멈춘 자리로 배율이 정해지고 전투 공격력에 곱해진다', () => {
    const { x, y, rings } = BULLSEYE;
    expect(ringMultAt(x, y, 2.5)).toBe(2.5);
    expect(ringMultAt(x + rings[0] + 1, y, 2.5)).toBe(1.6);
    expect(ringMultAt(x + rings[1] + 1, y, 2.5)).toBe(1.3);
    expect(ringMultAt(x + rings[2] + 1, y, 2.5)).toBe(1);
    const h = hero('ranger');
    const base = combatStats(h, [], []).atk;
    h.ringMult = 2.5;
    expect(combatStats(h, [], []).atk).toBeCloseTo(base * 2.5);
  });

  it('조준선의 합체 예고는 실제 발사와 같다', () => {
    const t = createTable();
    t.heroes = [hero('bard', 1, 260, 170)];
    const o = orb('bard');
    expect(previewAim(t, o, 0, 0.8).ghost?.merge).toBe(true);
    expect(previewAim(t, orb('cleric'), 0, 0.8).ghost?.merge).toBe(false);
    launchOrb(t, o, 0, 0.8);
    settle(t);
    expect(t.heroes[0].level).toBe(2);
  });

  it('희생은 한 명을 없애고 나머지를 바깥으로 튕긴다', () => {
    const t = createTable();
    const gone = hero('fighter', 1, 300, 170);
    const left = hero('rogue', 1, 230, 170);
    const right = hero('bard', 1, 370, 170);
    t.heroes = [gone, left, right];
    expect(sacrifice(t, gone.id)).toBe(gone);
    expect(left.vx).toBeLessThan(0);
    expect(right.vx).toBeGreaterThan(0);
    settle(t);
    expect(t.heroes.every((h) => Number.isFinite(h.x) && h.x > 0 && h.x < 640 && h.y > 0 && h.y < 340)).toBe(true);
  });
});

describe('웨이브와 전투', () => {
  it('20웨이브 + 무한, 5웨이브마다 보스가 있고 데이터가 모두 유효하다', () => {
    expect(CAMPAIGN_WAVES).toBe(20);
    for (let w = 1; w <= 40; w++) {
      const slots = enemyFormation(w);
      expect(slots.length).toBeGreaterThan(0);
      expect(getWaveDef(w).boss ?? false).toBe(w % 5 === 0);
      expect(slots.some((s) => ENEMIES[s.typeId].boss)).toBe(w % 5 === 0);
      for (const s of slots) expect(enemyScale(s.typeId, w).hp).toBeGreaterThan(0);
    }
    expect(getRegion(21).waveEnd).toBe(Infinity);
    expect(enemyScale('goblin', 30).hp).toBeGreaterThan(enemyScale('goblin', 25).hp);
  });

  it('특성 24 · 해킹 12 · 부적 14', () => {
    expect([TRAITS, HACKS, CHARMS].map((o) => Object.keys(o).length)).toEqual([24, 12, 14]);
  });

  it('파티는 오른쪽으로 전진하며, 게이지는 이기면 1로 간다', () => {
    const party = (['fighter', 'barbarian', 'cleric', 'ranger'] as const).map((c) => hero(c, 3));
    const b = createBattle(party, 1, [], []);
    const x0 = Math.max(...b.units.filter((u) => u.side === 'hero').map((u) => u.x));
    expect(battleShare(b)).toBeGreaterThan(0);
    const rng = seeded(3);
    let reach = 0;
    for (let i = 0; i < 60 * 120 && !b.done; i++) {
      stepBattle(b, 1 / 60, [], rng);
      reach = Math.max(reach, ...b.units.filter((u) => u.side === 'hero').map((u) => u.x));
    }
    expect(b.result).toBe('won');
    expect(reach).toBeGreaterThan(x0 + 100);
    expect(battleShare(b)).toBe(1);
  });

  it('석상을 맞힌 만큼 보스가 약해진 채 시작한다', () => {
    const boss = (cut: number) => createBattle([hero('fighter')], 5, [], [], cut).units.find((u) => u.boss)!;
    expect(boss(0.3).hp / boss(0).hp).toBeCloseTo(0.7, 2);
  });
});

describe('한 판의 규칙', () => {
  it('소환값은 30 → 60 → 90으로 오르고, 용사 없이는 싸울 수 없다', () => {
    const rng = seeded(11);
    const r = R.newRun(rng);
    expect(r.gold).toBe(R.START_GOLD);
    expect(R.startFight(r)).toBe(false);
    r.gold = 1000;
    for (const cost of [30, 60, 90]) {
      expect(R.summonCost(r)).toBe(cost);
      const before = r.gold;
      expect(R.summon(r, rng)).toBe(true);
      expect(r.gold).toBe(before - cost);
      rest(r, rng);
    }
    expect(R.canFight(r)).toBe(false); // orbs still queued
    while (r.queue.length) {
      expect(R.autoLaunch(r, 4, rng)).toBe(true);
      rest(r, rng);
    }
    expect(R.canFight(r)).toBe(true);
  });

  it('이기면 다음 웨이브로, 지면 하트가 줄고 같은 웨이브를 다시 한다', () => {
    const rng = seeded(5);
    const r = R.newRun(rng);
    r.table.heroes = [hero('fighter', 4), hero('barbarian', 4, 360, 200)];
    const gold = r.gold;
    fightOut(r, rng);
    expect([r.mode, r.wave, r.report?.won]).toEqual(['prep', 2, true]);
    expect(r.gold).toBeGreaterThan(gold);

    r.wave = 19;
    r.table.heroes = [hero('bard')];
    fightOut(r, rng);
    expect([r.mode, r.wave, r.hearts]).toEqual(['prep', 19, 2]);
    r.hearts = 1;
    fightOut(r, rng);
    expect(r.mode).toBe('gameover');
  });

  it('보스를 잡으면 해킹 3택, 20웨이브를 깨면 승리 후 무한으로 이어진다', () => {
    const rng = seeded(9);
    const r = R.newRun(rng);
    const giants = () => {
      const a = hero('fighter', 6);
      const b = hero('barbarian', 6, 360, 200);
      for (const h of [a, b]) {
        h.hp *= 40;
        h.atk *= 40;
      }
      return [a, b];
    };
    r.wave = 5;
    r.table.heroes = giants();
    fightOut(r, rng);
    expect(r.hackOffer).toHaveLength(3);
    R.pickHack(r, r.hackOffer![0]);
    expect(r.hacks).toHaveLength(1);

    r.wave = CAMPAIGN_WAVES;
    r.table.heroes = giants();
    fightOut(r, rng);
    expect(r.mode).toBe('victory');
    R.continueEndless(r, rng);
    expect([r.mode, r.wave, r.endless]).toEqual(['prep', 21, true]);
  });

  it('자리가 꽉 차면 소환할 수 없다', () => {
    const r = R.newRun(seeded(2));
    r.gold = 9999;
    r.table.heroes = Array.from({ length: R.BASE_SPACE }, (_, i) => hero('fighter', 1, 60 + i * 44, 170));
    expect(R.summon(r)).toBe(false);
    r.charms.push('bag_of_holding');
    expect(R.canSummon(r)).toBe(true);
  });

  it('영혼 환급은 웨이브당 한 번뿐이라 골드를 무한히 못 뽑는다', () => {
    const rng = seeded(4);
    const r = R.newRun(rng);
    r.hacks = ['sacrifice_refund'];
    r.table.heroes = [hero('fighter', 1, 200, 100), hero('rogue', 1, 300, 240), hero('bard', 1, 420, 120)];
    r.table.coins = [];
    const gold = r.gold;
    expect(R.doSacrifice(r, r.table.heroes[0].id)).toBe(true);
    expect([r.gold, r.queue.length]).toEqual([gold + 15, 1]);
    rest(r, rng);
    expect(R.doSacrifice(r, r.table.heroes[0].id)).toBe(true);
    expect([r.gold, r.queue.length]).toEqual([gold + 15, 1]);
  });

  it('상점: 사면 골드가 줄고 부적은 6칸까지', () => {
    const r = R.newRun(seeded(6));
    r.gold = 9999;
    const id = r.stock[0].id;
    expect(R.buyCharm(r, id)).toBe(true);
    expect(r.gold).toBe(9999 - CHARMS[id].cost);
    expect(R.buyCharm(r, id)).toBe(false);
    r.charms = (Object.keys(CHARMS) as (typeof id)[]).filter((c) => c !== r.stock[1].id).slice(0, MAX_CHARMS);
    expect(R.buyCharm(r, r.stock[1].id)).toBe(false);
    expect(R.sellCharm(r, r.charms[0])).toBe(true);
    expect(R.buyCharm(r, r.stock[1].id)).toBe(true);
  });
});

const freshStorage = () => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
};

describe('부적 강화', () => {
  it('Lv.3까지 올릴 수 있고 효과가 레벨만큼 커진다', () => {
    const r = R.newRun(seeded(6));
    r.gold = 9999;
    r.charms = ['belt_of_giant_strength'];
    const h = hero('fighter');
    const atk = () => combatStats(h, R.activeCharms(r), []).atk;
    const [a0, a1] = [combatStats(h, [], []).atk, atk()];
    expect(R.upgradeCharm(r, 'belt_of_giant_strength')).toBe(true);
    expect(atk() - a0).toBeCloseTo((a1 - a0) * 2);
    expect(R.upgradeCharm(r, 'belt_of_giant_strength')).toBe(true);
    expect(R.charmLevel(r, 'belt_of_giant_strength')).toBe(3);
    const gold = r.gold;
    expect(R.upgradeCharm(r, 'belt_of_giant_strength')).toBe(false);
    expect(r.gold).toBe(gold);
    r.stars = ['smith'];
    expect(R.upgradeCharm(r, 'belt_of_giant_strength')).toBe(true);
  });

  it('골드가 모자라면 안 되고, 팔면 레벨이 사라진다', () => {
    const r = R.newRun(seeded(6));
    r.charms = ['bag_of_holding'];
    r.gold = 0;
    expect(R.upgradeCharm(r, 'bag_of_holding')).toBe(false);
    r.gold = 500;
    const room = R.space(r);
    R.upgradeCharm(r, 'bag_of_holding');
    expect(R.space(r)).toBe(room + 1);
    const before = r.gold;
    R.sellCharm(r, 'bag_of_holding');
    expect(r.gold).toBe(before + 60); // half of two levels
    expect(R.space(r)).toBe(R.BASE_SPACE);
    r.charms = ['bag_of_holding'];
    expect(R.charmLevel(r, 'bag_of_holding')).toBe(1);
  });
});

describe('전직', () => {
  it('레시피 10종은 서로 다른 두 직업이고 겹치지 않는다', () => {
    expect(RECIPES).toHaveLength(10);
    expect(RECIPES.every((d) => d.main !== d.partner)).toBe(true);
    expect(new Set(RECIPES.map((d) => `${d.main}+${d.partner}`)).size).toBe(10);
  });

  it('두 용사의 능력치와 특성을 합쳐 자리를 하나 비운다', () => {
    const r = R.newRun(seeded(6));
    const f = hero('fighter', 3, 200, 100);
    const weak = hero('wizard', 2, 300, 100);
    const strong = hero('wizard', 3, 400, 200);
    weak.traits = ['frost_bite'];
    r.table.heroes = [f, weak, strong];
    r.gold = 500;
    const want = Math.round((f.atk + weak.atk) * R.PROMOTE_BOOST);
    expect(R.promote(r, 'eldritch_knight')).toBe(true);
    expect(r.gold).toBe(420);
    expect(r.table.heroes).toEqual([f, strong]); // the weaker partner is used up
    expect([f.adv, f.level, f.atk]).toEqual(['eldritch_knight', 3, want]);
    expect(f.traits).toEqual(['frost_bite', ...ADVANCED.eldritch_knight.traits]);
    expect(R.promoteCost(r)).toBe(120);
    expect(R.promote(r, 'eldritch_knight')).toBe(false); // already promoted
  });

  it('Lv.1이거나 골드가 없으면 할 수 없다', () => {
    const r = R.newRun(seeded(6));
    r.gold = 500;
    r.table.heroes = [hero('fighter', 2, 200, 100), hero('cleric', 1, 300, 200)];
    expect(R.promote(r, 'crusader')).toBe(false);
    r.table.heroes[1].level = 2;
    r.gold = 79;
    expect(R.promote(r, 'crusader')).toBe(false);
    r.gold = 80;
    expect(R.promote(r, 'crusader')).toBe(true);
  });

  it('전직한 용사는 합체해도 직업을 지키고 전투까지 이어진다', () => {
    const t = createTable();
    const adv = { ...hero('rogue', 2, 200, 170), adv: 'shadow_dancer' as const };
    t.heroes = [adv];
    launchOrb(t, orb('rogue', 2), 0, 0.6);
    settle(t);
    expect(t.heroes[0]).toMatchObject({ level: 3, adv: 'shadow_dancer' });
    expect(createBattle(t.heroes, 1, [], []).units[0].adv).toBe('shadow_dancer');
  });
});

describe('별 트리', () => {
  beforeEach(freshStorage);

  it('모든 별이 가운데까지 이어지고 자리가 겹치지 않는다', () => {
    expect(new Set(STAR_LIST.map((s) => `${s.col},${s.row}`)).size).toBe(STAR_LIST.length);
    for (const s of STAR_LIST) {
      let at = s;
      for (let i = 0; at.req && i < 20; i++) at = STARS[at.req];
      expect(at.req).toBeNull();
      expect(s.col === 5 && s.row === 5).toBe(false);
    }
  });

  it('별이 있고 앞 칸이 켜져 있어야 켤 수 있다', () => {
    let m = { stars: 7, nodes: [] as (typeof STAR_LIST)[number]['id'][] };
    expect(canUnlock(m, 'atk2')).toBe(false);
    m = unlock(m, 'atk1');
    expect(m).toEqual({ stars: 5, nodes: ['atk1'] });
    expect(unlock(m, 'atk1')).toBe(m);
    m = unlock(m, 'atk2');
    expect(m).toEqual({ stars: 0, nodes: ['atk1', 'atk2'] });
  });

  it('웨이브를 깨면 별이 쌓이고 게임오버가 되어도 남는다', () => {
    const rng = seeded(5);
    const r = R.newRun(rng);
    r.table.heroes = [hero('fighter', 5), hero('barbarian', 5, 360, 200)];
    fightOut(r, rng);
    expect([r.starsEarned, loadMeta().stars]).toEqual([1, 1]);
    r.wave = 19;
    r.hearts = 1;
    r.table.heroes = [hero('bard')];
    fightOut(r, rng);
    expect(r.mode).toBe('gameover');
    expect(loadMeta().stars).toBe(1);
  });

  it('별 트리 이전에 플레이한 기록만큼 별을 돌려준다', () => {
    localStorage.setItem('dungeon-slot-bounce/best', '9'); // cleared 1-8, boss at 5
    expect(loadMeta()).toEqual({ stars: 10, nodes: [] });
    localStorage.setItem('dungeon-slot-bounce/best', '15');
    expect(loadMeta().stars).toBe(10); // paid out once
    expect(starsForWave(5)).toBe(3);
  });

  it('켠 별이 새 판에 적용된다', () => {
    saveMeta({ stars: 0, nodes: STAR_LIST.map((s) => s.id) });
    const all = loadMeta().nodes;
    const r = R.newRun(seeded(3), all);
    expect([r.gold, r.hearts, R.space(r) >= 14, r.queue.length, r.charms.length]).toEqual([160, 4, true, 1, 1]);
    expect(r.stock).toHaveLength(4);
    expect(r.hackOffer).toHaveLength(4);
    const h = hero('ranger');
    expect(combatStats(h, [], [], all).atk / combatStats(h, [], []).atk).toBeCloseTo(1.35);
    r.summons = 2;
    expect(R.summonCost(r)).toBe(80);
  });
});

describe('자동 저장', () => {
  beforeEach(freshStorage);

  it('보스를 잡고 해킹을 고르기 전에 꺼도 보스를 다시 잡지 않는다', () => {
    const r = R.newRun(seeded(8));
    r.wave = 6;
    r.hackOffer = ['super_elastic'];
    r.charms = ['boots_of_haste'];
    r.charmLv = { boots_of_haste: 2 };
    R.saveRun(r);
    const back = R.loadRun()!;
    expect(back.hackOffer).toEqual(['super_elastic']);
    expect(R.charmLevel(back, 'boots_of_haste')).toBe(2);
  });

  it('준비 단계를 그대로 되살리고, 게임오버면 지운다', () => {
    const r = R.newRun(seeded(8));
    r.wave = 7;
    r.gold = 321;
    r.hacks = ['twin_launch'];
    r.table.heroes = [hero('wizard', 3, 250, 120)];
    R.saveRun(r);
    const back = R.loadRun()!;
    expect(back).toMatchObject({ wave: 7, gold: 321, hacks: ['twin_launch'], mode: 'prep' });
    expect(back.table.heroes).toEqual(r.table.heroes);
    expect(back.table.pads).toEqual(r.table.pads);
    expect(bestWave()).toBe(7);
    r.mode = 'gameover';
    R.saveRun(r);
    expect(R.loadRun()).toBeNull();
  });
});
