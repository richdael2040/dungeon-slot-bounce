export type HeroClassId =
  | 'fighter'
  | 'ranger'
  | 'wizard'
  | 'rogue'
  | 'cleric'
  | 'barbarian'
  | 'bard'
  | 'dragon';

/** On the reels, 'dragon' is the rainbow d20: a wild symbol. A pure-wild line awakens the dragon. */
export type SlotSymbol = HeroClassId;

export type HeroGrade = 'apprentice' | 'regular' | 'elite' | 'veteran' | 'legendary';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type Rng = () => number;

export interface HeroClassDef {
  id: HeroClassId;
  nameKo: string;
  promotedNameKo: string;
  roleKo: string;
  color: string;
  attackType: 'melee' | 'arrow' | 'fireball' | 'holy' | 'note' | 'breath';
  rank: 0 | 1 | 2; // 0 = front line, 2 = back line
  baseHp: number;
  baseAtk: number;
  atkSpd: number;
  crit: number;
  critMult: number;
  range: number;
  speed: number;
  skillKo: string;
  skillDescKo: string;
  bumpKo: string;
  slotWeight: number;
}

/** Jobs reached by combining two different classes at the trainer. */
export type AdvancedId =
  | 'eldritch_knight'
  | 'crusader'
  | 'arcane_archer'
  | 'shadow_dancer'
  | 'arcane_trickster'
  | 'champion'
  | 'zealot'
  | 'sword_dancer'
  | 'oracle'
  | 'mystic';

export interface AdvancedDef {
  id: AdvancedId;
  nameKo: string;
  main: HeroClassId;
  partner: HeroClassId;
  color: string;
  traits: [TraitId, TraitId];
  swap: Record<string, string>;
}

/** Nodes of the permanent star tree. */
export type StarId =
  | 'atk1' | 'atk2' | 'atk3' | 'hp1' | 'hp2' | 'hp3' | 'noble' | 'mentor'
  | 'card4' | 'cardrare'
  | 'purse' | 'recruit' | 'cheap' | 'luck' | 'rainbow'
  | 'padplus' | 'coins' | 'room1' | 'room2' | 'legacy'
  | 'sale' | 'stock4' | 'gift' | 'smith'
  | 'hack4' | 'hack0'
  | 'heart' | 'comfort' | 'mend';

export interface StarDef {
  id: StarId;
  cat: 'hero' | 'card' | 'summon' | 'table' | 'hack' | 'shop' | 'util';
  nameKo: string;
  descKo: string;
  cost: number;
  req: StarId | null;
  col: number;
  row: number;
}

export interface GridCoord {
  row: number;
  col: number;
}

export interface PatternDef {
  id: string;
  nameKo: string;
  kind: 'row' | 'col' | 'diag';
  cells: GridCoord[];
}

export interface PatternMatch {
  pattern: PatternDef;
  symbol: HeroClassId;
  levels: number[];
}

export interface QueuedOrb {
  id: string;
  classId: HeroClassId;
  level: number;
  grade: HeroGrade;
}

export interface SpinResult {
  grid: SlotSymbol[][];
  matches: PatternMatch[];
  orbs: QueuedOrb[];
  /** d20 rolled by the DM when no pattern landed. */
  pityRoll?: number;
  captionKo: string;
}

export type TraitId =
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

export interface TraitDef {
  id: TraitId;
  nameKo: string;
  triggerKo: string;
  rarity: Rarity;
  descKo: string;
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

export interface HackDef {
  id: HackId;
  nameKo: string;
  rarity: Rarity;
  descKo: string;
}

export interface CharmDef {
  id: CharmId;
  nameKo: string;
  rarity: Rarity;
  cost: number;
  /** Effect text at charm level `n`. */
  desc: (n: number) => string;
}

/** The additive numbers an orb carries. Merging two orbs simply sums them. */
export interface HeroStats {
  hp: number;
  atk: number;
  spd: number; // +attack speed ratio
  crit: number; // +crit chance
  regen: number; // hp per second
  mana: number; // +mana regen ratio
}

export interface Hero extends HeroStats {
  id: string;
  classId: HeroClassId;
  level: number;
  grade: HeroGrade;
  /** Set once the hero has gone through a promotion recipe. */
  adv?: AdvancedId;
  /** ATK the orb was born with: atk - birthAtk is the "+N" shown on the field. */
  birthAtk: number;
  blessings: number;
  traits: TraitId[];
  // billiard table state
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  ringMult: number;
  padsHit: string[];
  ringRolled: boolean;
  glow: number;
  flash: number;
}

export type PadType = 'atk' | 'hp' | 'spd' | 'crit' | 'mana';

export interface WallPad {
  id: string;
  type: PadType;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  flash: number;
}

export interface TableCoin {
  x: number;
  y: number;
  taken: boolean;
}

export interface BossStatue {
  enemyId: EnemyTypeId;
  x: number;
  y: number;
  r: number;
  hits: number;
  flash: number;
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
  hp: number;
  atk: number;
  speed: number;
  range: number;
  atkSpd: number;
  r: number;
  color: string;
  gold: number;
  boss?: boolean;
  undead?: boolean;
  flying?: boolean;
}

export interface RegionDef {
  id: number;
  nameKo: string;
  themeColor: string;
  sky: [string, string];
  hill: string;
  ground: [string, string];
  tuft: string;
  waveStart: number;
  waveEnd: number;
  bossTypeId: EnemyTypeId;
}

export interface WaveDef {
  wave: number;
  titleKo: string;
  boss: boolean;
  packs: [EnemyTypeId, number][][];
  clearGold: number;
}

export interface MergeSummary {
  a: HeroStats;
  b: HeroStats;
  total: HeroStats;
}

export interface PendingMerge {
  heroId: string;
  classId: HeroClassId;
  adv?: AdvancedId;
  prevLevel: number;
  newLevel: number;
  gradeA: HeroGrade;
  gradeB: HeroGrade;
  grade: HeroGrade;
  summary: MergeSummary;
  options: TraitDef[];
}

export interface ReportEntry {
  heroId: string;
  classId: HeroClassId;
  adv?: AdvancedId;
  level: number;
  grade: HeroGrade;
  bonusAtk: number;
  damage: number;
  healing: number;
  alive: boolean;
}

export interface FightReport {
  wave: number;
  won: boolean;
  damage: number;
  healing: number;
  gold: number;
  entries: ReportEntry[];
}

export interface Particle {
  kind: 'spark' | 'ring' | 'puff' | 'flame' | 'star' | 'slash';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}
