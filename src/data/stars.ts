import { StarDef, StarId } from '../types/game';

export const STAR_CATS: Record<StarDef['cat'], { nameKo: string; color: string }> = {
  hero: { nameKo: '용사', color: '#ffd23f' },
  card: { nameKo: '카드', color: '#c98bff' },
  summon: { nameKo: '소환', color: '#5fb0ff' },
  table: { nameKo: '당구판', color: '#6be3a0' },
  hack: { nameKo: '해킹', color: '#ff7ab0' },
  shop: { nameKo: '상인', color: '#ff9f4a' },
  util: { nameKo: '생존', color: '#dfe4f2' },
};

const N = (
  id: StarId,
  cat: StarDef['cat'],
  col: number,
  row: number,
  cost: number,
  req: StarId | null,
  nameKo: string,
  descKo: string
): [StarId, StarDef] => [id, { id, cat, col, row, cost, req, nameKo, descKo }];

/** Permanent upgrades. (col, row) is the spot on an 11x11 sky with the root star in the middle (5, 5). */
export const STARS = Object.fromEntries([
  N('atk1', 'hero', 4, 4, 2, null, '단련 I', '모든 용사 공격력 +10%'),
  N('atk2', 'hero', 3, 3, 5, 'atk1', '단련 II', '모든 용사 공격력 +10% 더'),
  N('atk3', 'hero', 2, 2, 10, 'atk2', '단련 III', '모든 용사 공격력 +15% 더'),
  N('hp1', 'hero', 2, 4, 2, 'atk1', '강골 I', '모든 용사 체력 +10%'),
  N('hp2', 'hero', 1, 3, 5, 'hp1', '강골 II', '모든 용사 체력 +15% 더'),
  N('hp3', 'hero', 0, 2, 10, 'hp2', '강골 III', '모든 용사 체력 +20% 더'),
  N('noble', 'hero', 3, 1, 6, 'atk2', '명문가', '견습 등급 용사가 더는 나오지 않습니다.'),
  N('mentor', 'hero', 1, 1, 6, 'atk3', '전직 스승', '전직 비용이 절반이 됩니다.'),

  N('card4', 'card', 5, 3, 6, null, '넓은 견문', '합체할 때 특성 카드를 4장 봅니다.'),
  N('cardrare', 'card', 5, 1, 8, 'card4', '좋은 손패', '일반 특성이 절반만 나옵니다.'),

  N('purse', 'summon', 6, 4, 2, null, '두둑한 지갑', '골드 60을 더 갖고 출발합니다.'),
  N('recruit', 'summon', 7, 3, 4, 'purse', '선발대', 'Lv.2 용사 한 명과 함께 출발합니다.'),
  N('cheap', 'summon', 9, 3, 8, 'recruit', '단체 할인', '소환값이 30이 아니라 25씩 오릅니다.'),
  N('luck', 'summon', 7, 1, 4, 'recruit', 'DM의 편애', '꽝일 때 굴리는 d20에 +3.'),
  N('rainbow', 'summon', 9, 1, 10, 'luck', '무지개 계절', '무지개 d20이 1.5배로 나옵니다.'),

  N('padplus', 'table', 7, 5, 3, null, '벼린 벽', '벽의 능력치 바 효과 +25%.'),
  N('coins', 'table', 8, 4, 3, 'padplus', '흘린 동전', '당구판 동전 +2개.'),
  N('room1', 'table', 9, 5, 6, 'padplus', '넓은 자리 I', '용사 자리 +1.'),
  N('room2', 'table', 10, 4, 12, 'room1', '넓은 자리 II', '용사 자리 +1 더.'),
  N('legacy', 'table', 9, 7, 6, 'room1', '계승', '희생한 용사의 공격력과 체력 절반을 남은 용사들이 나눠 갖습니다.'),

  N('sale', 'shop', 5, 7, 3, null, '흥정', '부적 구입과 강화가 15% 싸집니다.'),
  N('stock4', 'shop', 6, 8, 4, 'sale', '큰 좌판', '상인이 부적을 4개 진열합니다.'),
  N('gift', 'shop', 4, 8, 6, 'sale', '개업 선물', '일반 부적 하나를 갖고 출발합니다.'),
  N('smith', 'shop', 5, 9, 12, 'sale', '명장의 망치', '부적을 Lv.4까지 강화할 수 있습니다.'),

  N('hack4', 'hack', 3, 5, 4, null, '뒷문', '해킹 카드를 4장 봅니다.'),
  N('hack0', 'hack', 1, 5, 10, 'hack4', '선제 해킹', '해킹 하나를 고르고 출발합니다.'),

  N('heart', 'util', 3, 7, 5, null, '네 번째 하트', '최대 하트 +1.'),
  N('comfort', 'util', 1, 7, 3, 'heart', '넉넉한 위로금', '졌을 때 받는 골드가 2배.'),
  N('mend', 'util', 2, 9, 8, 'heart', '승리의 축배', '보스를 잡을 때마다 하트 +1.'),
]) as Record<StarId, StarDef>;

export const STAR_LIST: StarDef[] = Object.values(STARS);

/** Stars paid for clearing a wave: bosses are worth three. */
export const starsForWave = (wave: number) => (wave % 5 === 0 ? 3 : 1);
