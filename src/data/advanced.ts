import { AdvancedDef, AdvancedId, HeroClassId, TraitId } from '../types/game';

const D = (
  id: AdvancedId,
  nameKo: string,
  main: HeroClassId,
  partner: HeroClassId,
  color: string,
  traits: [TraitId, TraitId],
  swap: Record<string, string>
): [AdvancedId, AdvancedDef] => [id, { id, nameKo, main, partner, color, traits, swap }];

/** Promotion recipes: `main` takes in `partner` and turns into the advanced job. `swap` recolours its sprite. */
export const ADVANCED = Object.fromEntries([
  D('eldritch_knight', '엘드리치 나이트', 'fighter', 'wizard', '#a78bff', ['twin_spell', 'sentinel_shield'], {
    b: '#7a4fe0', B: '#3f2390', g: '#5ee0f5', G: '#1e88a8', w: '#c9f3ff',
  }),
  D('crusader', '성전사', 'fighter', 'cleric', '#ff8f7a', ['divine_smite', 'iron_will'], {
    b: '#e5383b', B: '#8f1d2c', g: '#fbf8ee', G: '#c3c8d6', w: '#ffd23f',
  }),
  D('arcane_archer', '아케인 아처', 'ranger', 'wizard', '#c98bff', ['chain_lightning', 'sharpshooter'], {
    n: '#a45cf0', N: '#5d2a9c', t: '#5ee0f5', T: '#1e88a8',
  }),
  D('shadow_dancer', '섀도 댄서', 'rogue', 'ranger', '#7ee0a0', ['assassins_mark', 'executioner'], {
    X: '#1f5c46', x: '#0f2f26', o: '#a7e34b', O: '#5d8a1f',
  }),
  D('arcane_trickster', '아케인 트릭스터', 'rogue', 'wizard', '#7ab8ff', ['arcane_echo', 'lucky_d20'], {
    X: '#3a55c8', x: '#1c2f7a', o: '#f56fb0', O: '#ad2c72',
  }),
  D('champion', '챔피언', 'barbarian', 'fighter', '#ffd23f', ['bloodlust', 'great_weapon_master'], {
    g: '#ffd23f', G: '#b67a16', t: '#3f82f0', T: '#23479e', o: '#e5383b',
  }),
  D('zealot', '질럿', 'barbarian', 'cleric', '#ffe9a8', ['vampiric_fangs', 'berserker_rage'], {
    g: '#fbf8ee', G: '#c3c8d6', t: '#ffd23f', T: '#b67a16', o: '#8f1d2c',
  }),
  D('sword_dancer', '소드 댄서', 'bard', 'rogue', '#ff9a4a', ['contagious_inspiration', 'alert_initiative'], {
    m: '#4c4866', M: '#2f2c40', o: '#e5383b', y: '#ff5d5d',
  }),
  D('oracle', '오라클', 'cleric', 'bard', '#7fe8e0', ['holy_nova', 'contagious_inspiration'], {
    w: '#a8f0ea', W: '#1e88a8', y: '#f56fb0',
  }),
  D('mystic', '미스틱', 'wizard', 'cleric', '#ffd98a', ['fireball_mastery', 'arcane_echo'], {
    p: '#fbf8ee', P: '#c3c8d6', T: '#b67a16', c: '#ffd23f',
  }),
]) as Record<AdvancedId, AdvancedDef>;

export const RECIPES: AdvancedDef[] = Object.values(ADVANCED);
/** Both heroes of a recipe must have reached this level. */
export const PROMOTE_LEVEL = 2;
