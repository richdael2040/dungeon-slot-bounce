import { describe, expect, it } from 'vitest';
import { getEffectiveHeroStats } from '../src/data/classes';
import { evaluateSlotGrid, PAYLINES, spinSlotMachine } from '../src/data/patterns';
import { CAMPAIGN_WAVES, getWaveDef } from '../src/data/waves';
import { createBattleState, stepBattleState } from '../src/engine/battle';
import {
  createBounceState,
  createHeroEntity,
  DEFAULT_TABLE_PADS,
  stepBouncePhysics,
  triggerSacrificeBlast,
} from '../src/engine/physics';
import { SlotSymbol } from '../src/types/game';

describe('Slot Machine & 29 Payline Patterns', () => {
  it('defines exactly 29 valid paylines within the 5x3 grid', () => {
    expect(PAYLINES.length).toBe(29);
    const ids = new Set(PAYLINES.map((p) => p.id));
    expect(ids.size).toBe(29);
    for (const p of PAYLINES) {
      for (const c of p.cells) {
        expect(c.row).toBeGreaterThanOrEqual(0);
        expect(c.row).toBeLessThan(3);
        expect(c.col).toBeGreaterThanOrEqual(0);
        expect(c.col).toBeLessThan(5);
      }
    }
  });

  it('detects 5-in-a-row Lv.3 match and Dragon Wild substitution', () => {
    const grid: SlotSymbol[][] = [
      ['fighter', 'fighter', 'dragon', 'fighter', 'fighter'],
      ['ranger', 'wizard', 'rogue', 'cleric', 'bard'],
      ['barbarian', 'cleric', 'ranger', 'wizard', 'rogue'],
    ];
    const matches = evaluateSlotGrid(grid);
    const topMatch = matches.find((m) => m.paylineId === 'row_top');
    expect(topMatch).toBeDefined();
    expect(topMatch!.symbol).toBe('fighter');
    expect(topMatch!.matchCount).toBe(5);
    expect(topMatch!.summonLevel).toBe(3);
  });

  it('awakens Ancient Red Dragon when a full row is Dragon symbols', () => {
    const grid: SlotSymbol[][] = [
      ['ranger', 'wizard', 'rogue', 'cleric', 'bard'],
      ['dragon', 'dragon', 'dragon', 'dragon', 'dragon'],
      ['fighter', 'barbarian', 'cleric', 'ranger', 'wizard'],
    ];
    const matches = evaluateSlotGrid(grid);
    const jackpot = matches.find((m) => m.isDragonJackpot && m.paylineId === 'row_mid');
    expect(jackpot).toBeDefined();
    expect(jackpot!.symbol).toBe('dragon');
    expect(jackpot!.summonLevel).toBe(2);
  });

  it('guarantees at least 2 heroes via DM d20 pity even on an unlucky spin', () => {
    const res = spinSlotMachine([], () => 0.42);
    expect(res.summonedHeroes.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Bounce Physics, Stat Pads, Bump Synergy & Merge', () => {
  it('merges two same-class same-level heroes on collision and queues a Feat choice', () => {
    const a = createHeroEntity('fighter', 1, 300, 260, 220, 0);
    const b = createHeroEntity('fighter', 1, 330, 260, -220, 0);
    const state = createBounceState([a, b]);
    // Keep their explicit positions & velocities
    state.heroes[0].x = 300;
    state.heroes[0].y = 260;
    state.heroes[0].vx = 220;
    state.heroes[1].x = 335;
    state.heroes[1].y = 260;
    state.heroes[1].vx = -220;

    stepBouncePhysics(state, 0.03, [], []);

    expect(state.heroes.length).toBe(1);
    expect(state.heroes[0].level).toBe(2);
    expect(state.pendingMerges.length).toBe(1);
    expect(state.pendingMerges[0].options.length).toBe(3);
  });

  it('shares bump synergies when different hero classes collide', () => {
    const fighter = createHeroEntity('fighter', 1, 200, 250, 250, 0);
    const bard = createHeroEntity('bard', 1, 238, 250, -250, 0);
    const state = createBounceState([fighter, bard]);
    state.heroes[0].x = 200;
    state.heroes[0].y = 250;
    state.heroes[0].vx = 250;
    state.heroes[1].x = 238;
    state.heroes[1].y = 250;
    state.heroes[1].vx = -250;

    stepBouncePhysics(state, 0.03, [], []);

    expect(state.heroes.length).toBe(2);
    expect(state.heroes[0].bumpSynergies).toContain('bard');
    expect(state.heroes[1].bumpSynergies).toContain('fighter');
    expect(state.comboCount).toBeGreaterThanOrEqual(1);
  });

  it('applies Center d20 x3 multiplier with bullseye_triple hack and Nat 20 blessing', () => {
    const centerPad = DEFAULT_TABLE_PADS.find((p) => p.type === 'center_d20')!;
    const hero = createHeroEntity('wizard', 1, centerPad.x, centerPad.y, 120, 0);
    const state = createBounceState([hero]);
    state.heroes[0].x = centerPad.x;
    state.heroes[0].y = centerPad.y;
    state.heroes[0].vx = 120;

    // rng = 0.99 => d20 roll = 20 (Natural 20!)
    stepBouncePhysics(state, 0.02, ['bullseye_triple'], [], () => 0.99);

    expect(state.heroes[0].centerMult).toBe(3);
    expect(state.heroes[0].d20Nat20Count).toBe(1);
    expect(state.d20Events.length).toBe(1);
    expect(state.d20Events[0].isNat20).toBe(true);
  });

  it('triggers Sacrifice Blast propelling nearby heroes and refunding with hack', () => {
    const sacrificial = createHeroEntity('rogue', 1, 360, 260, 0, 0);
    const neighbor = createHeroEntity('ranger', 1, 420, 260, 0, 0);
    const state = createBounceState([sacrificial, neighbor]);

    const res = triggerSacrificeBlast(state, state.heroes[0].id, ['sacrifice_refund']);
    expect(res).not.toBeNull();
    expect(res!.refundClassId).toBe('rogue');
    expect(res!.refundGold).toBe(15);
    expect(state.heroes.length).toBe(1);
    expect(Math.hypot(state.heroes[0].vx, state.heroes[0].vy)).toBeGreaterThan(200);
  });
});

describe('Auto-Battler Wave Defense Engine', () => {
  it('has 20 campaign waves across 4 regions plus endless wave generator', () => {
    expect(CAMPAIGN_WAVES.length).toBe(20);
    const endless = getWaveDef(25);
    expect(endless.wave).toBe(25);
    expect(endless.isBossWave).toBe(true);
  });

  it('wins Wave 1 cleanly with a starting D&D party and awards gold', () => {
    const party = [
      createHeroEntity('fighter', 2, 320, 340),
      createHeroEntity('ranger', 2, 420, 390),
      createHeroEntity('wizard', 1, 260, 390),
    ];
    party[0].feats.push('sentinel_shield');
    party[1].feats.push('ricochet_shot');
    party[2].feats.push('fireball_mastery');

    const btl = createBattleState(party, 1, ['stone_of_good_luck'], []);
    let steps = 0;
    while (btl.status === 'running' && steps < 1200) {
      stepBattleState(btl, 0.05, ['stone_of_good_luck'], []);
      steps++;
    }

    expect(btl.status).toBe('victory');
    expect(btl.goldEarned).toBeGreaterThan(20);
    expect(btl.killedCount).toBe(btl.totalEnemiesCount);
    expect(btl.scrollX).toBeGreaterThan(100);
    expect(btl.distanceMeters).toBeGreaterThan(3);
  });

  it('defeats Wave 5 Owlbear Boss with an upgraded merged squad', () => {
    const party = [
      createHeroEntity('fighter', 3, 360, 320),
      createHeroEntity('barbarian', 3, 290, 330),
      createHeroEntity('cleric', 2, 430, 380),
      createHeroEntity('dragon', 2, 360, 410),
    ];
    party[0].centerMult = 2;
    party[3].feats.push('dragon_heart', 'giant_slayer');

    const stats = getEffectiveHeroStats(party[3], ['boots_of_haste'], []);
    expect(stats.atk).toBeGreaterThan(100);

    const btl = createBattleState(party, 5, ['boots_of_haste', 'necklace_of_fireballs'], []);
    let steps = 0;
    while (btl.status === 'running' && steps < 2000) {
      stepBattleState(btl, 0.05, ['boots_of_haste', 'necklace_of_fireballs'], []);
      steps++;
    }

    expect(btl.status).toBe('victory');
  });

  it('triggers defeat if no heroes are present and enemies cross defense line', () => {
    const btl = createBattleState([], 1, [], []);
    expect(btl.status).toBe('defeat');
  });
});
