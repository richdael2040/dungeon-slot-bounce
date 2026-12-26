import { CharmId, ComputedHeroStats, HackId, HeroClassDef, HeroClassId, HeroEntity } from '../types/game';

export const HERO_CLASSES: Record<HeroClassId, HeroClassDef> = {
  fighter: {
    id: 'fighter',
    nameKo: '파이터',
    nameEn: 'Fighter',
    roleKo: '전열 탱커 · 방패 강타',
    color: '#3b82f6',
    accentColor: '#93c5fd',
    glowColor: 'rgba(59, 130, 246, 0.55)',
    attackType: 'melee',
    baseHp: 210,
    baseAtk: 24,
    baseAtkSpd: 1.05,
    baseCrit: 0.12,
    baseCritMult: 1.85,
    range: 56,
    moveSpeed: 98,
    bumpBuffNameKo: '방패 연대',
    bumpBuffDescKo: '충돌 시 서로 최대 체력 +12% & 전투 보호막 부여',
    descKo: '단단한 중갑과 카이트 실드로 전선을 지키는 D&D 대표 전사입니다.',
    slotWeight: 18,
  },
  ranger: {
    id: 'ranger',
    nameKo: '레인저',
    nameEn: 'Ranger',
    roleKo: '장거리 연사 딜러',
    color: '#22c55e',
    accentColor: '#86efac',
    glowColor: 'rgba(34, 197, 94, 0.55)',
    attackType: 'ranged',
    baseHp: 120,
    baseAtk: 22,
    baseAtkSpd: 1.45,
    baseCrit: 0.18,
    baseCritMult: 2.0,
    range: 310,
    moveSpeed: 88,
    bumpBuffNameKo: '사냥꾼의 조준',
    bumpBuffDescKo: '충돌 시 서로 공격 속도 +10% · 사거리 증가',
    descKo: '긴 사거리와 빠른 활시위로 몰려오는 몬스터를 정밀 저격합니다.',
    slotWeight: 18,
  },
  wizard: {
    id: 'wizard',
    nameKo: '위저드',
    nameEn: 'Wizard',
    roleKo: '광역 파이어볼 마법사',
    color: '#a855f7',
    accentColor: '#e9d5ff',
    glowColor: 'rgba(168, 85, 247, 0.6)',
    attackType: 'aoe',
    baseHp: 105,
    baseAtk: 31,
    baseAtkSpd: 0.82,
    baseCrit: 0.14,
    baseCritMult: 2.0,
    range: 280,
    moveSpeed: 76,
    aoeRadius: 68,
    bumpBuffNameKo: '비전 공명',
    bumpBuffDescKo: '충돌 시 서로 공격력 +12% 비전 증폭',
    descKo: '폭발적인 파이어볼로 뭉쳐 있는 고블린과 언데드 무리를 쓸어버립니다.',
    slotWeight: 16,
  },
  rogue: {
    id: 'rogue',
    nameKo: '로그',
    nameEn: 'Rogue',
    roleKo: '고속 암살 · 치명타',
    color: '#f59e0b',
    accentColor: '#fde68a',
    glowColor: 'rgba(245, 158, 11, 0.55)',
    attackType: 'melee',
    baseHp: 125,
    baseAtk: 27,
    baseAtkSpd: 1.55,
    baseCrit: 0.34,
    baseCritMult: 2.35,
    range: 68,
    moveSpeed: 132,
    bumpBuffNameKo: '급소 간파',
    bumpBuffDescKo: '충돌 시 서로 치명타 확률 +9% 부여',
    descKo: '그림자처럼 파고들어 치명적인 급소 일격(Sneak Attack)을 꽂습니다.',
    slotWeight: 16,
  },
  cleric: {
    id: 'cleric',
    nameKo: '클레릭',
    nameEn: 'Cleric',
    roleKo: '치유 · 언데드 특효',
    color: '#eab308',
    accentColor: '#fef9c3',
    glowColor: 'rgba(234, 179, 8, 0.6)',
    attackType: 'heal',
    baseHp: 165,
    baseAtk: 20,
    baseAtkSpd: 1.0,
    baseCrit: 0.12,
    baseCritMult: 1.8,
    range: 250,
    moveSpeed: 84,
    bumpBuffNameKo: '성스러운 축복',
    bumpBuffDescKo: '충돌 시 서로 체력 +15% · 피해 감소 부여',
    descKo: '신성 광선으로 언데드에게 1.5배 피해를 주고 부상당한 아군을 치유합니다.',
    slotWeight: 14,
  },
  barbarian: {
    id: 'barbarian',
    nameKo: '바바리안',
    nameEn: 'Barbarian',
    roleKo: '광폭화 회전 베기',
    color: '#ef4444',
    accentColor: '#fca5a5',
    glowColor: 'rgba(239, 68, 68, 0.6)',
    attackType: 'melee',
    baseHp: 195,
    baseAtk: 34,
    baseAtkSpd: 0.92,
    baseCrit: 0.18,
    baseCritMult: 2.1,
    range: 64,
    moveSpeed: 108,
    aoeRadius: 62,
    bumpBuffNameKo: '광전사의 함성',
    bumpBuffDescKo: '충돌 시 서로 공격력 +15% 폭발',
    descKo: '거대 도끼로 주변 적 전체를 휩쓸고 강하게 밀쳐내는 광전사입니다.',
    slotWeight: 14,
  },
  bard: {
    id: 'bard',
    nameKo: '바드',
    nameEn: 'Bard',
    roleKo: '음유시인 시너지 버퍼',
    color: '#ec4899',
    accentColor: '#fbcfe8',
    glowColor: 'rgba(236, 72, 153, 0.6)',
    attackType: 'buff',
    baseHp: 135,
    baseAtk: 17,
    baseAtkSpd: 1.2,
    baseCrit: 0.16,
    baseCritMult: 1.9,
    range: 265,
    moveSpeed: 94,
    bumpBuffNameKo: '바드의 영감',
    bumpBuffDescKo: '충돌 시 서로 공격력 +10% · 공속 +10% · 치명타 +6%',
    descKo: '음파 공격과 함께 주변 아군에게 바드의 영감을 불어넣는 시너지 핵심입니다.',
    slotWeight: 13,
  },
  dragon: {
    id: 'dragon',
    nameKo: '고대 홍룡',
    nameEn: 'Red Dragon',
    roleKo: '전설 와일드 · 화염 브레스',
    color: '#ff4d2e',
    accentColor: '#ffd700',
    glowColor: 'rgba(255, 165, 0, 0.85)',
    attackType: 'breath',
    baseHp: 380,
    baseAtk: 64,
    baseAtkSpd: 0.95,
    baseCrit: 0.28,
    baseCritMult: 2.4,
    range: 380,
    moveSpeed: 96,
    aoeRadius: 105,
    bumpBuffNameKo: '용의 위압',
    bumpBuffDescKo: '충돌 시 서로 모든 스탯 +18% 각성!',
    descKo: '슬롯 와일드 심볼! 5칸 한 줄 완성 시 전장을 태우는 전설의 드래곤이 강림합니다.',
    slotWeight: 4,
  },
};

export const CORE_HERO_CLASSES: HeroClassId[] = [
  'fighter',
  'ranger',
  'wizard',
  'rogue',
  'cleric',
  'barbarian',
  'bard',
];

export const ALL_SLOT_SYMBOLS: HeroClassId[] = [
  ...CORE_HERO_CLASSES,
  'dragon',
];

export function heroRadiusForLevel(classId: HeroClassId, level: number): number {
  const base = classId === 'dragon' ? 27 : 20;
  return Math.min(34, base + (level - 1) * 2.6);
}

export function getEffectiveHeroStats(
  hero: HeroEntity,
  charms: CharmId[],
  hacks: HackId[]
): ComputedHeroStats {
  const def = HERO_CLASSES[hero.classId];
  // Level scaling: Lv1 = 1x, Lv2 = 1.9x, Lv3 = 3.2x, Lv4 = 5.0x, Lv5 = 7.4x...
  const lvlScale = 1 + (hero.level - 1) * 0.9 + Math.pow(Math.max(0, hero.level - 1), 1.55) * 0.32;
  const lvlHpScale = 1 + (hero.level - 1) * 0.78 + Math.pow(Math.max(0, hero.level - 1), 1.3) * 0.2;

  const luteMult = charms.includes('bards_golden_lute') ? 2 : 1;

  // Bump synergy bonuses accumulated from colliding with other classes
  let synAtk = 0;
  let synSpd = 0;
  let synCrit = 0;
  let synHp = 0;
  let synRange = 0;
  let synDr = 0;

  for (const s of hero.bumpSynergies) {
    switch (s) {
      case 'fighter':
        synHp += 0.12 * luteMult;
        synDr += 0.04 * luteMult;
        break;
      case 'ranger':
        synSpd += 0.1 * luteMult;
        synRange += 20;
        break;
      case 'wizard':
        synAtk += 0.12 * luteMult;
        break;
      case 'rogue':
        synCrit += 0.09 * luteMult;
        break;
      case 'cleric':
        synHp += 0.15 * luteMult;
        synDr += 0.05 * luteMult;
        break;
      case 'barbarian':
        synAtk += 0.15 * luteMult;
        break;
      case 'bard':
        synAtk += 0.1 * luteMult;
        synSpd += 0.1 * luteMult;
        synCrit += 0.06 * luteMult;
        break;
      case 'dragon':
        synAtk += 0.18 * luteMult;
        synSpd += 0.14 * luteMult;
        synHp += 0.18 * luteMult;
        synCrit += 0.08 * luteMult;
        break;
    }
  }

  // Feat stat modifiers
  let featAtk = 0;
  let featSpd = 0;
  let featCrit = 0;
  let featCritMult = 0;
  let featHp = 0;
  let featRange = 0;
  let featVamp = 0;
  let featDr = 0;

  for (const f of hero.feats) {
    if (f === 'great_weapon_master') {
      featAtk += 0.42;
      featSpd -= 0.08;
    } else if (f === 'sharpshooter') {
      featRange += 85;
      featAtk += 0.25;
      featCrit += 0.1;
    } else if (f === 'alert_initiative') {
      featSpd += 0.32;
    } else if (f === 'vampiric_fangs') {
      featVamp += 0.18;
    } else if (f === 'lucky_d20') {
      featCrit += 0.16;
      featCritMult += 0.35;
    } else if (f === 'iron_will') {
      featHp += 0.45;
      featDr += 0.14;
    } else if (f === 'dragon_heart') {
      featAtk += 0.28;
      featHp += 0.32;
      featSpd += 0.16;
    } else if (f === 'sentinel_shield') {
      featHp += 0.25;
      featDr += 0.08;
    } else if (f === 'berserker_rage') {
      featAtk += 0.18;
    }
  }

  // Charm global modifiers
  let charmAtk = 0;
  let charmSpd = 0;
  let charmCrit = 0;
  let charmVamp = 0;
  let charmDr = 0;

  if (charms.includes('stone_of_good_luck')) charmCrit += 0.12;
  if (charms.includes('ring_of_vampirism')) charmVamp += 0.1;
  if (charms.includes('belt_of_giant_strength') && def.attackType === 'melee') charmAtk += 0.38;
  if (charms.includes('boots_of_haste')) charmSpd += 0.22;
  if (charms.includes('cloak_of_protection')) charmDr += 0.15;
  if (charms.includes('dragon_scale_talisman')) {
    charmAtk += 0.15;
    charmDr += 0.08;
  }

  // Hack modifiers
  const critFloorBonus = hacks.includes('expanded_crit_18') ? 0.1 : 0;

  // Natural 20 blessings
  const nat20Mult = 1 + hero.d20Nat20Count * 0.25;

  // Center d20 bullseye multiplier (2x or 3x)
  const centerBonus = hero.centerMult;

  // Bard live battle aura
  const inspireAtk = hero.bardInspireTimer > 0 ? 0.22 : 0;
  const inspireSpd = hero.bardInspireTimer > 0 ? 0.25 : 0;

  const atk = Math.round(
    (def.baseAtk * lvlScale + hero.killAtkBonus) *
      hero.padAtkMult *
      centerBonus *
      nat20Mult *
      (1 + synAtk + featAtk + charmAtk + inspireAtk)
  );

  const maxHp = Math.round(
    def.baseHp *
      lvlHpScale *
      hero.padHpMult *
      (1 + (centerBonus - 1) * 0.65) *
      nat20Mult *
      (1 + synHp + featHp)
  );

  const atkSpd = Math.max(
    0.35,
    Math.min(
      5.5,
      def.baseAtkSpd *
        (1 + (hero.level - 1) * 0.09) *
        hero.padSpdMult *
        (1 + synSpd + featSpd + charmSpd + inspireSpd)
    )
  );

  const crit = Math.min(
    0.95,
    def.baseCrit + hero.padCritAdd + synCrit + featCrit + charmCrit + critFloorBonus
  );

  const critMult = def.baseCritMult + featCritMult + (charms.includes('d20_amulet') ? 0.4 : 0);
  const range = def.range + synRange + featRange;
  const vampiric = Math.min(0.65, featVamp + charmVamp);
  const dmgReduction = Math.min(0.6, synDr + featDr + charmDr);

  return {
    maxHp,
    atk,
    atkSpd,
    crit,
    critMult,
    range,
    vampiric,
    dmgReduction,
  };
}
