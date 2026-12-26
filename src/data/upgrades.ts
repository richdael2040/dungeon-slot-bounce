import { CharmDef, CharmId, HackDef, HackId, Rarity, Rng, TraitDef, TraitId } from '../types/game';

export const RARITY: Record<Rarity, { nameKo: string; color: string; weight: number }> = {
  common: { nameKo: '일반', color: '#a7afc2', weight: 5 },
  rare: { nameKo: '희귀', color: '#4aa8ff', weight: 4 },
  epic: { nameKo: '신화', color: '#c678ff', weight: 2 },
  legendary: { nameKo: '전설', color: '#ffb02e', weight: 1 },
};

const T = (id: TraitId, nameKo: string, triggerKo: string, rarity: Rarity, descKo: string): [TraitId, TraitDef] => [
  id,
  { id, nameKo, triggerKo, rarity, descKo },
];

export const TRAITS = Object.fromEntries([
  T('great_weapon_master', '거대 무기 달인', '항상', 'rare', '공격력 +40%, 공격 속도 -8%'),
  T('sharpshooter', '명사수', '항상', 'rare', '공격력 +20%, 치명타 +10%, 원거리 사거리 증가'),
  T('alert_initiative', '선제권', '항상', 'common', '공격 속도 +30%'),
  T('iron_will', '강철의 의지', '항상', 'common', '최대 체력 +40%, 받는 피해 -12%'),
  T('lucky_d20', '운명의 d20', '항상', 'epic', '치명타 +15%, 치명타 피해 +35%'),
  T('dragon_heart', '용의 심장', '항상', 'legendary', '공격력 +28%, 체력 +30%, 공격 속도 +15%'),
  T('sentinel_shield', '파수꾼의 방벽', '전투 시작', 'common', '체력 +25%, 최대 체력 30%의 보호막'),
  T('vampiric_fangs', '흡혈의 송곳니', '적중 시', 'common', '입힌 피해의 12%만큼 회복'),
  T('frost_bite', '서리 광선', '적중 시', 'common', '2.5초 동안 적을 40% 느리게'),
  T('venom_blade', '맹독 칼날', '적중 시', 'common', '최대 6번 쌓이는 독 (중첩당 초당 공격력 8%)'),
  T('chain_lightning', '연쇄 번개', '적중 시', 'epic', '30% 확률로 적 3명에게 공격력 60% 번개'),
  T('assassins_mark', '암살자의 표식', '적중 시', 'rare', '4초 동안 대상이 받는 모든 피해 +25%'),
  T('twin_spell', '이중 시전', '공격 시', 'epic', '40% 확률로 한 번 더 공격'),
  T('contagious_inspiration', '전염성 영감', '공격 시', 'rare', '25% 확률로 가까운 아군 2명을 3초간 고무'),
  T('ricochet_shot', '도탄', '적중 시', 'rare', '원거리: 적 2명에게 튕김 / 근접: 옆의 적도 50% 피해'),
  T('fireball_mastery', '화염 숙련', '치명타 시', 'rare', '주변에 공격력 70% 폭발 + 3초 화상'),
  T('arcane_echo', '비전 메아리', '스킬 시', 'epic', '스킬을 쓴 뒤 마나 45% 환급'),
  T('divine_smite', '신성한 강타', '3타마다', 'epic', '주변 적에게 공격력 140% 신성 폭발'),
  T('executioner', '처형자', '체력 40% 이하', 'rare', '약해진 적에게 피해 +55%'),
  T('giant_slayer', '거인 학살자', '보스', 'rare', '보스와 정예에게 피해 +45%'),
  T('thorn_mail', '가시 갑옷', '맞을 때', 'common', '공격력의 60%로 반격'),
  T('berserker_rage', '광전사의 분노', '체력 낮을수록', 'rare', '공격력 +15%, 잃은 체력만큼 최대 +60%'),
  T('holy_nova', '성광 폭발', '처치 시', 'rare', '가까운 아군 체력 8% 회복'),
  T('bloodlust', '피의 갈증', '처치 시', 'epic', '처치할 때마다 공격력 영구 +1 (레벨당)'),
]) as Record<TraitId, TraitDef>;

export function rollTraits(owned: TraitId[], n = 3, rng: Rng = Math.random, commonWeight = RARITY.common.weight): TraitDef[] {
  const pool = Object.values(TRAITS).filter((t) => owned.filter((o) => o === t.id).length < 2);
  return weightedSample(pool, n, rng, commonWeight);
}

export function weightedSample<X extends { rarity: Rarity }>(source: X[], n: number, rng: Rng, commonWeight = RARITY.common.weight): X[] {
  const weight = (x: X) => (x.rarity === 'common' ? commonWeight : RARITY[x.rarity].weight);
  const pool = [...source];
  const out: X[] = [];
  while (out.length < n && pool.length) {
    let r = rng() * pool.reduce((s, x) => s + weight(x), 0);
    let i = 0;
    while (i < pool.length - 1 && (r -= weight(pool[i])) > 0) i++;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

const H = (id: HackId, nameKo: string, rarity: Rarity, descKo: string): [HackId, HackDef] => [
  id,
  { id, nameKo, rarity, descKo },
];

export const HACKS = Object.fromEntries([
  H('loaded_dice_fighter', '납 주사위: 파이터', 'common', '슬롯에 파이터가 2배로 나옵니다.'),
  H('loaded_dice_wizard', '납 주사위: 위저드', 'common', '슬롯에 위저드가 2배로 나옵니다.'),
  H('loaded_dice_ranger', '납 주사위: 레인저', 'common', '슬롯에 레인저가 2배로 나옵니다.'),
  H('loaded_dice_rogue', '납 주사위: 로그', 'common', '슬롯에 로그가 2배로 나옵니다.'),
  H('dragon_magnet', '무지개 자석', 'legendary', '무지개 d20이 2배로 나옵니다.'),
  H('super_elastic', '슬라임 쿠션', 'rare', '오브가 훨씬 오래 튕깁니다.'),
  H('bullseye_triple', '황금 과녁', 'epic', '과녁 한가운데 배율이 x2.5에서 x3.5로.'),
  H('sacrifice_refund', '영혼 환급', 'rare', '웨이브마다 첫 희생은 Lv.1 오브와 15골드로 돌아옵니다.'),
  H('expanded_crit_18', '챔피언의 주사위', 'epic', 'd20이 18 이상이면 대성공. 모든 용사 치명타 +10%.'),
  H('free_first_reroll', '단골 손님', 'rare', '웨이브마다 첫 소환이 공짜.'),
  H('pad_overcharge', '발판 과충전', 'epic', '능력치 발판 효과 1.6배.'),
  H('twin_launch', '거울 발사대', 'legendary', '웨이브마다 첫 발사 때 Lv.1 분신이 함께 나갑니다.'),
]) as Record<HackId, HackDef>;

export const MAX_HACKS = 5;

const C = (id: CharmId, nameKo: string, rarity: Rarity, cost: number, desc: CharmDef['desc']): [CharmId, CharmDef] => [
  id,
  { id, nameKo, rarity, cost, desc },
];

export const CHARMS = Object.fromEntries([
  C('bag_of_holding', '무한의 가방', 'common', 60, (n) => `용사 자리 +${n + 1}, 웨이브 승리 때 ${20 * n}골드 추가.`),
  C('stone_of_good_luck', '행운의 돌', 'common', 60, (n) => `모든 용사 치명타 +${12 * n}%.`),
  C('cloak_of_protection', '보호의 망토', 'common', 65, (n) => `모든 용사가 받는 피해 -${15 * n}%.`),
  C('ring_of_vampirism', '흡혈의 반지', 'rare', 80, (n) => `모든 용사가 입힌 피해의 ${8 * n}%를 회복.`),
  C('belt_of_giant_strength', '거인의 허리띠', 'rare', 90, (n) => `근접 용사 공격력 +${35 * n}%.`),
  C('boots_of_haste', '신속의 장화', 'rare', 85, (n) => `모든 용사 공격 속도 +${20 * n}%.`),
  C('wand_of_lightning', '번개 막대', 'rare', 90, (n) => `5초마다 체력이 높은 적 ${2 + n}명에게 낙뢰${n > 1 ? ` (피해 ${n}배)` : ''}.`),
  C('scroll_of_frost', '서리 폭풍 주문서', 'rare', 75, (n) => `6초마다 모든 적을 ${1.5 + n}초 동안 느리게.`),
  C('d20_amulet', 'd20 목걸이', 'rare', 80, (n) => `모든 용사 치명타 피해 +${40 * n}%.`),
  C('crown_of_greed', '탐욕의 왕관', 'rare', 70, (n) => `당구판 동전 +${2 * n}개, 처치 골드 +${35 * n}%.`),
  C('necklace_of_fireballs', '화염구 목걸이', 'epic', 110, (n) => `4초마다 적 무리에 화염구${n > 1 ? ` (피해 ${n}배)` : ''}.`),
  C('bards_golden_lute', '황금 류트', 'epic', 110, (n) => `부딪힐 때 나눠 주는 특기가 ${n + 1}배.`),
  C('dragon_scale_talisman', '용비늘 부적', 'epic', 115, (n) => `공격력 +${15 * n}%, 받는 피해 -${8 * n}%.`),
  C('periapt_of_revival', '부활의 목걸이', 'epic', 120, (n) => `용사가 처음 쓰러지면 체력 ${Math.min(100, 25 + 25 * n)}%로 부활.`),
]) as Record<CharmId, CharmDef>;

export const MAX_CHARMS = 6;
export const MAX_CHARM_LV = 3;
export const sellPrice = (id: CharmId, lv = 1) => Math.floor((CHARMS[id].cost * lv) / 2);
