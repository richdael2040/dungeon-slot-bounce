import React, { useState } from 'react';
import { combatStats, HERO_CLASSES, HERO_GRADES, heroName } from '../data/classes';
import { CHARMS, HACKS, MAX_CHARMS, MAX_HACKS, TRAITS } from '../data/upgrades';
import { battleEntries, battleShare, fmt } from '../engine/battle';
import { heroBonus } from '../engine/draw';
import { CHARM_ICONS, HACK_ICONS } from '../engine/pixelSprites';
import { activeCharms, charmLevel, maxHearts, Run } from '../engine/run';
import { getRegion } from '../data/waves';
import { Hero, ReportEntry } from '../types/game';
import { HeroSprite, Sprite } from './Sprite';

export const Hearts: React.FC<{ n: number; max: number }> = ({ n, max }) => (
  <div className="plate hearts" aria-label={`하트 ${n}개`}>
    {Array.from({ length: max }, (_, i) => (
      <i key={i} className={i < n ? 'heart' : 'heart off'} />
    ))}
  </div>
);

export const TopBar: React.FC<{
  run: Run;
  stars: number;
  muted: boolean;
  onMute: () => void;
  onStars: () => void;
  onCodex: () => void;
  onMenu: () => void;
}> = ({
  run,
  stars,
  muted,
  onMute,
  onStars,
  onCodex,
  onMenu,
}) => {
  const region = getRegion(run.wave);
  const endless = !Number.isFinite(region.waveEnd);
  const len = endless ? 5 : region.waveEnd - region.waveStart + 1;
  const at = endless ? ((run.wave - 1) % 5) + 1 : run.wave - region.waveStart + 1;
  const share = run.mode === 'battle' && run.battle ? battleShare(run.battle) : null;
  const pct = share === null ? 0 : Math.round(share * 100);
  return (
    <header className="topbar">
      <div className="plate region" style={{ color: region.themeColor }}>
        {region.nameKo} {endless ? `${run.wave}층` : `${at}/${len}`}
      </div>
      <Hearts n={run.hearts} max={maxHearts(run)} />
      {share === null ? (
        <div className="track">
          <div className="track-fill" style={{ width: at === len ? '100%' : `${3 + ((at - 1) / (len - 1)) * 76}%` }} />
          <span className="track-head" style={{ left: `${1 + ((at - 1) / (len - 1)) * 76}%` }}>
            <HeroSprite classId="fighter" scale={1.7} head />
          </span>
          <b className="track-label">보스 웨이브 {run.wave + (len - at)}</b>
        </div>
      ) : (
        <div className="gauge" role="meter" aria-valuenow={pct} aria-label="아군 우세도">
          <div className="gauge-us" style={{ width: `${share * 100}%` }}>
            {pct}%
          </div>
          <div className="gauge-them">{100 - pct}%</div>
        </div>
      )}
      <button className="plate btn-flat" onClick={onStars} aria-label={`별 트리, 별 ${stars}개`}>
        <span className="star">★</span>&nbsp;{stars}
      </button>
      <button className="plate btn-flat" onClick={onCodex}>
        도감
      </button>
      <button className="plate btn-flat" onClick={onMute} aria-pressed={muted}>
        {muted ? '소리 끔' : '소리 켬'}
      </button>
      <button className="plate btn-flat" onClick={onMenu}>
        메뉴
      </button>
    </header>
  );
};

const Row: React.FC<{ e: ReportEntry; value: number; max: number }> = ({ e, value, max }) => (
  <div className={`row ${e.alive ? '' : 'fallen'}`}>
    <i style={{ width: `${max ? (value / max) * 100 : 0}%`, background: HERO_CLASSES[e.classId].color }} />
    <span>
      <b style={{ color: HERO_CLASSES[e.classId].color }}>
        {heroName(e.classId, e.level, e.adv)} Lv.{e.level}
      </b>{' '}
      <em style={{ color: HERO_GRADES[e.grade].color }}>{HERO_GRADES[e.grade].nameKo}</em>
      {!e.alive && ' 쓰러짐'}
    </span>
    <strong>{fmt(value)}</strong>
  </div>
);

export const Report: React.FC<{ run: Run }> = ({ run }) => {
  const [tab, setTab] = useState<'damage' | 'healing'>('damage');
  const rep = run.report;
  if (!rep) {
    return (
      <div className="report">
        <h3>이렇게 하세요</h3>
        <ol className="howto">
          <li>
            <b>소환</b> 슬롯을 돌려 용사를 뽑습니다. 같은 그림 3칸부터 패턴입니다.
          </li>
          <li>
            <b>발사</b> 당겼다 놓습니다. 벽의 색 막대는 능력치, 과녁은 공격력 배율입니다.
          </li>
          <li>
            <b>합체</b> 같은 직업·같은 레벨끼리 부딪치면 레벨이 오르고 특성을 고릅니다.
          </li>
          <li>
            <b>전투</b> 용사들이 알아서 싸웁니다.
          </li>
          <li>
            <b>성장</b> 골드로 부적 강화와 전직을 하고, 별은 져도 남아 다음 판을 돕습니다.
          </li>
        </ol>
      </div>
    );
  }
  const list = [...rep.entries].filter((e) => tab === 'damage' || e.healing > 0).sort((a, b) => b[tab] - a[tab]);
  const max = list[0]?.[tab] ?? 0;
  return (
    <div className="report">
      <h3>
        지난 전투 · 웨이브 {rep.wave} <span className={rep.won ? 'won' : 'lost'}>{rep.won ? '승리' : '패배'}</span>
      </h3>
      <div className="tabs">
        <button className={tab === 'damage' ? 'on' : ''} onClick={() => setTab('damage')}>
          피해 {fmt(rep.damage)}
        </button>
        <button className={tab === 'healing' ? 'on' : ''} onClick={() => setTab('healing')}>
          치유 {fmt(rep.healing)}
        </button>
      </div>
      <div className="rows">
        {list.map((e) => (
          <Row key={e.heroId} e={e} value={e[tab]} max={max} />
        ))}
        {!list.length && <p className="dim">치유한 용사가 없습니다.</p>}
      </div>
    </div>
  );
};

const pct = (n: number) => `${Math.round(n * 100)}%`;

export const HeroCard: React.FC<{ hero: Hero; run: Run }> = ({ hero, run }) => {
  const def = HERO_CLASSES[hero.classId];
  const s = combatStats(hero, activeCharms(run), run.hacks, run.stars);
  const traits = [...new Set(hero.traits)];
  return (
    <div className="report herocard">
      <div className="hc-head">
        <HeroSprite classId={hero.classId} level={hero.level} adv={hero.adv} scale={hero.classId === 'dragon' ? 1.8 : 3} />
        <div>
          <h3 style={{ color: def.color }}>
            {heroName(hero.classId, hero.level, hero.adv)} Lv.{hero.level}
          </h3>
          <em style={{ color: HERO_GRADES[hero.grade].color }}>
            {HERO_GRADES[hero.grade].nameKo} · {def.roleKo}
            {hero.adv && ' · 스킬 1.5배'}
          </em>
        </div>
      </div>
      <dl>
        <dt>공격력</dt>
        <dd>
          {fmt(s.atk)}
          {hero.ringMult > 1 && <u> x{hero.ringMult}</u>} <small>+{heroBonus(hero)}</small>
        </dd>
        <dt>체력</dt>
        <dd>{fmt(s.maxHp)}</dd>
        <dt>공격 속도</dt>
        <dd>{s.atkSpd.toFixed(2)}/초</dd>
        <dt>치명타</dt>
        <dd>
          {pct(s.crit)} · x{s.critMult.toFixed(1)}
        </dd>
        {hero.regen > 0 && (
          <>
            <dt>재생</dt>
            <dd>{hero.regen.toFixed(1)}/초</dd>
          </>
        )}
        {hero.mana > 0 && (
          <>
            <dt>마나 회복</dt>
            <dd>+{pct(hero.mana)}</dd>
          </>
        )}
      </dl>
      <p>
        <b style={{ color: def.color }}>{def.skillKo.replace('!', '')}</b> {def.skillDescKo}
      </p>
      <p>
        <b>부딪히면 나눠 줌</b> {def.bumpKo}
      </p>
      <div className="traitlist">
        {traits.map((t) => (
          <span key={t} title={TRAITS[t].descKo}>
            {TRAITS[t].nameKo}
            {hero.traits.filter((x) => x === t).length > 1 && ' x2'}
          </span>
        ))}
      </div>
    </div>
  );
};

export const ItemSlots: React.FC<{ run: Run; big?: boolean }> = ({ run, big }) => (
  <div className="itemslots">
    <div className="slots" aria-label="해킹">
      {Array.from({ length: MAX_HACKS }, (_, i) => {
        const id = run.hacks[i];
        return (
          <div key={i} className="islot" data-tip={id ? `${HACKS[id].nameKo}: ${HACKS[id].descKo}` : '해킹 칸 · 보스를 잡으면 하나 고릅니다'}>
            {id && <Sprite sprite={HACK_ICONS[id]} scale={(HACK_ICONS[id].w > 13 ? 1.3 : 1.8) * (big ? 1.5 : 1)} />}
          </div>
        );
      })}
    </div>
    <div className="slots gold" aria-label="부적">
      {Array.from({ length: MAX_CHARMS }, (_, i) => {
        const id = run.charms[i];
        const lv = id ? charmLevel(run, id) : 0;
        return (
          <div key={i} className="islot" data-tip={id ? `${CHARMS[id].nameKo} Lv.${lv}: ${CHARMS[id].desc(lv)}` : '부적 칸 · 상인에게서 삽니다'}>
            {id && <Sprite sprite={CHARM_ICONS[id]} scale={big ? 2.7 : 1.8} />}
            {lv > 1 && <b className={`lv lv${lv}`}>{lv}</b>}
          </div>
        );
      })}
    </div>
  </div>
);

export const BattleBar: React.FC<{ run: Run; onSpeed: () => void }> = ({ run, onSpeed }) => {
  if (!run.battle) return null;
  const list = battleEntries(run.battle).sort((a, b) => b.damage - a.damage);
  const max = list[0]?.damage ?? 0;
  return (
    <div className="battlebar">
      <div className="rows">
        {list.slice(0, 4).map((e) => (
          <Row key={e.heroId} e={e} value={e.damage} max={max} />
        ))}
      </div>
      <ItemSlots run={run} big />
      <div className="bb-right">
        <div className="gold-box">
          <i className="coin" /> {run.gold + run.battle.gold}
        </div>
        <button className="btn" onClick={onSpeed}>
          속도 x{run.speed}
        </button>
      </div>
    </div>
  );
};
