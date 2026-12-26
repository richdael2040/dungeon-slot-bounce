import { ADVANCED } from './advanced';
import {
  AdvancedId,
  CharmId,
  HackId,
  Hero,
  HeroClassDef,
  HeroClassId,
  HeroGrade,
  HeroStats,
  Rng,
  StarId,
} from '../types/game';

export const HERO_GRADES: Record<HeroGrade, { nameKo: string; color: string; mult: number; weight: number }> = {
  apprentice: { nameKo: '견습', color: '#a7afc2', mult: 0.85, weight: 24 },
  regular: { nameKo: '일반', color: '#f1f3f9', mult: 1.0, weight: 42 },
  elite: { nameKo: '정예', color: '#5fb0ff', mult: 1.25, weight: 22 },
  veteran: { nameKo: '베테랑', color: '#c98bff', mult: 1.55, weight: 9 },
  legendary: { nameKo: '전설', color: '#ffb02e', mult: 2.0, weight: 3 },
};

const GRADE_ORDER: HeroGrade[] = ['apprentice', 'regular', 'elite', 'veteran', 'legendary'];

export function rollHeroGrade(rng: Rng = Math.random, minGrade: HeroGrade = 'apprentice'): HeroGrade {
  const pool = GRADE_ORDER.slice(GRADE_ORDER.indexOf(minGrade));
  let r = rng() * pool.reduce((sum, g) => sum + HERO_GRADES[g].weight, 0);
  for (const g of pool) {
    r -= HERO_GRADES[g].weight;
    if (r <= 0) return g;
  }
  return pool[0];
}

export function higherGrade(a: HeroGrade, b: HeroGrade): HeroGrade {
  return GRADE_ORDER[Math.max(GRADE_ORDER.indexOf(a), GRADE_ORDER.indexOf(b))];
}

export const HERO_CLASSES: Record<HeroClassId, HeroClassDef> = {
  fighter: {
    id: 'fighter',
    nameKo: '파이터',
    promotedNameKo: '팔라딘',
    roleKo: '전열 방패',
    color: '#3f82f0',
    attackType: 'melee',
    rank: 0,
    baseHp: 150,
    baseAtk: 15,
    atkSpd: 1.0,
    crit: 0.08,
    critMult: 1.8,
    range: 13,
    speed: 30,
    skillKo: '방패 강타!',
    skillDescKo: '앞의 적들을 밀쳐 기절시키고 보호막을 두릅니다.',
    bumpKo: '최대 체력 +10',
    slotWeight: 15,
  },
  ranger: {
    id: 'ranger',
    nameKo: '레인저',
    promotedNameKo: '글룸스토커',
    roleKo: '연사 궁수',
    color: '#4cb944',
    attackType: 'arrow',
    rank: 2,
    baseHp: 78,
    baseAtk: 14,
    atkSpd: 1.35,
    crit: 0.12,
    critMult: 2.0,
    range: 135,
    speed: 27,
    skillKo: '속사!',
    skillDescKo: '화살 6발을 연달아 쏩니다.',
    bumpKo: '공격 속도 +2%',
    slotWeight: 15,
  },
  wizard: {
    id: 'wizard',
    nameKo: '위저드',
    promotedNameKo: '아크메이지',
    roleKo: '광역 마법',
    color: '#a45cf0',
    attackType: 'fireball',
    rank: 2,
    baseHp: 68,
    baseAtk: 20,
    atkSpd: 0.75,
    crit: 0.08,
    critMult: 2.0,
    range: 120,
    speed: 24,
    skillKo: '메테오!',
    skillDescKo: '적 무리 한가운데에 거대한 운석을 떨어뜨립니다.',
    bumpKo: '마나 회복 +4%',
    slotWeight: 15,
  },
  rogue: {
    id: 'rogue',
    nameKo: '로그',
    promotedNameKo: '어쌔신',
    roleKo: '치명타 암살',
    color: '#fb8b24',
    attackType: 'melee',
    rank: 0,
    baseHp: 88,
    baseAtk: 16,
    atkSpd: 1.45,
    crit: 0.3,
    critMult: 2.3,
    range: 13,
    speed: 40,
    skillKo: '암습!',
    skillDescKo: '적 후열로 순간이동해 확정 치명타 3연격을 꽂습니다.',
    bumpKo: '치명타 +2%',
    slotWeight: 15,
  },
  cleric: {
    id: 'cleric',
    nameKo: '클레릭',
    promotedNameKo: '하이 프리스트',
    roleKo: '치유사',
    color: '#ffd23f',
    attackType: 'holy',
    rank: 1,
    baseHp: 105,
    baseAtk: 12,
    atkSpd: 0.95,
    crit: 0.06,
    critMult: 1.8,
    range: 110,
    speed: 26,
    skillKo: '치유의 기도!',
    skillDescKo: '파티 전체를 치유합니다. 언데드에게는 1.5배 피해.',
    bumpKo: '초당 체력 재생 +0.6',
    slotWeight: 14,
  },
  barbarian: {
    id: 'barbarian',
    nameKo: '바바리안',
    promotedNameKo: '버서커',
    roleKo: '광역 도끼',
    color: '#e5383b',
    attackType: 'melee',
    rank: 0,
    baseHp: 135,
    baseAtk: 21,
    atkSpd: 0.8,
    crit: 0.12,
    critMult: 2.0,
    range: 15,
    speed: 32,
    skillKo: '회전 베기!',
    skillDescKo: '도끼를 휘둘러 주변 적 전부를 세 번 벱니다.',
    bumpKo: '공격력 +2',
    slotWeight: 14,
  },
  bard: {
    id: 'bard',
    nameKo: '바드',
    promotedNameKo: '로어마스터',
    roleKo: '파티 강화',
    color: '#f56fb0',
    attackType: 'note',
    rank: 1,
    baseHp: 90,
    baseAtk: 12,
    atkSpd: 1.1,
    crit: 0.1,
    critMult: 1.9,
    range: 115,
    speed: 27,
    skillKo: '영감의 노래!',
    skillDescKo: '5초 동안 파티 전체의 공격력과 공격 속도를 올립니다.',
    bumpKo: '공격력 +1 · 공격 속도 +1%',
    slotWeight: 13,
  },
  dragon: {
    id: 'dragon',
    nameKo: '홍룡',
    promotedNameKo: '고대 금룡',
    roleKo: '전설 소환수',
    color: '#ff5a36',
    attackType: 'breath',
    rank: 1,
    baseHp: 260,
    baseAtk: 38,
    atkSpd: 0.8,
    crit: 0.15,
    critMult: 2.2,
    range: 95,
    speed: 30,
    skillKo: '화염 브레스!',
    skillDescKo: '전방 전체를 불태우고 화상을 입힙니다.',
    bumpKo: '공격력 +4 · 최대 체력 +20',
    slotWeight: 9,
  },
};

export const CORE_CLASSES: HeroClassId[] = [
  'fighter',
  'ranger',
  'wizard',
  'rogue',
  'cleric',
  'barbarian',
  'bard',
];

export const ALL_SYMBOLS: HeroClassId[] = [...CORE_CLASSES, 'dragon'];

export function heroName(classId: HeroClassId, level: number, adv?: AdvancedId): string {
  if (adv) return ADVANCED[adv].nameKo;
  const def = HERO_CLASSES[classId];
  return level >= 3 ? def.promotedNameKo : def.nameKo;
}

export function orbRadius(classId: HeroClassId, level: number): number {
  return Math.min(30, (classId === 'dragon' ? 22 : 18) + (level - 1) * 1.8);
}

/** Birth stats: a Lv.N orb is worth 2^(N-1) Lv.1 orbs, the same as merging up to it. */
export function birthStats(classId: HeroClassId, level: number, grade: HeroGrade, rng: Rng = Math.random): HeroStats {
  const def = HERO_CLASSES[classId];
  const scale = HERO_GRADES[grade].mult * 2 ** (level - 1);
  const jitter = () => 0.94 + rng() * 0.12;
  return {
    hp: Math.round(def.baseHp * scale * jitter()),
    atk: Math.max(1, Math.round(def.baseAtk * scale * jitter())),
    spd: 0,
    crit: 0,
    regen: 0,
    mana: 0,
  };
}

/** What `giver` hands to the other orb on a bump. */
export function bumpGift(giver: HeroClassId, level: number, mult: number): Partial<HeroStats> {
  const flat = level * mult;
  const pct = (1 + (level - 1) * 0.35) * mult;
  switch (giver) {
    case 'fighter':
      return { hp: 10 * flat };
    case 'ranger':
      return { spd: 0.02 * pct };
    case 'wizard':
      return { mana: 0.04 * pct };
    case 'rogue':
      return { crit: 0.02 * pct };
    case 'cleric':
      return { regen: 0.6 * flat };
    case 'barbarian':
      return { atk: 2 * flat };
    case 'bard':
      return { atk: flat, spd: 0.01 * pct };
    case 'dragon':
      return { atk: 4 * flat, hp: 20 * flat };
  }
}

export interface CombatStats {
  maxHp: number;
  atk: number;
  atkSpd: number;
  crit: number;
  critMult: number;
  range: number;
  speed: number;
  regen: number;
  manaRate: number;
  vamp: number;
  dr: number;
}

const count = <T>(list: T[], id: T) => list.filter((x) => x === id).length;

/** Resolves an orb + traits + party-wide items into the numbers used on the battlefield. */
/** `charms` repeats an id once per charm level, so a Lv.3 belt counts three times. */
export function combatStats(hero: Hero, charms: CharmId[], hacks: HackId[], stars: StarId[] = []): CombatStats {
  const def = HERO_CLASSES[hero.classId];
  const t = (id: Hero['traits'][number]) => count(hero.traits, id);
  const has = (id: CharmId) => count(charms, id);
  const star = (id: StarId, v: number) => (stars.includes(id) ? v : 0);
  const melee = def.attackType === 'melee';

  const atkPct =
    0.4 * t('great_weapon_master') +
    0.2 * t('sharpshooter') +
    0.28 * t('dragon_heart') +
    0.15 * t('berserker_rage') +
    (melee ? 0.35 * has('belt_of_giant_strength') : 0) +
    0.15 * has('dragon_scale_talisman');
  const hpPct = 0.4 * t('iron_will') + 0.25 * t('sentinel_shield') + 0.3 * t('dragon_heart');
  const spdPct =
    hero.spd +
    0.3 * t('alert_initiative') -
    0.08 * t('great_weapon_master') +
    0.15 * t('dragon_heart') +
    0.2 * has('boots_of_haste');
  const crit =
    def.crit +
    hero.crit +
    0.1 * t('sharpshooter') +
    0.15 * t('lucky_d20') +
    0.12 * has('stone_of_good_luck') +
    (hacks.includes('expanded_crit_18') ? 0.1 : 0);
  const bless = 1 + hero.blessings * 0.2;
  const promo = hero.level >= 3 ? 1.15 : 1;
  const starAtk = 1 + star('atk1', 0.1) + star('atk2', 0.1) + star('atk3', 0.15);
  const starHp = 1 + star('hp1', 0.1) + star('hp2', 0.15) + star('hp3', 0.2);

  return {
    maxHp: Math.round(hero.hp * (1 + hpPct) * bless * promo * starHp),
    atk: hero.atk * (1 + atkPct) * hero.ringMult * bless * promo * starAtk,
    atkSpd: Math.min(5, def.atkSpd * (1 + spdPct)),
    crit: Math.min(1, crit),
    // crit chance past 100% spills into crit damage
    critMult: def.critMult + 0.35 * t('lucky_d20') + 0.4 * has('d20_amulet') + Math.max(0, crit - 1),
    range: def.range + (melee ? 0 : 30 * t('sharpshooter')),
    speed: def.speed,
    regen: hero.regen,
    manaRate: 1 + hero.mana,
    vamp: Math.min(0.5, 0.12 * t('vampiric_fangs') + 0.08 * has('ring_of_vampirism')),
    dr: Math.min(
      0.65,
      0.12 * t('iron_will') +
        0.08 * t('sentinel_shield') +
        0.15 * has('cloak_of_protection') +
        0.08 * has('dragon_scale_talisman')
    ),
  };
}
