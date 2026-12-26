import React, { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import {
  CodexModal,
  EndModal,
  HackModal,
  MergeModal,
  Modal,
  PatternsModal,
  ScoutModal,
  ShopModal,
  TitleScreen,
} from './components/Modals';
import { PromoteModal, StarTree } from './components/Growth';
import { BattleBar, HeroCard, ItemSlots, Report, TopBar } from './components/Panels';
import { sound } from './engine/audio';
import { createCamera, drawField, NPC_POS } from './engine/fieldRenderer';
import { loadMeta, saveMeta, unlock } from './engine/meta';
import * as R from './engine/run';
import { drawSlot } from './engine/slotRenderer';
import { MAX_AIM, TABLE_H, TABLE_W } from './engine/table';
import { drawTable, TableUi } from './engine/tableRenderer';
import { StarId } from './types/game';

const STAGE_W = 1280;
const STAGE_H = 720;
type Panel = 'shop' | 'trainer' | 'stars' | 'scout' | 'patterns' | 'codex' | 'menu' | null;

export default function App() {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const runRef = useRef<R.Run>(null as unknown as R.Run);
  if (!runRef.current) runRef.current = R.newRun(Math.random, loadMeta().nodes);
  const [meta, setMeta] = useState(loadMeta);
  const [saved, setSaved] = useState(() => R.loadRun());
  const [screen, setScreen] = useState<'title' | 'game'>('title');
  const [panel, setPanel] = useState<Panel>(null);
  const [muted, setMuted] = useState(false);
  const [fullPower, setFullPower] = useState(false);
  const [scale, setScale] = useState(1);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [sacrificing, setSacrificing] = useState(false);

  const fieldRef = useRef<HTMLCanvasElement>(null);
  const slotRef = useRef<HTMLCanvasElement>(null);
  const tableRef = useRef<HTMLCanvasElement>(null);
  const camRef = useRef(createCamera());
  const uiRef = useRef<TableUi>({ aim: null, sacrificing: false, hoverId: null });
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const pausedRef = useRef(false);

  const run = runRef.current;
  uiRef.current.sacrificing = sacrificing;
  uiRef.current.hoverId = hoverId;
  pausedRef.current = screen === 'title' || panel !== null;

  // Letterbox the fixed 1280x720 stage into whatever window we get.
  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let version = -1;
    let battleTick = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const r = runRef.current;
      if (!pausedRef.current) R.stepRun(r, dt);
      const t = now / 1000;
      if (fieldRef.current) drawField(fieldRef.current, r, camRef.current, dt, t);
      if (r.mode !== 'battle') {
        if (slotRef.current) drawSlot(slotRef.current, r, t);
        if (tableRef.current) drawTable(tableRef.current, r, uiRef.current, t);
      } else if (t - battleTick > 0.15) {
        battleTick = t;
        redraw();
      }
      if (r.version !== version) {
        version = r.version;
        setMeta(loadMeta());
        if (!pausedRef.current || r.version > 1) R.saveRun(r);
        redraw();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const start = (r: R.Run) => {
    runRef.current = r;
    camRef.current = createCamera();
    setPanel(null);
    setSacrificing(false);
    setHoverId(null);
    setScreen('game');
  };
  const startNew = () => {
    R.clearSave();
    start(R.newRun(Math.random, meta.nodes));
  };
  const toTitle = () => {
    R.saveRun(runRef.current);
    setSaved(R.loadRun());
    setPanel(null);
    setScreen('title');
  };

  const fight = useCallback(() => {
    if (R.startFight(runRef.current)) setSacrificing(false);
    redraw();
  }, []);
  /** Lights a star-tree node for good; the run in progress feels it right away. */
  const light = (id: StarId) => {
    const next = unlock(meta, id);
    if (next === meta) return;
    saveMeta(next);
    setMeta(next);
    sound.merge(3);
    // On the title screen `run` is only a backdrop: touch the saved run instead, never overwrite it.
    const target = screen === 'title' ? saved : run;
    if (!target) return;
    target.stars = next.nodes;
    if (id === 'heart' && target.hearts > 0) target.hearts++;
    if (target === run) run.version++;
    else R.saveRun(target);
  };
  const cycleSpeed = () => {
    run.speed = run.speed === 3 ? 1 : ((run.speed + 1) as 2 | 3);
    redraw();
  };

  const modalOpen = panel !== null || run.merges.length > 0 || !!run.hackOffer || run.mode === 'gameover' || run.mode === 'victory';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen !== 'game' || modalOpen || e.repeat || e.ctrlKey || e.metaKey) return;
      const r = runRef.current;
      if (e.code === 'Space') {
        e.preventDefault();
        R.summon(r);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        fight();
      } else if (e.code === 'KeyA') R.autoLaunch(r);
      else if (e.code === 'KeyF') setFullPower((v) => !v);
      else if (e.code === 'KeyS' && r.mode === 'prep') setPanel('shop');
      else if (e.code === 'KeyT' && r.mode === 'prep') setPanel('trainer');
      else if (e.code === 'Escape') setSacrificing(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, modalOpen, fight]);

  // ---------------------------------------------------------- table pointer
  const local = (e: React.PointerEvent) => {
    const b = tableRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * TABLE_W, y: ((e.clientY - b.top) / b.height) * TABLE_H };
  };
  const orbAt = (p: { x: number; y: number }) => run.table.heroes.find((h) => Math.hypot(h.x - p.x, h.y - p.y) < h.r + 4) ?? null;

  const onDown = (e: React.PointerEvent) => {
    const p = local(e);
    if (sacrificing) {
      const h = orbAt(p);
      if (h) R.doSacrifice(run, h.id);
      setSacrificing(false);
      return;
    }
    if (!R.canLaunch(run)) return;
    tableRef.current!.setPointerCapture(e.pointerId);
    dragRef.current = p;
  };
  const onMove = (e: React.PointerEvent) => {
    const p = local(e);
    const from = dragRef.current;
    if (!from) {
      const id = orbAt(p)?.id ?? null;
      if (id !== hoverId) setHoverId(id);
      return;
    }
    let dx = from.x - p.x;
    let dy = from.y - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 12) {
      uiRef.current.aim = null;
      return;
    }
    // Pulling back or pushing forward both work: the shot always heads right along the drag.
    if (dx < 0) {
      dx = -dx;
      dy = -dy;
    }
    const angle = Math.max(-MAX_AIM, Math.min(MAX_AIM, Math.atan2(dy, dx)));
    uiRef.current.aim = { angle, power: fullPower ? 1 : Math.min(1, (len - 12) / 150) };
  };
  const onUp = () => {
    const aim = uiRef.current.aim;
    dragRef.current = null;
    uiRef.current.aim = null;
    if (aim) R.launch(run, aim.angle, aim.power);
  };
  const onCancel = () => {
    dragRef.current = null;
    uiRef.current.aim = null;
  };

  const cost = R.summonCost(run);
  const full = R.usedSpace(run) >= R.space(run) && !run.spin;
  const hovered = hoverId ? run.table.heroes.find((h) => h.id === hoverId) : undefined;
  const pendingOrbs = run.queue.length;
  const fightLabel = run.spin || run.table.moving ? '대기…' : pendingOrbs ? `오브 ${pendingOrbs}개 남음` : '전투!';
  const inBattle = run.mode === 'battle';
  const npc = (k: keyof typeof NPC_POS) => ({ left: NPC_POS[k].x * 2 - 34, top: 112 + NPC_POS[k].y * 1.62 - 58 });

  return (
    <div className="viewport">
      <div className={`stage ${inBattle ? 'battle' : ''}`} style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <canvas ref={fieldRef} className="field" />
        <TopBar
          run={run}
          muted={muted}
          onMute={() => {
            sound.muted = !muted;
            setMuted(!muted);
          }}
          stars={meta.stars}
          onStars={() => setPanel('stars')}
          onCodex={() => setPanel('codex')}
          onMenu={() => setPanel('menu')}
        />
        {run.mode === 'prep' && (
          <>
            <button className={`npc ${R.anyPromotion(run) ? 'hot' : ''}`} style={npc('trainer')} onClick={() => setPanel('trainer')}>
              {R.anyPromotion(run) ? '전직 가능!' : '전직'} <kbd>T</kbd>
            </button>
            <button className="npc" style={npc('shop')} onClick={() => setPanel('shop')}>
              상점 <kbd>S</kbd>
            </button>
            <button className="npc" style={npc('scout')} onClick={() => setPanel('scout')}>
              정찰병
            </button>
          </>
        )}

        <section className="deck" inert={inBattle}>
          <div className="left">
            <div className="left-top">
              <div className="gold-box">
                <i className="coin" /> {run.gold}
              </div>
              <button className="btn" onClick={() => setPanel('patterns')}>
                패턴
              </button>
            </div>
            <canvas ref={slotRef} className="slot" />
            <button className="btn summon" disabled={!R.canSummon(run)} onClick={() => R.summon(run)}>
              {full ? (
                '자리 없음'
              ) : (
                <>
                  소환{' '}
                  <span>
                    <i className="coin" /> {cost || '무료'}
                  </span>
                </>
              )}
            </button>
            <small className="under">{full ? '합체·전직·희생으로 자리를 비우세요' : `Space · 다음 ${cost + 30}골드`}</small>
          </div>

          <div className="mid">
            <div className="space-tag">
              자리 {R.usedSpace(run)}/{R.space(run)}
            </div>
            <canvas
              ref={tableRef}
              className={`table ${sacrificing ? 'sac' : R.canLaunch(run) ? 'aim' : ''}`}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onCancel}
              onPointerLeave={() => !dragRef.current && setHoverId(null)}
            />
            {(run.caption || (run.wave === 1 && R.canLaunch(run))) && (
              <div className="caption">{run.caption?.text ?? '왼쪽으로 당겼다 놓아 쏘세요'}</div>
            )}
            <div className="tools">
              <button className={`btn small toggle ${fullPower ? 'on' : ''}`} aria-pressed={fullPower} onClick={() => setFullPower(!fullPower)}>
                풀파워 <i />
              </button>
              <button className="btn small" disabled={!R.canLaunch(run)} onClick={() => R.autoLaunch(run)}>
                자동 발사 <kbd>A</kbd>
              </button>
              <ItemSlots run={run} />
              <button
                className={`btn small danger ${sacrificing ? 'on' : ''} ${full && !sacrificing && run.gold >= cost ? 'nudge' : ''}`}
                disabled={!R.canSacrifice(run)}
                onClick={() => {
                  setSacrificing(!sacrificing);
                  if (sacrificing) run.caption = null;
                  else R.say(run, '희생할 오브를 고르세요. 나머지가 사방으로 튕깁니다.', 5);
                }}
              >
                {sacrificing ? '취소' : '희생'}
              </button>
            </div>
          </div>

          <div className="right">
            {hovered ? <HeroCard hero={hovered} run={run} /> : <Report run={run} />}
            <button className="btn fight" disabled={!R.canFight(run)} onClick={fight}>
              {fightLabel}
              <small>웨이브 {run.wave}</small>
            </button>
            <small className="under">Enter</small>
          </div>
        </section>

        {inBattle && <BattleBar run={run} onSpeed={cycleSpeed} />}

        {screen === 'game' && (
          <>
            {run.merges.length > 0 && (
              <MergeModal
                key={run.merges[0].heroId + run.merges[0].newLevel}
                merge={run.merges[0]}
                more={run.merges.length - 1}
                owned={run.table.heroes.find((h) => h.id === run.merges[0].heroId)?.traits ?? []}
                onPick={(id) => R.pickTrait(run, id)}
              />
            )}
            {run.hackOffer && run.mode === 'prep' && <HackModal offer={run.hackOffer} start={run.wave === 1} onPick={(id) => R.pickHack(run, id)} />}
            {(run.mode === 'gameover' || run.mode === 'victory') && (
              <EndModal
                run={run}
                meta={meta}
                onStars={() => setPanel('stars')}
                onNew={startNew}
                onEndless={() => {
                  R.continueEndless(run);
                  redraw();
                }}
              />
            )}
          </>
        )}
        {screen === 'title' && (
          <TitleScreen
            saved={saved}
            meta={meta}
            onContinue={() => saved && start(saved)}
            onNew={startNew}
            onStars={() => setPanel('stars')}
            onCodex={() => setPanel('codex')}
          />
        )}
        {panel === 'shop' && (
          <ShopModal
            run={run}
            onBuy={(id) => R.buyCharm(run, id) && redraw()}
            onUpgrade={(id) => R.upgradeCharm(run, id) && redraw()}
            onSell={(id) => R.sellCharm(run, id) && redraw()}
            onReroll={() => R.rerollShop(run) && redraw()}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === 'trainer' && <PromoteModal run={run} onPromote={(id) => R.promote(run, id) && setPanel(null)} onClose={() => setPanel(null)} />}
        {panel === 'stars' && <StarTree meta={meta} onUnlock={light} onClose={() => setPanel(null)} />}
        {panel === 'scout' && <ScoutModal run={run} onClose={() => setPanel(null)} />}
        {panel === 'patterns' && <PatternsModal onClose={() => setPanel(null)} />}
        {panel === 'codex' && <CodexModal onClose={() => setPanel(null)} />}
        {panel === 'menu' && (
          <Modal title="메뉴" onClose={() => setPanel(null)}>
            <div className="menu">
              <button className="btn huge" onClick={() => setPanel(null)}>
                계속하기
              </button>
              <button className="btn huge" onClick={toTitle}>
                타이틀로
                <small>{inBattle ? '이번 전투 시작 전부터 이어집니다' : '자동 저장됩니다'}</small>
              </button>
            </div>
          </Modal>
        )}
      </div>
      <div className="rotate">화면을 가로로 돌리면 크게 볼 수 있어요</div>
    </div>
  );
}
