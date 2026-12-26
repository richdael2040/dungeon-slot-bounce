import React, { useEffect, useState } from 'react';
import { PROMOTE_LEVEL, RECIPES } from '../data/advanced';
import { HERO_CLASSES } from '../data/classes';
import { STAR_CATS, STAR_LIST, STARS } from '../data/stars';
import { TRAITS } from '../data/upgrades';
import { fmt } from '../engine/battle';
import { canUnlock, Meta } from '../engine/meta';
import { STAR_ICONS } from '../engine/pixelSprites';
import { canPromote, PROMOTE_BOOST, promoteCost, promotePair, Run } from '../engine/run';
import { AdvancedId, StarId } from '../types/game';
import { Modal } from './Modals';
import { HeroSprite, Sprite } from './Sprite';

export const PromoteModal: React.FC<{ run: Run; onPromote: (id: AdvancedId) => void; onClose: () => void }> = ({ run, onPromote, onClose }) => {
  const cost = promoteCost(run);
  const rows = RECIPES.map((def) => ({ def, ...promotePair(run, def), ok: canPromote(run, def) }));
  return (
    <Modal onClose={onClose} title="전직소" wide>
      <div className="promo-top">
        <p>
          서로 다른 직업 두 명(둘 다 Lv.{PROMOTE_LEVEL} 이상)을 합쳐 상위 직업으로 만듭니다. 능력치와 특성이 모두 더해지고 공격력·체력 +
          {Math.round((PROMOTE_BOOST - 1) * 100)}%, 스킬 위력 1.5배. 자리도 하나 빕니다.
        </p>
        <div className="gold-box">
          <i className="coin" /> {run.gold}
        </div>
      </div>
      <div className="recipes">
        {rows.map(({ def, main, partner, ok }) => (
          <div key={def.id} className={`recipe ${main && partner ? 'ready' : ''}`} style={{ '--rc': def.color } as React.CSSProperties}>
            <span className={main ? '' : 'missing'}>
              <HeroSprite classId={def.main} level={main?.level} scale={2.2} head />
              <small>{main ? `Lv.${main.level}` : HERO_CLASSES[def.main].nameKo}</small>
            </span>
            <i>+</i>
            <span className={partner ? '' : 'missing'}>
              <HeroSprite classId={def.partner} level={partner?.level} scale={2.2} head />
              <small>{partner ? `Lv.${partner.level}` : HERO_CLASSES[def.partner].nameKo}</small>
            </span>
            <i>▶</i>
            <HeroSprite classId={def.main} adv={def.id} scale={2.6} />
            <div className="recipe-text">
              <h4 style={{ color: def.color }}>{def.nameKo}</h4>
              <p title={def.traits.map((t) => `${TRAITS[t].nameKo}: ${TRAITS[t].descKo}`).join('\n')}>{def.traits.map((t) => TRAITS[t].nameKo).join(' · ')}</p>
              {main && partner && (
                <small>
                  공격력 {fmt(main.atk)} → <b>{fmt((main.atk + partner.atk) * PROMOTE_BOOST)}</b>
                </small>
              )}
            </div>
            <button className="btn small gold" disabled={!ok} onClick={() => onPromote(def.id)}>
              {cost}골드
            </button>
          </div>
        ))}
      </div>
    </Modal>
  );
};

const CELL = 58;
const PAD = 34;
const at = (v: number) => PAD + v * CELL;

export const StarTree: React.FC<{ meta: Meta; onUnlock: (id: StarId) => void; onClose: () => void }> = ({ meta, onUnlock, onClose }) => {
  const [sel, setSel] = useState<StarId | null>(null);
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  const lit = (id: StarId | null) => !id || meta.nodes.includes(id);
  const node = sel && STARS[sel];
  const click = (id: StarId) => {
    if (sel === id && canUnlock(meta, id)) onUnlock(id);
    setSel(id);
  };
  const size = PAD * 2 + CELL * 10;
  return (
    <div className="startree" role="dialog" aria-modal aria-label="별 트리">
      <div className="sky" style={{ width: size, height: size }}>
        <svg width={size} height={size} aria-hidden>
          {STAR_LIST.map((s) => {
            const from = s.req ? STARS[s.req] : { col: 5, row: 5 };
            return <line key={s.id} x1={at(from.col)} y1={at(from.row)} x2={at(s.col)} y2={at(s.row)} className={lit(s.id) ? 'lit' : lit(s.req) ? 'open' : ''} />;
          })}
        </svg>
        <div className="node root" style={{ left: at(5), top: at(5) }}>
          ★
        </div>
        {STAR_LIST.map((s) => (
          <button
            key={s.id}
            className={`node ${lit(s.id) ? 'lit' : canUnlock(meta, s.id) ? 'can' : lit(s.req) ? 'open' : ''} ${sel === s.id ? 'sel' : ''}`}
            style={{ left: at(s.col), top: at(s.row), '--rc': STAR_CATS[s.cat].color } as React.CSSProperties}
            aria-label={`${s.nameKo}: ${s.descKo} 별 ${s.cost}개${lit(s.id) ? ', 켜짐' : ''}`}
            onClick={() => click(s.id)}
          >
            <Sprite sprite={STAR_ICONS[s.id]} scale={2.5} />
            {!lit(s.id) && <em>{s.cost}</em>}
          </button>
        ))}
      </div>
      <aside>
        <div className="star-head">
          <h2>별 트리</h2>
          <button className="btn small" onClick={onClose}>
            닫기 <kbd>Esc</kbd>
          </button>
        </div>
        <div className="star-count">
          <span className="star">★</span> {meta.stars}
          <small>
            켠 별 {meta.nodes.length} / {STAR_LIST.length}
          </small>
        </div>
        <div className="star-info">
          {node ? (
            <>
              <Sprite sprite={STAR_ICONS[node.id]} scale={8} />
              <h3 style={{ color: STAR_CATS[node.cat].color }}>
                {node.nameKo} <small>{STAR_CATS[node.cat].nameKo}</small>
              </h3>
              <p>{node.descKo}</p>
              {lit(node.id) ? (
                <b className="won">켜짐</b>
              ) : (
                <>
                  <button className="btn go" disabled={!canUnlock(meta, node.id)} onClick={() => onUnlock(node.id)}>
                    ★ {node.cost}개로 켜기
                  </button>
                  {!lit(node.req) ? (
                    <small className="dim">먼저 '{STARS[node.req!].nameKo}'을(를) 켜야 합니다.</small>
                  ) : (
                    meta.stars < node.cost && <small className="dim">별이 {node.cost - meta.stars}개 모자랍니다.</small>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <p>별은 져도 사라지지 않고, 켠 효과는 모든 판에 영원히 적용됩니다.</p>
              <p>웨이브를 깰 때마다 ★1, 보스 웨이브는 ★3을 받습니다.</p>
              <p className="dim">별자리를 눌러 효과를 확인하세요. 가운데에서 바깥으로 이어서 켭니다.</p>
            </>
          )}
        </div>
        <div className="star-legend">
          {Object.values(STAR_CATS).map((c) => (
            <span key={c.nameKo}>
              <i style={{ background: c.color }} />
              {c.nameKo}
            </span>
          ))}
        </div>
      </aside>
    </div>
  );
};
