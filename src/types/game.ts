export type HeroClassId =
  | 'fighter'
  | 'ranger'
  | 'wizard'
  | 'rogue'
  | 'cleric'
  | 'barbarian'
  | 'bard'
  | 'dragon';

export type SlotSymbol = HeroClassId;

export type GamePhase =
  | 'TITLE'
  | 'SUMMON'
  | 'BOUNCE'
  | 'BATTLE'
  | 'SHOP'
  | 'VICTORY'
  | 'GAMEOVER';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface HeroClassDef {
  id: HeroClassId;
  nameKo: string;
  nameEn: string;
  roleKo: string;
  color: string;
  accentColor: string;
  glowColor: string;
  attackType: 'melee' | 'ranged' | 'aoe' | 'heal' | 'buff' | 'breath';
  baseHp: number;
  baseAtk: number;
  baseAtkSpd: number; // attacks per second
  baseCrit: number; // 0..1
  baseCritMult: number;
  range: number; // px
  moveSpeed: number; // px/s in battle
  aoeRadius?: number;
  bumpBuffNameKo: string;
  bumpBuffDescKo: string;
  descKo: string;
  slotWeight: number;
}

export interface GridCoord {
  row: number;
  col: number;
}

export interface PaylineDef {
  id: string;
  nameKo: string;
  cells: GridCoord[];
  color: string;
  kind: 'line5' | 'line3';
}

export interface PaylineMatch {
  paylineId: string;
  paylineNameKo: string;
  symbol: HeroClassId;
  matchedCells: GridCoord[];
  matchCount: number;
  summonLevel: number;
  isDragonJackpot: boolean;
  color: string;
}

export interface QueuedHero {
  id: string;
  classId: HeroClassId;
  level: number;
  fromJackpot?: boolean;
}

export interface SlotSpinResult {
  grid: SlotSymbol[][]; // 3 rows x 5 cols
  matches: PaylineMatch[];
  summonedHeroes: QueuedHero[];
  bonusGold: number;
  pityD20Roll?: number;
  dragonAwakened: boolean;
}

export type PadType = 'atk' | 'spd' | 'crit' | 'hp' | 'center_d20';

export interface TablePad {
  id: string;
  type: PadType;
  labelKo: string;
  subLabel: string;
  x: number;
  y: number;
  radius: number;
  color: string;
}

export interface TableBumper {
  id: string;
  x: number;
  y: number;
  radius: number;
  hitFlash: number;
}

export type FeatId =
  | 'great_weapon_master'
  | 'sharpshooter'
  | 'twin_spell'
  | 'chain_lightning'
  | 'vampiric_fangs'
  | 'alert_initiative'
  | 'fireball_mastery'
  | 'assassins_mark'
  | 'contagious_inspiration'
  | 'sentinel_shield'
  | 'frost_bite'
  | 'venom_blade'
  | 'executioner'
  | 'divine_smite'
  | 'berserker_rage'
  | 'lucky_d20'
  | 'arcane_echo'
  | 'thorn_mail'
  | 'giant_slayer'
  | 'holy_nova'
  | 'ricochet_shot'
  | 'bloodlust'
  | 'iron_will'
  | 'dragon_heart';

export interface FeatDef {
  id: FeatId;
  nameKo: string;
  nameEn: string;
  rarity: Rarity;
  descKo: string;
  icon: string;
}

export type HackId =
  | 'loaded_dice_fighter'
  | 'loaded_dice_wizard'
  | 'loaded_dice_ranger'
  | 'loaded_dice_rogue'
  | 'dragon_magnet'
  | 'super_elastic'
  | 'bullseye_triple'
  | 'sacrifice_refund'
  | 'expanded_crit_18'
  | 'free_first_reroll'
  | 'pad_overcharge'
  | 'twin_launch';

export interface HackDef {
  id: HackId;
  nameKo: string;
  nameEn: string;
  rarity: Rarity;
  cost: number;
  descKo: string;
  icon: string;
}

export type CharmId =
  | 'bag_of_holding'
  | 'necklace_of_fireballs'
  | 'stone_of_good_luck'
  | 'ring_of_vampirism'
  | 'belt_of_giant_strength'
  | 'bards_golden_lute'
  | 'periapt_of_revival'
  | 'boots_of_haste'
  | 'cloak_of_protection'
  | 'wand_of_lightning'
  | 'dragon_scale_talisman'
  | 'd20_amulet'
  | 'crown_of_greed'
  | 'scroll_of_frost';

export interface CharmDef {
  id: CharmId;
  nameKo: string;
  nameEn: string;
  rarity: Rarity;
  cost: number;
  descKo: string;
  icon: string;
}

export interface HeroEntity {
  id: string;
  classId: HeroClassId;
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  radius: number;
  // Persistent buffs accumulated across waves & bounces
  padAtkMult: number;
  padSpdMult: number;
  padCritAdd: number;
  padHpMult: number;
  centerMult: number; // 1 default, 2 on bullseye, 3 with hack
  d20Nat20Count: number;
  bumpCount: number;
  bumpSynergies: HeroClassId[];
  feats: FeatId[];
  triggeredPadsThisWave: string[];
  killAtkBonus: number;
  // Battle transient state
  hp: number;
  maxHp: number;
  shield: number;
  atkCooldown: number;
  alive: boolean;
  revivedThisWave: boolean;
  bardInspireTimer: number;
  hitFlash: number;
  attackFlash: number;
  mergeGlow: number;
  facingAngle: number;
  walkPhase: number;
  isMoving: boolean;
  formationX: number;
  formationY: number;
  totalDamageDealt: number;
}

export type EnemyTypeId =
  | 'goblin'
  | 'kobold'
  | 'hobgoblin'
  | 'orc'
  | 'skeleton'
  | 'ghoul'
  | 'mimic'
  | 'drow'
  | 'wight'
  | 'gargoyle'
  | 'mindflayer'
  | 'dragonborn'
  | 'wyvern'
  | 'fire_elemental'
  | 'boss_owlbear'
  | 'boss_beholder'
  | 'boss_lich'
  | 'boss_tiamat';

export interface EnemyDef {
  id: EnemyTypeId;
  nameKo: string;
  nameEn: string;
  hp: number;
  atk: number;
  speed: number; // px/s
  range: number;
  atkSpd: number;
  radius: number;
  color: string;
  accentColor: string;
  goldDrop: number;
  isBoss?: boolean;
  isUndead?: boolean;
  ranged?: boolean;
  specialCooldown?: number;
}

export interface EnemyEntity {
  id: string;
  typeId: EnemyTypeId;
  nameKo: string;
  isBoss: boolean;
  isUndead: boolean;
  ranged: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  range: number;
  atkSpd: number;
  atkCooldown: number;
  specialCooldown: number;
  goldDrop: number;
  color: string;
  accentColor: string;
  alive: boolean;
  hitFlash: number;
  slowTimer: number;
  burnTimer: number;
  burnDps: number;
  poisonStacks: number;
  poisonTimer: number;
  markedTimer: number;
  walkPhase: number;
  attackFlash: number;
}

export interface Projectile {
  id: string;
  fromHero: boolean;
  sourceId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetId?: string;
  damage: number;
  isCrit: boolean;
  color: string;
  radius: number;
  aoeRadius: number;
  kind: 'arrow' | 'fireball' | 'dagger' | 'holy' | 'note' | 'breath' | 'lightning' | 'enemy_bolt' | 'beholder_ray';
  pierceLeft: number;
  hitIds: string[];
  life: number;
  applySlow?: boolean;
  applyBurn?: number;
  applyPoison?: boolean;
  applyMark?: boolean;
  vampiricRatio?: number;
  undeadBonus?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'ring' | 'smoke' | 'flame' | 'star';
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  bold?: boolean;
}

export interface LightningArc {
  points: { x: number; y: number }[];
  color: string;
  life: number;
  maxLife: number;
}

export interface PendingMergeChoice {
  heroId: string;
  heroClassId: HeroClassId;
  newLevel: number;
  options: FeatDef[];
}

export interface D20Event {
  id: string;
  roll: number;
  titleKo: string;
  descKo: string;
  isNat20: boolean;
  isNat1: boolean;
}

export interface RegionDef {
  id: number;
  nameKo: string;
  nameEn: string;
  themeColor: string;
  bgTint: string;
  waveStart: number;
  waveEnd: number;
  bossNameKo: string;
}

export interface WaveSpawnEntry {
  typeId: EnemyTypeId;
  count: number;
  delayBetween: number;
  startDelay: number;
}

export interface WaveDef {
  wave: number;
  regionId: number;
  titleKo: string;
  isBossWave: boolean;
  spawns: WaveSpawnEntry[];
  clearGold: number;
}

export interface ComputedHeroStats {
  maxHp: number;
  atk: number;
  atkSpd: number;
  crit: number;
  critMult: number;
  range: number;
  vampiric: number;
  dmgReduction: number;
}

export interface ShopItem {
  kind: 'hack' | 'charm';
  id: HackId | CharmId;
  purchased: boolean;
}

export const TABLE_WIDTH = 720;
export const TABLE_HEIGHT = 540;
export const WALL_PAD = 30;
export const LAUNCHER_X = TABLE_WIDTH / 2;
export const LAUNCHER_Y = TABLE_HEIGHT - 62;
export const DEFENSE_LINE_Y = TABLE_HEIGHT - 36;
export const LANE_MIN_Y = 235;
export const LANE_MAX_Y = 468;
export const RETREAT_LINE_X = 16;
