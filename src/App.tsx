import React, { useCallback, useEffect, useRef, useState } from 'react';
import { HeroIcon } from './components/HeroIcon';
import { Sidebar } from './components/Sidebar';
import { SlotMachine } from './components/SlotMachine';
import { TableCanvas } from './components/TableCanvas';
import {
  CodexModal,
  FeatChoiceModal,
  ShopModal,
  TitleScreen,
} from './components/UpgradeModals';
import { HERO_CLASSES } from './data/classes';
import { nextUid } from './data/patterns';
import { ALL_CHARMS, ALL_HACKS, CHARMS, HACKS } from './data/upgrades';
import { getRegionForWave, getWaveDef } from './data/waves';
import { sound } from './engine/audio';
import { BattleState, createBattleState } from './engine/battle';
import {
  BounceSimulationState,
  createBounceState,
  launchHeroOntoTable,
  triggerSacrificeBlast,
} from './engine/physics';
import {
  CharmId,
  D20Event,
  FeatDef,
  GamePhase,
  HackId,
  HeroEntity,
  PendingMergeChoice,
  QueuedHero,
  ShopItem,
  SlotSpinResult,
} from './types/game';

const INITIAL_GOLD = 35;
const INITIAL_HEARTS = 3;
const REROLL_COST = 20;
const SHOP_REFRESH_COST = 15;

function generateShopItems(ownedHacks: HackId[], ownedCharms: CharmId[]): ShopItem[] {
  const availHacks = ALL_HACKS.filter((h) => !ownedHacks.includes(h.id));
  const availCharms = ALL_CHARMS.filter((c) => !ownedCharms.includes(c.id));

  const shuffle = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5);
  const pickedHacks = shuffle(availHacks).slice(0, 2);
  const pickedCharms = shuffle(availCharms).slice(0, 2);

  return [
    ...pickedHacks.map((h): ShopItem => ({ kind: 'hack', id: h.id, purchased: false })),
    ...pickedCharms.map((c): ShopItem => ({ kind: 'charm', id: c.id, purchased: false })),
  ];
}

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [wave, setWave] = useState<number>(1);
  const [hearts, setHearts] = useState<number>(INITIAL_HEARTS);
  const [gold, setGold] = useState<number>(INITIAL_GOLD);
  const [freeSpinsLeft, setFreeSpinsLeft] = useState<number>(1);
  const [hacks, setHacks] = useState<HackId[]>([]);
  const [charms, setCharms] = useState<CharmId[]>([]);
  const [queuedHeroes, setQueuedHeroes] = useState<QueuedHero[]>([]);
  const [heroesSnapshot, setHeroesSnapshot] = useState<HeroEntity[]>([]);
  const [selectedHeroId, setSelectedHeroId] = useState<string | null>(null);
  const [pendingMerges, setPendingMerges] = useState<PendingMergeChoice[]>([]);
  const [d20Banner, setD20Banner] = useState<D20Event | null>(null);
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [battleSpeed, setBattleSpeed] = useState<1 | 2>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [showCodex, setShowCodex] = useState<boolean>(false);
  const [hasLaunchedThisWave, setHasLaunchedThisWave] = useState<boolean>(false);
  const [battleHud, setBattleHud] = useState({ killed: 0, total: 0, aliveHeroes: 0, distanceMeters: 0 });
  const [retryNotice, setRetryNotice] = useState<string | null>(null);
  const [endlessUnlocked, setEndlessUnlocked] = useState<boolean>(false);

  const bounceRef = useRef<BounceSimulationState>(createBounceState([]));
  const battleRef = useRef<BattleState | null>(null);

  // Auto-hide d20 banner toast after 3.2s
  useEffect(() => {
    if (!d20Banner) return;
    const t = window.setTimeout(() => setD20Banner(null), 3200);
    return () => window.clearTimeout(t);
  }, [d20Banner]);

  const startNewRun = () => {
    bounceRef.current = createBounceState([]);
    battleRef.current = null;
    setWave(1);
    setHearts(INITIAL_HEARTS);
    setGold(INITIAL_GOLD);
    setFreeSpinsLeft(1);
    setHacks([]);
    setCharms([]);
    setQueuedHeroes([]);
    setHeroesSnapshot([]);
    setSelectedHeroId(null);
    setPendingMerges([]);
    setD20Banner(null);
    setShopItems([]);
    setHasLaunchedThisWave(false);
    setRetryNotice(null);
    setEndlessUnlocked(false);
    setPhase('SUMMON');
  };

  const handleToggleMute = () => {
    const next = !muted;
    sound.muted = next;
    setMuted(next);
  };

  const handleSpinComplete = (
    result: SlotSpinResult,
    usedFreeSpin: boolean,
    costPaid: number
  ) => {
    if (usedFreeSpin) {
      setFreeSpinsLeft((n) => Math.max(0, n - 1));
    }
    setGold((g) => g - costPaid + result.bonusGold);
    setQueuedHeroes((prev) => [...prev, ...result.summonedHeroes]);
    if (result.pityD20Roll !== undefined && result.pityD20Roll >= 20) {
      setD20Banner({
        id: nextUid('d20'),
        roll: result.pityD20Roll,
        titleKo: `NATURAL ${result.pityD20Roll}! DM의 전설 소환!`,
        descKo: '고대 홍룡이 지원군으로 합류했습니다!',
        isNat20: true,
        isNat1: false,
      });
    }
  };

  const handleProceedToBounce = () => {
    // Prepare bounce state preserving existing persistent heroes
    bounceRef.current = createBounceState(bounceRef.current.heroes);
    setHeroesSnapshot([...bounceRef.current.heroes]);
    setHasLaunchedThisWave(false);
    setRetryNotice(null);
    setPhase('BOUNCE');
  };

  const handleHeroLaunched = useCallback((launchedQueuedId: string) => {
    setQueuedHeroes((prev) => prev.filter((q) => q.id !== launchedQueuedId));
    setHasLaunchedThisWave(true);
  }, []);

  const handleBounceSync = useCallback(() => {
    if (phase === 'BOUNCE') {
      const b = bounceRef.current;
      if (b.goldEarned > 0) {
        const earned = b.goldEarned;
        b.goldEarned = 0;
        setGold((g) => g + earned);
      }
      if (b.pendingMerges.length > 0) {
        const newChoices = [...b.pendingMerges];
        b.pendingMerges = [];
        setPendingMerges((prev) => [...prev, ...newChoices]);
      }
      if (b.d20Events.length > 0) {
        const latest = b.d20Events[b.d20Events.length - 1];
        b.d20Events = [];
        setD20Banner(latest);
      }
      setHeroesSnapshot([...b.heroes]);
    } else if (phase === 'BATTLE' && battleRef.current) {
      const btl = battleRef.current;
      setHeroesSnapshot([...btl.heroes]);
      setBattleHud({
        killed: btl.killedCount,
        total: btl.totalEnemiesCount,
        aliveHeroes: btl.heroes.filter((h) => h.alive).length,
        distanceMeters: Math.floor(btl.distanceMeters),
      });
    }
  }, [phase]);

  const handleSelectFeat = (feat: FeatDef) => {
    const current = pendingMerges[0];
    if (!current) return;
    const targetHero = bounceRef.current.heroes.find((h) => h.id === current.heroId);
    if (targetHero) {
      targetHero.feats.push(feat.id);
    }
    sound.buyItem();
    setPendingMerges((prev) => prev.slice(1));
    setHeroesSnapshot([...bounceRef.current.heroes]);
  };

  const handleSacrificeHero = (heroId: string) => {
    if (phase !== 'BOUNCE' || bounceRef.current.heroes.length < 2) return;
    const res = triggerSacrificeBlast(bounceRef.current, heroId, hacks);
    if (!res) return;
    if (res.refundClassId) {
      setQueuedHeroes((prev) => [
        ...prev,
        { id: nextUid('refund'), classId: res.refundClassId!, level: 1 },
      ]);
    }
    if (selectedHeroId === heroId) setSelectedHeroId(null);
    setHeroesSnapshot([...bounceRef.current.heroes]);
  };

  const handleAutoLaunchNext = () => {
    if (phase !== 'BOUNCE' || queuedHeroes.length === 0 || pendingMerges.length > 0) return;
    const next = queuedHeroes[0];
    // Aim smartly toward a same-class same-level twin if one exists, else center d20 / pads!
    const twin = bounceRef.current.heroes.find(
      (h) => h.classId === next.classId && h.level === next.level
    );
    let vx: number;
    let vy: number;
    if (twin) {
      const dx = twin.x - 360;
      const dy = twin.y - (540 - 62);
      const d = Math.max(1, Math.hypot(dx, dy));
      vx = (dx / d) * 760;
      vy = Math.min(-240, (dy / d) * 760);
    } else {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.85;
      const spd = 680 + Math.random() * 170;
      vx = Math.cos(angle) * spd;
      vy = Math.sin(angle) * spd;
    }

    launchHeroOntoTable(
      bounceRef.current,
      next.classId,
      next.level,
      vx,
      vy,
      hacks,
      !hasLaunchedThisWave
    );
    handleHeroLaunched(next.id);
    setHeroesSnapshot([...bounceRef.current.heroes]);
  };

  const handleStartBattle = () => {
    if (bounceRef.current.heroes.length === 0) return;
    // Save final positions before battle
    for (const h of bounceRef.current.heroes) {
      h.homeX = h.x;
      h.homeY = h.y;
    }
    const btl = createBattleState(bounceRef.current.heroes, wave, charms, hacks);
    battleRef.current = btl;
    setBattleHud({
      killed: 0,
      total: btl.totalEnemiesCount,
      aliveHeroes: btl.heroes.length,
      distanceMeters: 0,
    });
    setHeroesSnapshot([...btl.heroes]);
    setPhase('BATTLE');
  };

  const handleBattleEnd = useCallback(
    (victory: boolean, goldEarned: number, reasonKo?: string) => {
      // Persist any permanent kill bonuses (like Bloodlust feat) back to table heroes!
      if (battleRef.current) {
        const btlMap = new Map(battleRef.current.heroes.map((h) => [h.id, h]));
        for (const th of bounceRef.current.heroes) {
          const bh = btlMap.get(th.id);
          if (bh) th.killAtkBonus = bh.killAtkBonus;
        }
      }

      setGold((g) => g + goldEarned);

      if (victory) {
        if (wave === 20 && !endlessUnlocked) {
          setPhase('VICTORY');
          return;
        }
        setShopItems(generateShopItems(hacks, charms));
        setPhase('SHOP');
      } else {
        setHearts((prevHearts) => {
          const nextHearts = prevHearts - 1;
          if (nextHearts <= 0) {
            setPhase('GAMEOVER');
          } else {
            // Retry same wave with bonus spin & consolation gold!
            setRetryNotice(
              `${reasonKo ?? '방어선 돌파!'} 하트 -1 (남은 목숨 ${nextHearts}/3). 보너스 스핀과 +20G로 재도전하세요!`
            );
            setGold((g) => g + 20);
            setFreeSpinsLeft(hacks.includes('free_first_reroll') ? 2 : 1);
            setPhase('SUMMON');
          }
          return Math.max(0, nextHearts);
        });
      }
    },
    [wave, endlessUnlocked, hacks, charms]
  );

  const handleBuyShopItem = (item: ShopItem) => {
    const def = item.kind === 'hack' ? HACKS[item.id as HackId] : CHARMS[item.id as CharmId];
    if (item.purchased || gold < def.cost) return;

    setGold((g) => g - def.cost);
    if (item.kind === 'hack') {
      setHacks((prev) => [...prev, item.id as HackId]);
    } else {
      setCharms((prev) => [...prev, item.id as CharmId]);
    }
    setShopItems((prev) =>
      prev.map((it) => (it.kind === item.kind && it.id === item.id ? { ...it, purchased: true } : it))
    );
    sound.buyItem();
  };

  const handleRefreshShop = () => {
    if (gold < SHOP_REFRESH_COST) return;
    setGold((g) => g - SHOP_REFRESH_COST);
    setShopItems(generateShopItems(hacks, charms));
    sound.slotTick();
  };

  const handleNextWave = () => {
    const nextW = wave + 1;
    setWave(nextW);
    setFreeSpinsLeft(hacks.includes('free_first_reroll') ? 2 : 1);
    setRetryNotice(null);
    setPhase('SUMMON');
  };

  const handleContinueEndless = () => {
    setEndlessUnlocked(true);
    setShopItems(generateShopItems(hacks, charms));
    setPhase('SHOP');
  };

  const region = getRegionForWave(wave);
  const waveDef = getWaveDef(wave);

  if (phase === 'TITLE') {
    return (
      <div className="app-root">
        <TitleScreen onStart={startNewRun} onOpenCodex={() => setShowCodex(true)} />
        {showCodex && <CodexModal onClose={() => setShowCodex(false)} />}
      </div>
    );
  }

  return (
    <div className="app-root">
      {/* Top HUD Bar */}
      <header className="top-hud">
        <div className="hud-brand">
          <span className="brand-title">🎲 DUNGEON SLOT BOUNCE</span>
          <span className="region-pill" style={{ borderColor: region.themeColor, color: region.themeColor }}>
            {region.nameKo}
          </span>
          <span className={`wave-pill ${waveDef.isBossWave ? 'boss' : ''}`}>
            Wave {wave}{wave <= 20 ? '/20' : ' (무한)'} · {waveDef.titleKo}
          </span>
        </div>

        <div className="hud-stats">
          <div className="hud-pill hearts" title="남은 목숨 (패배 시 재도전 기회)">
            {'❤️'.repeat(hearts)}
            {'🖤'.repeat(Math.max(0, INITIAL_HEARTS - hearts))}
          </div>
          <div className="hud-pill gold">🪙 {gold}G</div>
          {phase === 'BATTLE' && (
            <button
              className={`btn-hud ${battleSpeed === 2 ? 'active' : ''}`}
              onClick={() => setBattleSpeed((s) => (s === 1 ? 2 : 1))}
            >
              ⏩ {battleSpeed}× 배속
            </button>
          )}
          <button className="btn-hud" onClick={() => setShowCodex(true)}>
            📖 도감
          </button>
          <button className="btn-hud" onClick={handleToggleMute}>
            {muted ? '🔇 음소거' : '🔊 사운드'}
          </button>
          <button className="btn-hud subtle" onClick={startNewRun}>
            ↺ 새 게임
          </button>
        </div>
      </header>

      {/* Retry Notice Banner */}
      {retryNotice && (
        <div className="retry-banner">
          ⚠️ {retryNotice}
        </div>
      )}

      {/* d20 Critical Event Toast */}
      {d20Banner && (
        <div className={`d20-toast ${d20Banner.isNat20 ? 'nat20' : d20Banner.isNat1 ? 'nat1' : ''}`}>
          <span className="d20-die">{d20Banner.roll}</span>
          <div>
            <strong>{d20Banner.titleKo}</strong>
            <div>{d20Banner.descKo}</div>
          </div>
        </div>
      )}

      {/* Main Content Grid */}
      <main className="main-layout">
        <div className="stage-column">
          {phase === 'SUMMON' && (
            <SlotMachine
              wave={wave}
              gold={gold}
              freeSpinsLeft={freeSpinsLeft}
              rerollCost={REROLL_COST}
              hacks={hacks}
              queuedHeroes={queuedHeroes}
              onSpinComplete={handleSpinComplete}
              onProceedToBounce={handleProceedToBounce}
            />
          )}

          {(phase === 'BOUNCE' || phase === 'BATTLE') && (
            <div className="arena-shell">
              {/* Arena Top Action Bar */}
              <div className="arena-toolbar">
                {phase === 'BOUNCE' ? (
                  <>
                    <div className="arena-status">
                      <span className="phase-tag bounce">PHASE 2 · 물리 바운스 &amp; 합체</span>
                      <span className="hint-text">
                        {queuedHeroes.length > 0
                          ? `발사 대기: ${queuedHeroes.length}명 — 아래로 당겨 쏘아 패드·중앙 d20·같은 영웅 충돌을 노리세요!`
                          : '모든 영웅 발사 완료! 준비되었다면 전투를 개시하세요.'}
                      </span>
                    </div>
                    <div className="arena-btns">
                      {queuedHeroes.length > 0 && (
                        <button
                          className="btn-secondary small"
                          disabled={pendingMerges.length > 0}
                          onClick={handleAutoLaunchNext}
                        >
                          ⚡ 1명 자동 발사
                        </button>
                      )}
                      <button
                        className="btn-emerald small"
                        disabled={heroesSnapshot.length === 0 || pendingMerges.length > 0}
                        onClick={handleStartBattle}
                      >
                        ⚔️ 던전 진군 개시! {queuedHeroes.length > 0 ? `(대기 ${queuedHeroes.length}명 보관)` : ''}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="arena-status">
                      <span className="phase-tag battle">PHASE 3 · 횡스크롤 던전 진군</span>
                      <span className="hint-text">
                        진군: <strong>{battleHud.distanceMeters}m</strong> · 처치: <strong>{battleHud.killed} / {battleHud.total}</strong> · 생존: <strong>{battleHud.aliveHeroes}명</strong>
                      </span>
                    </div>
                    <div className="wave-progress-wrap">
                      <div
                        className="wave-progress-fill"
                        style={{
                          width: `${battleHud.total > 0 ? (battleHud.killed / battleHud.total) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </>
                )}
              </div>

              <TableCanvas
                phase={phase}
                wave={wave}
                battleSpeed={battleSpeed}
                hacks={hacks}
                charms={charms}
                bounceRef={bounceRef}
                battleRef={battleRef}
                queuedHeroes={queuedHeroes}
                selectedHeroId={selectedHeroId}
                paused={pendingMerges.length > 0 || showCodex}
                hasLaunchedThisWave={hasLaunchedThisWave}
                onSelectHero={setSelectedHeroId}
                onHeroLaunched={handleHeroLaunched}
                onBounceSync={handleBounceSync}
                onBattleEnd={handleBattleEnd}
              />

              {/* Launch Queue Bar beneath Canvas during Bounce Phase */}
              {phase === 'BOUNCE' && (
                <div className="bounce-queue-bar">
                  <span className="queue-bar-label">발사 대기열:</span>
                  {queuedHeroes.length === 0 ? (
                    <span className="muted">비어 있음 — 우측 영웅을 클릭해 💥 희생 폭발을 쓰거나 전투를 개시하세요!</span>
                  ) : (
                    <div className="queue-bar-list">
                      {queuedHeroes.map((q, idx) => (
                        <div key={q.id} className={`queue-pill ${idx === 0 ? 'next-up' : ''}`}>
                          <HeroIcon classId={q.classId} size={26} level={q.level} showBadge />
                          <span>
                            {idx === 0 ? '▶ ' : ''}
                            {HERO_CLASSES[q.classId].nameKo}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {phase === 'SHOP' && (
            <ShopModal
              waveCleared={wave}
              gold={gold}
              items={shopItems}
              ownedHacks={hacks}
              ownedCharms={charms}
              refreshCost={SHOP_REFRESH_COST}
              onBuy={handleBuyShopItem}
              onRefresh={handleRefreshShop}
              onNextWave={handleNextWave}
            />
          )}
        </div>

        {/* Right Tactical Sidebar */}
        <Sidebar
          phase={phase}
          heroes={heroesSnapshot}
          selectedHeroId={selectedHeroId}
          hacks={hacks}
          charms={charms}
          onSelectHero={setSelectedHeroId}
          onSacrificeHero={handleSacrificeHero}
        />
      </main>

      {/* Merge Feat Selection Modal */}
      {pendingMerges.length > 0 && (
        <FeatChoiceModal
          choice={pendingMerges[0]}
          remainingCount={pendingMerges.length}
          onSelect={handleSelectFeat}
        />
      )}

      {/* Codex Guide Modal */}
      {showCodex && <CodexModal onClose={() => setShowCodex(false)} />}

      {/* Campaign Victory Overlay */}
      {phase === 'VICTORY' && (
        <div className="modal-backdrop">
          <div className="modal-card end-modal victory">
            <div className="modal-kicker">🏆 DUNGEON CONQUERED!</div>
            <h2>고대 홍룡 티아맷 토벌 완료!</h2>
            <p>
              4개 던전 지역과 20웨이브를 모두 정복했습니다!<br />
              최종 보유 스쿼드 {heroesSnapshot.length}명 · DM 핵 {hacks.length}개 · 매직 참 {charms.length}개
            </p>
            <div className="end-actions">
              <button className="btn-primary" onClick={handleContinueEndless}>
                🔥 무한 심연 모드 (Wave 21+) 도전!
              </button>
              <button className="btn-secondary" onClick={startNewRun}>
                ↺ 처음부터 새 원정
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {phase === 'GAMEOVER' && (
        <div className="modal-backdrop">
          <div className="modal-card end-modal gameover">
            <div className="modal-kicker">💀 EXPEDITION FALLEN</div>
            <h2>던전 방어선이 무너졌습니다</h2>
            <p>
              최종 도달 기록: <strong>Wave {wave} ({region.nameKo})</strong><br />
              DM 핵과 바운스 합체 조합을 바꿔 다시 도전해 보세요!
            </p>
            <div className="end-actions">
              <button className="btn-primary" onClick={startNewRun}>
                ⚔️ 다시 원정 떠나기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
