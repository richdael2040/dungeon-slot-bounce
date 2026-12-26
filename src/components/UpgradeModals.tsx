import React from 'react';
import { ALL_SLOT_SYMBOLS, HERO_CLASSES } from '../data/classes';
import { CHARMS, HACKS } from '../data/upgrades';
import { getRegionForWave, getWaveDef } from '../data/waves';
import {
  CharmId,
  FeatDef,
  HackId,
  PendingMergeChoice,
  Rarity,
  ShopItem,
} from '../types/game';
import { HeroIcon } from './HeroIcon';

const RARITY_LABEL: Record<Rarity, string> = {
  common: '일반',
  rare: '희귀',
  epic: '영웅',
  legendary: '전설',
};

interface FeatChoiceModalProps {
  choice: PendingMergeChoice;
  remainingCount: number;
  onSelect: (feat: FeatDef) => void;
}

export const FeatChoiceModal: React.FC<FeatChoiceModalProps> = ({
  choice,
  remainingCount,
  onSelect,
}) => {
  const cls = HERO_CLASSES[choice.heroClassId];
  return (
    <div className="modal-backdrop">
      <div className="modal-card feat-modal">
        <div className="modal-kicker">★ HERO MERGE · D&amp;D 피트 선택 ★</div>
        <div className="feat-hero-banner">
          <HeroIcon classId={choice.heroClassId} size={56} level={choice.newLevel} showBadge />
          <div>
            <h3>
              {cls.nameKo} <span className="gold-text">Lv.{choice.newLevel}</span> 합체 성공!
            </h3>
            <p>
              영웅이 강해졌습니다! 아래 D&amp;D 피트(패시브 특성) 3개 중 1개를 선택하세요.
              {remainingCount > 1 && <span className="sub-note"> (남은 선택 {remainingCount}회)</span>}
            </p>
          </div>
        </div>

        <div className="feat-cards">
          {choice.options.map((feat) => (
            <button
              key={feat.id}
              className={`feat-card rarity-${feat.rarity}`}
              onClick={() => onSelect(feat)}
            >
              <div className="feat-card-top">
                <span className="feat-emoji">{feat.icon}</span>
                <span className={`rarity-pill rarity-${feat.rarity}`}>{RARITY_LABEL[feat.rarity]}</span>
              </div>
              <div className="feat-name">{feat.nameKo}</div>
              <div className="feat-en">{feat.nameEn}</div>
              <p className="feat-desc">{feat.descKo}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface ShopModalProps {
  waveCleared: number;
  gold: number;
  items: ShopItem[];
  ownedHacks: HackId[];
  ownedCharms: CharmId[];
  refreshCost: number;
  onBuy: (item: ShopItem) => void;
  onRefresh: () => void;
  onNextWave: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  waveCleared,
  gold,
  items,
  ownedHacks,
  ownedCharms,
  refreshCost,
  onBuy,
  onRefresh,
  onNextWave,
}) => {
  const nextWave = waveCleared + 1;
  const nextDef = getWaveDef(nextWave);
  const nextRegion = getRegionForWave(nextWave);

  return (
    <div className="shop-panel">
      <div className="shop-header">
        <div>
          <span className="phase-kicker">WAVE {waveCleared} VICTORY · TAVERN SHOP</span>
          <h2>🍺 여관 비밀 상점 — DM 핵 &amp; 매직 참</h2>
          <p className="shop-subtitle">
            다음 웨이브: <strong style={{ color: nextRegion.themeColor }}>Wave {nextWave} · {nextDef.titleKo}</strong>
            {nextDef.isBossWave && <span className="boss-warn"> ⚠️ 보스전 예고!</span>}
          </p>
        </div>
        <div className="shop-gold-box">
          <span className="gold-label">보유 골드</span>
          <span className="gold-value">🪙 {gold}G</span>
        </div>
      </div>

      <div className="shop-grid">
        {items.map((item) => {
          const isHack = item.kind === 'hack';
          const def = isHack ? HACKS[item.id as HackId] : CHARMS[item.id as CharmId];
          const alreadyOwned = isHack
            ? ownedHacks.includes(item.id as HackId)
            : ownedCharms.includes(item.id as CharmId);
          const disabled = item.purchased || alreadyOwned || gold < def.cost;

          return (
            <div key={`${item.kind}-${item.id}`} className={`shop-card rarity-${def.rarity} ${item.purchased ? 'sold' : ''}`}>
              <div className="shop-card-head">
                <span className="shop-kind-badge">{isHack ? '🎲 DM 핵 (규칙 변형)' : '💍 매직 참 (유물)'}</span>
                <span className={`rarity-pill rarity-${def.rarity}`}>{RARITY_LABEL[def.rarity]}</span>
              </div>
              <div className="shop-card-title">
                <span className="shop-icon">{def.icon}</span>
                <div>
                  <div className="shop-name">{def.nameKo}</div>
                  <div className="shop-en">{def.nameEn}</div>
                </div>
              </div>
              <p className="shop-desc">{def.descKo}</p>
              <button
                className="btn-buy"
                disabled={disabled}
                onClick={() => onBuy(item)}
              >
                {item.purchased || alreadyOwned ? '보유 완료' : `🪙 ${def.cost}G 구매`}
              </button>
            </div>
          );
        })}
      </div>

      <div className="shop-footer">
        <button
          className="btn-secondary"
          disabled={gold < refreshCost}
          onClick={onRefresh}
        >
          🔄 상품 새로고침 ({refreshCost}G)
        </button>
        <button className="btn-emerald proceed-btn" onClick={onNextWave}>
          🎰 Wave {nextWave} 소환 슬롯으로 이동 →
        </button>
      </div>
    </div>
  );
};

interface CodexModalProps {
  onClose: () => void;
}

export const CodexModal: React.FC<CodexModalProps> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card codex-modal" onClick={(e) => e.stopPropagation()}>
        <div className="codex-head">
          <div>
            <div className="modal-kicker">ADVENTURER&apos;S HANDBOOK</div>
            <h3>📖 던전 슬롯 바운스 공략 도감</h3>
          </div>
          <button className="btn-icon" onClick={onClose}>✕</button>
        </div>

        <div className="codex-steps">
          <div className="codex-step">
            <strong>1. 🎰 5×3 슬롯 소환</strong>
            <p>29가지 패턴으로 영웅 소환! 4연속은 Lv.2, 5연속은 Lv.3, 🐉 드래곤 와일드 한 줄 완성 시 전설의 고대 홍룡 각성!</p>
          </div>
          <div className="codex-step">
            <strong>2. 🎯 당겨 쏘고 튕기기 (Bump)</strong>
            <p>다른 영웅끼리 부딪히면 고유 특기 버프를 서로 공유! 테이블의 ATK·SPD·HP·CRIT 패드와 중앙 d20(×2 배율)을 노리세요.</p>
          </div>
          <div className="codex-step">
            <strong>3. ★ 충돌 합체 &amp; 희생 폭발</strong>
            <p>같은 클래스 + 같은 레벨끼리 부딪히면 합체(Lv+1 + D&amp;D 피트 3택1)! 테이블 영웅을 클릭해 <strong>희생 폭발</strong>을 쓰면 전체 오브를 강하게 튕겨 연쇄 합체를 유도할 수 있습니다.</p>
          </div>
          <div className="codex-step">
            <strong>4. ⚔️ 4지역 횡스크롤 던전 진군</strong>
            <p>강화한 D&amp;D 파티가 전위·후위 대형을 이뤄 횃불 던전 복도를 오른쪽으로 전진하며 오울베어·비홀더·아크 리치·티아맷을 돌파합니다!</p>
          </div>
        </div>

        <div className="codex-classes">
          {ALL_SLOT_SYMBOLS.map((cid) => {
            const c = HERO_CLASSES[cid];
            return (
              <div key={cid} className="codex-class-row">
                <HeroIcon classId={cid} size={38} />
                <div>
                  <div className="codex-class-title">
                    <strong>{c.nameKo}</strong> <span className="muted">({c.roleKo})</span>
                  </div>
                  <div className="codex-class-desc">{c.descKo}</div>
                  <div className="codex-class-bump">💥 충돌 공유 [{c.bumpBuffNameKo}]: {c.bumpBuffDescKo}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface TitleScreenProps {
  onStart: () => void;
  onOpenCodex: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart, onOpenCodex }) => {
  return (
    <div className="title-screen">
      <div className="title-card">
        <div className="title-badge">D&amp;D ROGUELITE · SLOT + PHYSICS BOUNCE DEFENSE</div>
        <h1 className="title-heading">
          DUNGEON
          <span>SLOT BOUNCE</span>
        </h1>
        <p className="title-sub">
          5×3 슬롯으로 D&amp;D 영웅을 소환하고 바운스 테이블에서 충돌 합체로 강화한 뒤,<br />
          <strong>전진하는 D&amp;D 파티</strong>를 이끌어 몬스터 군단과 던전 보스를 돌파하세요!
        </p>

        <div className="title-heroes-strip">
          {ALL_SLOT_SYMBOLS.map((cid) => (
            <div key={cid} className="title-hero-pill">
              <HeroIcon classId={cid} size={44} />
              <span>{HERO_CLASSES[cid].nameKo}</span>
            </div>
          ))}
        </div>

        <div className="title-features">
          <div>🎰 5×3 슬롯 &amp; 29 패턴 + 🐉 드래곤 각성</div>
          <div>🎱 알까기 물리 바운스 &amp; 충돌 합체 피트</div>
          <div>🎲 중앙 d20 ×2 타깃 &amp; 💥 희생 대폭발</div>
          <div>⚔️ 횡스크롤 던전 전진 전투 · 비홀더/리치/티아맷 보스</div>
        </div>

        <div className="title-cta-row">
          <button className="btn-primary title-start-btn" onClick={onStart}>
            ⚔️ 던전 원정 시작!
          </button>
          <button className="btn-secondary" onClick={onOpenCodex}>
            📖 게임 도감 보기
          </button>
        </div>
      </div>
    </div>
  );
};
