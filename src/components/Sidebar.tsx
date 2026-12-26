import React from 'react';
import { getEffectiveHeroStats, HERO_CLASSES } from '../data/classes';
import { CHARMS, FEATS, HACKS } from '../data/upgrades';
import { CharmId, GamePhase, HackId, HeroEntity } from '../types/game';
import { HeroIcon } from './HeroIcon';

interface SidebarProps {
  phase: GamePhase;
  heroes: HeroEntity[];
  selectedHeroId: string | null;
  hacks: HackId[];
  charms: CharmId[];
  onSelectHero: (id: string) => void;
  onSacrificeHero: (id: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  phase,
  heroes,
  selectedHeroId,
  hacks,
  charms,
  onSelectHero,
  onSacrificeHero,
}) => {
  const selectedHero = heroes.find((h) => h.id === selectedHeroId) ?? heroes[0] ?? null;

  // Detect mergeable pairs on the board to help player spot tactical sacrifice/bounce opportunities!
  const countByClassLevel = new Map<string, number>();
  for (const h of heroes) {
    const key = `${h.classId}:${h.level}`;
    countByClassLevel.set(key, (countByClassLevel.get(key) ?? 0) + 1);
  }

  return (
    <aside className="sidebar">
      {/* Selected Hero Inspector */}
      <section className="side-card inspector-card">
        <div className="side-card-title">🔍 선택 영웅 상세</div>
        {selectedHero ? (
          (() => {
            const def = HERO_CLASSES[selectedHero.classId];
            const stats = getEffectiveHeroStats(selectedHero, charms, hacks);
            const canSacrifice = phase === 'BOUNCE' && heroes.length >= 2;
            return (
              <div className="inspector-body">
                <div className="inspector-top">
                  <HeroIcon classId={selectedHero.classId} size={48} level={selectedHero.level} showBadge />
                  <div className="inspector-meta">
                    <div className="inspector-name">
                      {def.nameKo} <span className="gold-text">Lv.{selectedHero.level}</span>
                      {selectedHero.centerMult >= 2 && (
                        <span className="mult-pill">d20 ×{selectedHero.centerMult}</span>
                      )}
                    </div>
                    <div className="inspector-role">{def.roleKo}</div>
                  </div>
                </div>

                <div className="stat-grid">
                  <div className="stat-cell">
                    <span>⚔️ 공격력</span>
                    <strong>{stats.atk}</strong>
                  </div>
                  <div className="stat-cell">
                    <span>❤️ 체력</span>
                    <strong>
                      {phase === 'BATTLE' ? `${Math.round(selectedHero.hp)}/` : ''}
                      {stats.maxHp}
                    </strong>
                  </div>
                  <div className="stat-cell">
                    <span>⚡ 공속</span>
                    <strong>{stats.atkSpd.toFixed(2)}/s</strong>
                  </div>
                  <div className="stat-cell">
                    <span>🎯 치명타</span>
                    <strong>{Math.round(stats.crit * 100)}%</strong>
                  </div>
                </div>

                {selectedHero.feats.length > 0 && (
                  <div className="inspector-tags">
                    <div className="tag-label">장착 피트 ({selectedHero.feats.length})</div>
                    <div className="tag-list">
                      {selectedHero.feats.map((fid, idx) => (
                        <span key={`${fid}-${idx}`} className="mini-tag feat-tag" title={FEATS[fid].descKo}>
                          {FEATS[fid].icon} {FEATS[fid].nameKo}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedHero.bumpSynergies.length > 0 && (
                  <div className="inspector-tags">
                    <div className="tag-label">충돌 시너지 ({selectedHero.bumpSynergies.length}/8)</div>
                    <div className="tag-list">
                      {selectedHero.bumpSynergies.map((cid, idx) => (
                        <span
                          key={`${cid}-${idx}`}
                          className="mini-tag"
                          style={{ borderColor: HERO_CLASSES[cid].color, color: HERO_CLASSES[cid].accentColor }}
                        >
                          {HERO_CLASSES[cid].bumpBuffNameKo}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {phase === 'BOUNCE' && (
                  <button
                    className="btn-danger sacrifice-btn"
                    disabled={!canSacrifice}
                    onClick={() => onSacrificeHero(selectedHero.id)}
                    title="이 영웅을 희생해 테이블 전체 오브를 강하게 튕겨 연쇄 합체를 유도합니다!"
                  >
                    💥 희생 대폭발 (전체 오브 산개!)
                  </button>
                )}
              </div>
            );
          })()
        ) : (
          <div className="empty-hint">테이블 위의 영웅을 발사하거나 클릭하면 능력치를 볼 수 있습니다.</div>
        )}
      </section>

      {/* Active Squad Roster */}
      <section className="side-card roster-card">
        <div className="side-card-title">🛡️ 출전 스쿼드 ({heroes.length}명)</div>
        <div className="roster-list">
          {heroes.length === 0 ? (
            <div className="empty-hint">슬롯을 돌려 영웅을 소환해 보세요!</div>
          ) : (
            heroes.map((h) => {
              const def = HERO_CLASSES[h.classId];
              const stats = getEffectiveHeroStats(h, charms, hacks);
              const pairCount = countByClassLevel.get(`${h.classId}:${h.level}`) ?? 0;
              const isSelected = selectedHero?.id === h.id;
              return (
                <button
                  key={h.id}
                  className={`roster-row ${isSelected ? 'selected' : ''} ${!h.alive && phase === 'BATTLE' ? 'fallen' : ''}`}
                  onClick={() => onSelectHero(h.id)}
                >
                  <HeroIcon classId={h.classId} size={30} level={h.level} showBadge />
                  <div className="roster-info">
                    <div className="roster-name">
                      <span>{def.nameKo}</span>
                      {pairCount >= 2 && phase === 'BOUNCE' && (
                        <span className="mergeable-badge">합체 가능!</span>
                      )}
                    </div>
                    <div className="roster-sub">
                      ATK {stats.atk} · 피트 {h.feats.length}
                      {h.centerMult >= 2 ? ` · ×${h.centerMult}` : ''}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Owned Hacks & Charms */}
      <section className="side-card relics-card">
        <div className="side-card-title">
          🎲 DM 핵 ({hacks.length}) &amp; 💍 매직 참 ({charms.length})
        </div>
        {hacks.length === 0 && charms.length === 0 ? (
          <div className="empty-hint">웨이브를 돌파해 여관 상점에서 핵과 참을 수집하세요!</div>
        ) : (
          <div className="relic-chips">
            {hacks.map((hid) => (
              <span key={hid} className="relic-chip hack-chip" title={`${HACKS[hid].nameKo}: ${HACKS[hid].descKo}`}>
                {HACKS[hid].icon} {HACKS[hid].nameKo}
              </span>
            ))}
            {charms.map((cid) => (
              <span key={cid} className="relic-chip charm-chip" title={`${CHARMS[cid].nameKo}: ${CHARMS[cid].descKo}`}>
                {CHARMS[cid].icon} {CHARMS[cid].nameKo}
              </span>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
};
