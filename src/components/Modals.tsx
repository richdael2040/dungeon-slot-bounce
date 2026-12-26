import React, { useEffect } from 'react';
import { ALL_SYMBOLS, HERO_CLASSES, HERO_GRADES, heroName } from '../data/classes';
import { PATTERNS, patternLevels } from '../data/patterns';
import { STAR_LIST } from '../data/stars';
import { CHARMS, HACKS, MAX_CHARMS, RARITY, sellPrice } from '../data/upgrades';
import { ENDLESS_REGION, ENEMIES, getRegion, getWaveDef, REGIONS } from '../data/waves';
import { fmt } from '../engine/battle';
import { CHARM_ICONS, ENEMY_SPRITES, HACK_ICONS, NPC_SPRITES, WILD_SPRITE } from '../engine/pixelSprites';
import { bestWave, Meta } from '../engine/meta';
import { charmLevel, charmPrice, maxCharmLevel, rerollCost, Run, upgradePrice } from '../engine/run';
import { CharmId, HackId, HeroStats, PendingMerge, Rarity, TraitId } from '../types/game';
import { HeroSprite, Sprite } from './Sprite';

export const Modal: React.FC<{ onClose?: () => void; wide?: boolean; title?: string; children: React.ReactNode }> = ({
  onClose,
  wide,
  title,
  children,
}) => {
  useEffect(() => {
    if (!onClose) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="backdrop" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal aria-label={title} onClick={(e) => e.stopPropagation()}>
        {title && (
          <div className="modal-head">
            <h2>{title}</h2>
            {onClose && (
              <button className="btn small" onClick={onClose}>
                닫기
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
};

/** 1-2-3 keys pick a card. */
function useNumberKeys(n: number, pick: (i: number) => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const i = Number(e.key) - 1;
      if (i >= 0 && i < n) pick(i);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });
}

const Card: React.FC<{ rarity: Rarity; art: React.ReactNode; name: string; tag?: string; desc: string; foot?: string; onClick: () => void }> = ({
  rarity,
  art,
  name,
  tag,
  desc,
  foot,
  onClick,
}) => (
  <button className="card" style={{ '--rc': RARITY[rarity].color } as React.CSSProperties} onClick={onClick}>
    <div className="card-art">{art}</div>
    <h4>{name}</h4>
    {tag && <span className="tag">{tag}</span>}
    <p>{desc}</p>
    <small>{foot ?? RARITY[rarity].nameKo}</small>
  </button>
);

const p100 = (n: number) => `${Math.round(n * 100)}%`;
const SUB_STATS: [keyof HeroStats, string, (n: number) => string][] = [
  ['crit', '치명타', p100],
  ['spd', '공격 속도', p100],
  ['regen', '재생', (n) => n.toFixed(1)],
  ['mana', '마나 회복', p100],
];

export const MergeModal: React.FC<{ merge: PendingMerge; more: number; owned: TraitId[]; onPick: (id: TraitId) => void }> = ({
  merge: m,
  more,
  owned,
  onPick,
}) => {
  useNumberKeys(m.options.length, (i) => onPick(m.options[i].id));
  const { a, b, total } = m.summary;
  const subs = SUB_STATS.filter(([k]) => total[k] > 0);
  const Orb = ({ level, grade, big }: { level: number; grade: PendingMerge['grade']; big?: boolean }) => (
    <div className={`m-orb ${big ? 'big' : ''}`}>
      <span style={{ borderColor: HERO_GRADES[grade].color }}>
        <HeroSprite classId={m.classId} level={level} adv={big ? m.adv : undefined} scale={big ? 4 : 3} head />
      </span>
      <b>
        {heroName(m.classId, level, big ? m.adv : undefined)} Lv.{level}
      </b>
    </div>
  );
  return (
    <div className="backdrop deep">
      <div className="merge">
        <div className="m-grid">
          <span />
          <Orb level={m.prevLevel} grade={m.gradeA} />
          <span />
          <Orb level={m.prevLevel} grade={m.gradeB} />
          <span />
          <Orb level={m.newLevel} grade={m.grade} big />
          {(['hp', 'atk'] as const).map((k) => (
            <React.Fragment key={k}>
              <label>{k === 'hp' ? '체력' : '공격력'}</label>
              <strong>{fmt(a[k])}</strong>
              <i>+</i>
              <strong>{fmt(b[k])}</strong>
              <i>=</i>
              <strong className="sum">{fmt(total[k])}</strong>
            </React.Fragment>
          ))}
        </div>
        {subs.length > 0 && (
          <div className="m-subs">
            {subs.map(([k, label, f]) => (
              <span key={k}>
                {label} {f(a[k])} + {f(b[k])} = <b>{f(total[k])}</b>
              </span>
            ))}
          </div>
        )}
        {m.newLevel === 3 && !m.adv && <p className="promo">{HERO_CLASSES[m.classId].promotedNameKo}(으)로 승급! 체력과 공격력 +15%</p>}
        <div className="cards">
          {m.options.map((t) => (
            <Card
              key={t.id}
              rarity={t.rarity}
              art={<HeroSprite classId={m.classId} level={m.newLevel} adv={m.adv} scale={5} head />}
              name={t.nameKo}
              tag={t.triggerKo}
              desc={t.descKo}
              foot={`${RARITY[t.rarity].nameKo} · ${owned.includes(t.id) ? '한 번 더' : '새 특성'}`}
              onClick={() => onPick(t.id)}
            />
          ))}
        </div>
        <p className="hint">특성 1개를 고르세요 · 클릭 또는 숫자 키{more > 0 && ` · 합체 ${more}개 더 남음`}</p>
      </div>
    </div>
  );
};

export const HackModal: React.FC<{ offer: HackId[]; start?: boolean; onPick: (id: HackId) => void }> = ({ offer, start, onPick }) => {
  useNumberKeys(offer.length, (i) => onPick(offer[i]));
  return (
    <div className="backdrop deep">
      <div className="merge">
        <h2 className="big-title">{start ? '해킹 1개를 갖고 출발합니다' : '보스 처치! 해킹 1개를 고르세요'}</h2>
        <p className="hint">슬롯과 당구판의 규칙이 바뀝니다. 이번 판 내내 유지됩니다.</p>
        <div className="cards">
          {offer.map((id) => (
            <Card
              key={id}
              rarity={HACKS[id].rarity}
              art={<Sprite sprite={HACK_ICONS[id]} scale={HACK_ICONS[id].w > 13 ? 4 : 5} />}
              name={HACKS[id].nameKo}
              desc={HACKS[id].descKo}
              onClick={() => onPick(id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export const ShopModal: React.FC<{
  run: Run;
  onBuy: (id: CharmId) => void;
  onUpgrade: (id: CharmId) => void;
  onSell: (id: CharmId) => void;
  onReroll: () => void;
  onClose: () => void;
}> = ({ run, onBuy, onUpgrade, onSell, onReroll, onClose }) => {
  const full = run.charms.length >= MAX_CHARMS;
  const top = maxCharmLevel(run);
  return (
    <Modal onClose={onClose} title="떠돌이 상인" wide>
      <div className="shop">
        <div className="shop-npc">
          <Sprite sprite={NPC_SPRITES.shop} scale={7} />
          <div className="gold-box">
            <i className="coin" /> {run.gold}
          </div>
          <button className="btn" disabled={run.gold < rerollCost(run)} onClick={onReroll}>
            물건 바꾸기 · {rerollCost(run)}
          </button>
        </div>
        <div className="shop-items">
          {run.stock.map(({ id, sold }) => {
            const c = CHARMS[id];
            return (
              <div key={id} className={`shop-item ${sold ? 'sold' : ''}`} style={{ '--rc': RARITY[c.rarity].color } as React.CSSProperties}>
                <Sprite sprite={CHARM_ICONS[id]} scale={4} />
                <div>
                  <h4>
                    {c.nameKo} <small>{RARITY[c.rarity].nameKo}</small>
                  </h4>
                  <p>{c.desc(1)}</p>
                </div>
                <button className="btn gold" disabled={sold || full || run.gold < charmPrice(run, id)} onClick={() => onBuy(id)}>
                  {sold ? '판매됨' : full ? '칸 없음' : `${charmPrice(run, id)}골드`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <h3 className="sub">
        가진 부적 {run.charms.length}/{MAX_CHARMS} · Lv.{top}까지 강화할 수 있습니다
      </h3>
      <div className="owned">
        {run.charms.map((id) => {
          const lv = charmLevel(run, id);
          const cost = upgradePrice(run, id);
          return (
            <div key={id}>
              <Sprite sprite={CHARM_ICONS[id]} scale={2.8} />
              <div>
                <b>
                  {CHARMS[id].nameKo} <i className={`lvtag lv${lv}`}>Lv.{lv}</i>
                </b>
                <p>{CHARMS[id].desc(lv)}</p>
              </div>
              {lv < top ? (
                <button className="btn small gold" disabled={run.gold < cost} title={`Lv.${lv + 1}: ${CHARMS[id].desc(lv + 1)}`} onClick={() => onUpgrade(id)}>
                  강화 {cost}
                </button>
              ) : (
                <span className="maxed">최대</span>
              )}
              <button className="btn small" onClick={() => onSell(id)}>
                팔기 {sellPrice(id, lv)}
              </button>
            </div>
          );
        })}
        {!run.charms.length && <p className="dim">아직 없습니다.</p>}
      </div>
    </Modal>
  );
};

export const ScoutModal: React.FC<{ run: Run; onClose: () => void }> = ({ run, onClose }) => (
  <Modal onClose={onClose} title="정찰 보고" wide>
    <div className="scout">
      {[0, 1, 2, 3].map((d) => {
        const w = run.wave + d;
        const def = getWaveDef(w);
        const totals = new Map<string, number>();
        def.packs.flat().forEach(([t, n]) => totals.set(t, (totals.get(t) ?? 0) + n));
        return (
          <div key={w} className={`scout-row ${def.boss ? 'boss' : ''}`}>
            <div>
              <b>웨이브 {w}</b>
              <span style={{ color: getRegion(w).themeColor }}>{def.titleKo}</span>
              <small>
                {def.packs.length}무리 · 승리 +{def.clearGold}골드
              </small>
            </div>
            <div className="scout-foes">
              {[...totals].map(([t, n]) => {
                const id = t as keyof typeof ENEMIES;
                const spr = ENEMY_SPRITES[id];
                return (
                  <span key={t}>
                    <Sprite sprite={spr} scale={spr.h > 20 ? 1.7 : 2.6} opts={{ flip: true }} />
                    <em>
                      {ENEMIES[id].nameKo}
                      {n > 1 && ` x${n}`}
                    </em>
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  </Modal>
);

export const PatternsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <Modal onClose={onClose} title={`패턴 ${PATTERNS.length}개`} wide>
    <div className="pat-legend">
      <span>
        <b>3칸</b> Lv.1
      </span>
      <span>
        <b>가로 4칸</b> Lv.1 + Lv.2
      </span>
      <span>
        <b>가로 5칸</b> Lv.3
      </span>
      <span className="wild">
        <Sprite sprite={WILD_SPRITE} scale={2} /> 무지개 d20은 아무 직업이나 됩니다. 한 줄이 전부 무지개면 홍룡!
      </span>
    </div>
    <div className="patterns">
      {PATTERNS.map((p) => (
        <div key={p.id} title={`${p.nameKo}: ${patternLevels(p.cells.length).map((l) => `Lv.${l}`).join(' + ')}`} className={`pat k${p.cells.length}`}>
          {Array.from({ length: 15 }, (_, i) => (
            <i key={i} className={p.cells.some((c) => c.row * 5 + c.col === i) ? 'on' : ''} />
          ))}
        </div>
      ))}
    </div>
    <p className="dim">패턴이 하나도 없으면 DM이 d20을 굴려 지원군 한 명을 보냅니다. 20이 나오면 홍룡이 옵니다.</p>
  </Modal>
);

export const CodexModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <Modal onClose={onClose} title="용사 도감" wide>
    <div className="codex">
      {ALL_SYMBOLS.map((id) => {
        const c = HERO_CLASSES[id];
        const s = id === 'dragon' ? 1.7 : 2.6;
        return (
          <div key={id}>
            <div className="codex-art">
              <HeroSprite classId={id} scale={s} />
              <HeroSprite classId={id} level={3} scale={s} />
            </div>
            <div>
              <h4 style={{ color: c.color }}>
                {c.nameKo} → {c.promotedNameKo} <small>{c.roleKo}</small>
              </h4>
              <p>
                <b>{c.skillKo}</b> {c.skillDescKo}
              </p>
              <p className="dim">부딪히면 상대에게 {c.bumpKo}</p>
            </div>
          </div>
        );
      })}
    </div>
    <p className="dim">
      단축키: Space 소환 · A 자동 발사 · F 풀파워 · Enter 전투 · S 상점 · T 전직소 · 숫자 키 카드 선택
    </p>
  </Modal>
);

export const TitleScreen: React.FC<{
  saved: Run | null;
  meta: Meta;
  onContinue: () => void;
  onNew: () => void;
  onStars: () => void;
  onCodex: () => void;
}> = ({
  saved,
  meta,
  onContinue,
  onNew,
  onStars,
  onCodex,
}) => {
  const best = bestWave();
  const maps = [...REGIONS, ENDLESS_REGION];
  return (
    <div className="title">
      <h1>
        던전 슬롯 바운스
        <small>뽑고, 쏘고, 부딪쳐 합치고, 앞으로!</small>
      </h1>
      <div className="map">
        {maps.map((r) => {
          const spr = ENEMY_SPRITES[r.bossTypeId];
          const endless = !Number.isFinite(r.waveEnd);
          return (
            <div key={r.id} style={{ background: `linear-gradient(${r.sky[0]}, ${r.sky[1]} 58%, ${r.ground[0]} 58%, ${r.ground[1]})` }}>
              <b style={{ color: r.themeColor }}>{r.nameKo}</b>
              <span>웨이브 {endless ? `${r.waveStart}~` : `${r.waveStart}-${r.waveEnd}`}</span>
              <em>{best > r.waveEnd ? '돌파' : best >= r.waveStart ? `최고 ${best}` : ' '}</em>
              <Sprite sprite={spr} scale={endless ? 2 : r.id === 4 ? 2.4 : 3} opts={{ flip: true, tint: endless ? 'shadow' : undefined, outline: endless ? '#8a63d8' : undefined }} />
            </div>
          );
        })}
      </div>
      <div className="title-party">
        {ALL_SYMBOLS.map((id, i) => (
          <span key={id} style={{ animationDelay: `${i * 0.13}s` }}>
            <HeroSprite classId={id} scale={id === 'dragon' ? 3 : 3.4} />
          </span>
        ))}
      </div>
      <div className="title-btns">
        {saved && (
          <button className="btn huge go" onClick={onContinue}>
            이어하기
            <small>
              {getRegion(saved.wave).nameKo} · 웨이브 {saved.wave}
            </small>
          </button>
        )}
        <button className={`btn huge ${saved ? '' : 'go'}`} onClick={onNew}>
          새 모험
          <small>고블린 초원 웨이브 1부터</small>
        </button>
        <button className={`btn huge ${meta.stars > 0 ? 'starry' : ''}`} onClick={onStars}>
          <span className="star">★</span> 별 트리 {meta.stars}
          <small>
            켠 별 {meta.nodes.length}/{STAR_LIST.length} · 영구 강화
          </small>
        </button>
        <button className="btn huge" onClick={onCodex}>
          도감
          <small>직업 8종과 단축키</small>
        </button>
      </div>
    </div>
  );
};

export const EndModal: React.FC<{ run: Run; meta: Meta; onNew: () => void; onEndless: () => void; onStars: () => void }> = ({
  run,
  meta,
  onNew,
  onEndless,
  onStars,
}) => {
  const won = run.mode === 'victory';
  const mvp = run.report?.entries[0];
  return (
    <div className="backdrop deep">
      <div className="modal end">
        <h2 className={won ? 'won' : 'lost'}>{won ? '다섯 머리 티아맷을 쓰러뜨렸다!' : '원정대가 쓰러졌다…'}</h2>
        <p>
          {won ? '20웨이브를 모두 돌파했습니다.' : `${getRegion(run.wave).nameKo} 웨이브 ${run.wave}까지 갔습니다.`}
        </p>
        {mvp && (
          <div className="mvp">
            <HeroSprite classId={mvp.classId} level={mvp.level} adv={mvp.adv} scale={mvp.classId === 'dragon' ? 4 : 6} />
            <p>
              마지막 전투 최고의 용사
              <br />
              <b style={{ color: HERO_CLASSES[mvp.classId].color }}>
                {heroName(mvp.classId, mvp.level, mvp.adv)} Lv.{mvp.level}
              </b>
              <br />
              피해 {fmt(mvp.damage)}
            </p>
          </div>
        )}
        <p className="star-gain">
          이번 판에서 <span className="star">★</span> <b>{run.starsEarned}</b>개를 모았습니다. 별 트리에서 영구 강화를 켜 보세요.
        </p>
        <div className="title-btns">
          <button className={`btn huge ${won ? '' : 'go'}`} onClick={onStars}>
            <span className="star">★</span> 별 트리 {meta.stars}
            <small>다음 판이 더 강해집니다</small>
          </button>
          {won && (
            <button className="btn huge go" onClick={onEndless}>
              무한의 심연으로
              <small>같은 파티로 계속</small>
            </button>
          )}
          <button className="btn huge" onClick={onNew}>
            새 모험
            <small>처음부터 다시</small>
          </button>
        </div>
      </div>
    </div>
  );
};
