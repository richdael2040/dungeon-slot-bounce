import { EnemyDef, EnemyTypeId, RegionDef, WaveDef } from '../types/game';

export const REGIONS: RegionDef[] = [
  {
    id: 1,
    nameKo: '고블린 초원',
    themeColor: '#7ee081',
    sky: ['#5aa9ea', '#b9e6ff'],
    hill: '#3f9a4c',
    ground: ['#66c25f', '#4da64b'],
    tuft: '#8be077',
    waveStart: 1,
    waveEnd: 5,
    bossTypeId: 'boss_owlbear',
  },
  {
    id: 2,
    nameKo: '해골 사막',
    themeColor: '#ffc65c',
    sky: ['#f0a24c', '#ffe0a0'],
    hill: '#c98a3e',
    ground: ['#e9c57c', '#d4a95d'],
    tuft: '#a9793a',
    waveStart: 6,
    waveEnd: 10,
    bossTypeId: 'boss_beholder',
  },
  {
    id: 3,
    nameKo: '망자의 설원',
    themeColor: '#8fd8ff',
    sky: ['#37598c', '#a9d5f2'],
    hill: '#6f93b8',
    ground: ['#e6f0f8', '#c3d5e6'],
    tuft: '#9db7cf',
    waveStart: 11,
    waveEnd: 15,
    bossTypeId: 'boss_lich',
  },
  {
    id: 4,
    nameKo: '용의 화산',
    themeColor: '#ff7a5c',
    sky: ['#2a0d16', '#8f2a24'],
    hill: '#4a1a1e',
    ground: ['#5d3034', '#472127'],
    tuft: '#ff7a2f',
    waveStart: 16,
    waveEnd: 20,
    bossTypeId: 'boss_tiamat',
  },
];

export const ENDLESS_REGION: RegionDef = {
  id: 5,
  nameKo: '무한의 심연',
  themeColor: '#c9a0ff',
  sky: ['#0f0a24', '#3b2468'],
  hill: '#21143f',
  ground: ['#3c2c60', '#2b1f49'],
  tuft: '#8a63d8',
  waveStart: 21,
  waveEnd: Infinity,
  bossTypeId: 'boss_tiamat',
};

const E = (
  id: EnemyTypeId,
  nameKo: string,
  hp: number,
  atk: number,
  atkSpd: number,
  range: number,
  speed: number,
  r: number,
  gold: number,
  color: string,
  extra: Partial<EnemyDef> = {}
): [EnemyTypeId, EnemyDef] => [id, { id, nameKo, hp, atk, atkSpd, range, speed, r, gold, color, ...extra }];

export const ENEMIES = Object.fromEntries([
  E('goblin', '고블린', 85, 9, 1.0, 12, 21, 6, 3, '#a7e34b'),
  E('kobold', '코볼트', 70, 11, 0.8, 85, 20, 6, 3, '#fb8b24'),
  E('hobgoblin', '홉고블린', 210, 16, 0.95, 13, 18, 7, 5, '#e5383b'),
  E('orc', '오크', 330, 23, 0.8, 14, 17, 7, 6, '#5d8a1f'),
  E('skeleton', '스켈레톤', 560, 36, 1.0, 13, 20, 6, 5, '#e8dfc4', { undead: true }),
  E('ghoul', '구울', 820, 44, 1.2, 12, 25, 7, 6, '#5ee0f5', { undead: true }),
  E('mimic', '미믹', 2100, 60, 0.8, 14, 14, 8, 14, '#a4683a'),
  E('drow', '드로우 궁수', 760, 58, 0.95, 115, 20, 6, 7, '#a45cf0'),
  E('wight', '와이트', 4200, 150, 0.95, 14, 20, 7, 9, '#3f82f0', { undead: true }),
  E('gargoyle', '가고일', 6200, 170, 0.85, 14, 19, 8, 10, '#959cb0'),
  E('mindflayer', '마인드 플레이어', 4800, 215, 0.8, 120, 17, 7, 13, '#f56fb0'),
  E('dragonborn', '드래곤본', 15000, 370, 0.95, 14, 21, 8, 12, '#e5383b'),
  E('wyvern', '와이번', 14000, 420, 0.85, 90, 25, 10, 15, '#fb8b24', { flying: true }),
  E('fire_elemental', '화염 정령', 12000, 430, 1.1, 13, 26, 8, 13, '#ffd23f'),
  E('boss_owlbear', '폭군 오울베어', 3400, 62, 0.8, 22, 15, 15, 50, '#a4683a', { boss: true }),
  E('boss_beholder', '심연의 비홀더', 26000, 170, 0.85, 120, 12, 16, 75, '#a45cf0', { boss: true, flying: true }),
  E('boss_lich', '아크 리치', 105000, 480, 0.85, 125, 12, 14, 95, '#5ee0f5', { boss: true, undead: true }),
  E('boss_tiamat', '다섯 머리 티아맷', 420000, 1100, 0.9, 80, 12, 24, 180, '#e5383b', { boss: true }),
]) as Record<EnemyTypeId, EnemyDef>;

type Pack = [EnemyTypeId, number][];
const W = (titleKo: string, ...packs: Pack[]): { titleKo: string; packs: Pack[] } => ({ titleKo, packs });

const CAMPAIGN = [
  W('고블린 척후대', [['goblin', 3]], [['goblin', 3]]),
  W('코볼트 매복조', [['goblin', 4]], [['kobold', 3], ['goblin', 1]]),
  W('홉고블린 돌격대', [['goblin', 4], ['kobold', 1]], [['hobgoblin', 3], ['kobold', 2]]),
  W('오크 약탈단', [['hobgoblin', 2], ['goblin', 3]], [['orc', 3], ['kobold', 3]]),
  W('폭군 오울베어', [['goblin', 4], ['kobold', 2]], [['boss_owlbear', 1], ['hobgoblin', 2]]),

  W('사막의 망자들', [['skeleton', 4]], [['skeleton', 2], ['ghoul', 2]]),
  W('보물 상자의 함정', [['mimic', 1], ['skeleton', 3]], [['mimic', 1], ['drow', 3]]),
  W('구울 사냥떼', [['ghoul', 5]], [['ghoul', 3], ['drow', 3]]),
  W('미궁의 수호자', [['skeleton', 6]], [['mimic', 2], ['drow', 4]], [['ghoul', 3]]),
  W('심연의 비홀더', [['skeleton', 4], ['drow', 2]], [['boss_beholder', 1], ['ghoul', 4]]),

  W('얼어붙은 군단', [['skeleton', 6]], [['wight', 4]]),
  W('석상의 습격', [['gargoyle', 2], ['ghoul', 4]], [['gargoyle', 2], ['mindflayer', 2]]),
  W('정신 지배', [['wight', 4]], [['mindflayer', 4], ['wight', 2]]),
  W('죽음의 행진', [['wight', 4], ['ghoul', 4]], [['gargoyle', 3], ['mindflayer', 3]], [['wight', 3]]),
  W('아크 리치', [['wight', 3], ['skeleton', 5]], [['boss_lich', 1], ['gargoyle', 2], ['mindflayer', 2]]),

  W('용혈 전사단', [['dragonborn', 4]], [['dragonborn', 2], ['fire_elemental', 3]]),
  W('와이번 편대', [['wyvern', 3], ['fire_elemental', 2]], [['wyvern', 3], ['dragonborn', 3]]),
  W('용암의 파도', [['fire_elemental', 5]], [['dragonborn', 4], ['wyvern', 3]], [['fire_elemental', 4]]),
  W('티아맷 친위대', [['dragonborn', 5]], [['wyvern', 4], ['mindflayer', 4]], [['dragonborn', 4], ['fire_elemental', 3]]),
  W('다섯 머리 티아맷', [['dragonborn', 4], ['wyvern', 2]], [['boss_tiamat', 1], ['fire_elemental', 3], ['wyvern', 2]]),
];

export const CAMPAIGN_WAVES = CAMPAIGN.length;

export function getWaveDef(wave: number): WaveDef {
  const boss = wave % 5 === 0;
  if (wave <= CAMPAIGN_WAVES) {
    return { wave, boss, ...CAMPAIGN[wave - 1], clearGold: 62 + wave * 7 + (boss ? 30 : 0) };
  }
  const depth = wave - CAMPAIGN_WAVES;
  const bosses: EnemyTypeId[] = ['boss_owlbear', 'boss_beholder', 'boss_lich', 'boss_tiamat'];
  const n = Math.min(4, Math.floor(depth / 4));
  return {
    wave,
    boss,
    titleKo: boss ? '심연의 군주' : `심연 ${depth}층`,
    packs: [
      [['dragonborn', 4 + n], ['wyvern', 2]],
      boss ? [[bosses[(depth / 5 - 1) % 4], 1], ['fire_elemental', 3 + n]] : [['wyvern', 3 + n], ['mindflayer', 3]],
      [['fire_elemental', 3 + n], ['gargoyle', 3]],
    ],
    clearGold: 210 + depth * 6,
  };
}

export function getRegion(wave: number): RegionDef {
  return REGIONS.find((r) => wave >= r.waveStart && wave <= r.waveEnd) ?? ENDLESS_REGION;
}

/**
 * Per-wave enemy strength (HP and ATK), fitted against simulated parties: roughly the level where
 * an auto-launching player with random traits wins comfortably early and is pushed hard late.
 */
const WAVE_POWER = [
  0.65, 1.1, 1.4, 1.65, 1.4, 2.2, 2.0, 2.6, 2.9, 2.1, 4.4, 3.5, 3.4, 3.9, 2.7, 4.7, 3.7, 4.1, 4.2, 2.4,
];

/** Bosses returning in the abyss are levelled to Tiamat's tier. */
export function enemyScale(type: EnemyTypeId, wave: number): { hp: number; atk: number } {
  if (wave <= CAMPAIGN_WAVES) return { hp: WAVE_POWER[wave - 1], atk: WAVE_POWER[wave - 1] };
  const depth = wave - CAMPAIGN_WAVES;
  const def = ENEMIES[type];
  const hp = 8 * 1.22 ** depth;
  const atk = 7 * 1.17 ** depth;
  if (!def.boss) return { hp, atk };
  const tier = ENEMIES.boss_tiamat;
  return { hp: (hp * 0.55 * tier.hp) / def.hp, atk: (atk * 0.55 * tier.atk) / def.atk };
}

export interface EnemySlot {
  typeId: EnemyTypeId;
  pack: number;
  x: number;
  y: number;
}

/** Where each enemy stands, both in the camp preview and at the start of the fight (field units). */
export function enemyFormation(wave: number): EnemySlot[] {
  const def = getWaveDef(wave);
  const slots: EnemySlot[] = [];
  const total = def.packs.length;
  def.packs.forEach((pack, p) => {
    const units = pack.flatMap(([t, n]) => Array<EnemyTypeId>(n).fill(t));
    const bosses = units.filter((t) => ENEMIES[t].boss);
    const rest = units.filter((t) => !ENEMIES[t].boss).sort((a, b) => ENEMIES[a].range - ENEMIES[b].range);
    const x0 = 412 + p * (total === 3 ? 74 : 104);
    bosses.forEach((typeId) => slots.push({ typeId, pack: p, x: x0 + 24, y: 52 }));
    const colX = bosses.length ? x0 + 62 : x0;
    rest.forEach((typeId, i) => {
      const col = Math.floor(i / 4);
      const inCol = Math.min(4, rest.length - col * 4);
      const row = i % 4;
      const y = inCol === 1 ? 46 : 14 + (row * 68) / (inCol - 1) + (inCol === 2 ? 0 : 0);
      slots.push({ typeId, pack: p, x: colX + col * 26 + (row % 2) * 8, y });
    });
  });
  return slots;
}
