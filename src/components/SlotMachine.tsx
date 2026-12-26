import React, { useEffect, useRef, useState } from 'react';
import { ALL_SLOT_SYMBOLS, HERO_CLASSES } from '../data/classes';
import { generateSlotGrid, spinSlotMachine } from '../data/patterns';
import { sound } from '../engine/audio';
import { HackId, QueuedHero, SlotSpinResult, SlotSymbol } from '../types/game';
import { HeroIcon } from './HeroIcon';

interface SlotMachineProps {
  wave: number;
  gold: number;
  freeSpinsLeft: number;
  rerollCost: number;
  hacks: HackId[];
  queuedHeroes: QueuedHero[];
  onSpinComplete: (result: SlotSpinResult, usedFreeSpin: boolean, costPaid: number) => void;
  onProceedToBounce: () => void;
}

export const SlotMachine: React.FC<SlotMachineProps> = ({
  wave,
  gold,
  freeSpinsLeft,
  rerollCost,
  hacks,
  queuedHeroes,
  onSpinComplete,
  onProceedToBounce,
}) => {
  const [displayGrid, setDisplayGrid] = useState<SlotSymbol[][]>(() => generateSlotGrid(hacks));
  const [spinning, setSpinning] = useState(false);
  const [lockedCols, setLockedCols] = useState<number>(5);
  const [lastResult, setLastResult] = useState<SlotSpinResult | null>(null);
  const [hasSpunThisWave, setHasSpunThisWave] = useState(false);
  const spinIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinIntervalRef.current !== null) {
        window.clearInterval(spinIntervalRef.current);
      }
    };
  }, []);

  // Reset local display state on wave change
  useEffect(() => {
    setLastResult(null);
    setHasSpunThisWave(false);
    setLockedCols(5);
  }, [wave]);

  const canSpin = !spinning && (freeSpinsLeft > 0 || gold >= rerollCost);

  const handleSpin = () => {
    if (!canSpin) return;
    const useFree = freeSpinsLeft > 0;
    const costPaid = useFree ? 0 : rerollCost;
    const result = spinSlotMachine(hacks);

    setSpinning(true);
    setLockedCols(0);
    setLastResult(null);

    const startTime = performance.now();
    const colStopTimes = [420, 620, 820, 1020, 1240];
    let stoppedCount = 0;

    if (spinIntervalRef.current !== null) {
      window.clearInterval(spinIntervalRef.current);
    }

    const tickInterval = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      let newStopped = 0;
      for (const t of colStopTimes) {
        if (elapsed >= t) newStopped++;
      }

      if (newStopped > stoppedCount) {
        for (let c = stoppedCount; c < newStopped; c++) {
          sound.reelStop(c);
        }
        stoppedCount = newStopped;
        setLockedCols(newStopped);
      } else {
        sound.slotTick();
      }

      setDisplayGrid((prev) =>
        prev.map((row, rIdx) =>
          row.map((_, cIdx) => {
            if (cIdx < newStopped) {
              return result.grid[rIdx][cIdx];
            }
            return ALL_SLOT_SYMBOLS[Math.floor(Math.random() * ALL_SLOT_SYMBOLS.length)];
          })
        )
      );

      if (newStopped >= 5) {
        window.clearInterval(tickInterval);
        spinIntervalRef.current = null;
        setDisplayGrid(result.grid);
        setSpinning(false);
        setLastResult(result);
        setHasSpunThisWave(true);

        if (result.dragonAwakened) {
          sound.dragonJackpot();
        } else if (result.matches.length > 0) {
          sound.slotWin(result.matches.length);
        } else if (result.pityD20Roll !== undefined) {
          sound.d20Roll(result.pityD20Roll >= 20);
        }

        onSpinComplete(result, useFree, costPaid);
      }
    }, 55);
    spinIntervalRef.current = tickInterval;
  };

  // Highlight matched cells
  const matchedCellMap = new Map<string, string>();
  if (lastResult && !spinning) {
    for (const m of lastResult.matches) {
      for (const c of m.matchedCells) {
        const key = `${c.row},${c.col}`;
        if (!matchedCellMap.has(key)) matchedCellMap.set(key, m.color);
      }
    }
  }

  return (
    <div className="slot-panel">
      <div className="slot-header">
        <div>
          <span className="phase-kicker">PHASE 1 · 5×3 TAVERN SLOT</span>
          <h2 className="slot-title">영웅 소환 슬롯머신 (29 패턴)</h2>
        </div>
        <div className="slot-meta-badges">
          <span className="meta-pill gold">무료 스핀: {freeSpinsLeft}</span>
          <span className="meta-pill purple">와일드 🐉 5칸 = 고대 홍룡 각성</span>
        </div>
      </div>

      {/* 5x3 Ornate Slot Grid + SVG Payline Overlay */}
      <div className="slot-machine-frame">
        <div className="slot-grid">
          {displayGrid.map((row, r) =>
            row.map((sym, c) => {
              const isSpinningCol = spinning && c >= lockedCols;
              const matchColor = matchedCellMap.get(`${r},${c}`);
              const def = HERO_CLASSES[sym];
              return (
                <div
                  key={`${r}-${c}`}
                  className={`slot-cell ${isSpinningCol ? 'spinning' : ''} ${matchColor ? 'matched' : ''} ${
                    sym === 'dragon' ? 'wild-cell' : ''
                  }`}
                  style={
                    matchColor
                      ? {
                          borderColor: matchColor,
                          boxShadow: `0 0 18px ${matchColor}88, inset 0 0 12px ${matchColor}44`,
                        }
                      : undefined
                  }
                >
                  <HeroIcon classId={sym} size={46} />
                  <span className="slot-cell-name" style={{ color: def.accentColor }}>
                    {def.nameKo}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* SVG Paylines Overlay */}
        {lastResult && !spinning && lastResult.matches.length > 0 && (
          <svg className="slot-paylines-svg" viewBox="0 0 500 300" preserveAspectRatio="none">
            {lastResult.matches.slice(0, 6).map((m, idx) => {
              const pts = m.matchedCells
                .map((c) => `${c.col * 100 + 50},${c.row * 100 + 50}`)
                .join(' ');
              return (
                <polyline
                  key={`${m.paylineId}-${idx}`}
                  points={pts}
                  fill="none"
                  stroke={m.color}
                  strokeWidth={m.isDragonJackpot ? 7 : 4.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.85}
                />
              );
            })}
          </svg>
        )}
      </div>

      {/* Spin Results Banner */}
      <div className="slot-result-box">
        {spinning ? (
          <div className="slot-result-empty">🎲 5×3 릴이 회전 중입니다... 패턴을 맞추는 중!</div>
        ) : lastResult ? (
          <div className="slot-result-content">
            {lastResult.dragonAwakened && (
              <div className="jackpot-banner">🐉 DRAGON JACKPOT! 전설의 고대 홍룡이 소환되었습니다!</div>
            )}
            {lastResult.matches.length > 0 ? (
              <div className="match-chips">
                {lastResult.matches.map((m, i) => (
                  <span
                    key={`${m.paylineId}-${i}`}
                    className="match-chip"
                    style={{ borderColor: m.color, color: m.color }}
                  >
                    {m.paylineNameKo} → {HERO_CLASSES[m.symbol].nameKo} Lv.{m.summonLevel}
                  </span>
                ))}
                {lastResult.bonusGold > 0 && (
                  <span className="match-chip gold-chip">초과 보너스 +{lastResult.bonusGold}G</span>
                )}
              </div>
            ) : (
              <div className="pity-banner">
                🎲 <strong>DM 구제 주사위 (d20 = {lastResult.pityD20Roll})!</strong> 패턴이 부족해 DM이 영웅 지원군과{' '}
                +{lastResult.bonusGold}G를 보냈습니다.
              </div>
            )}
          </div>
        ) : (
          <div className="slot-result-empty">
            레버를 당겨 이번 웨이브에 발사할 D&amp;D 영웅들을 소환하세요! (같은 영웅·같은 레벨을 테이블에서 충돌시키면 합체!)
          </div>
        )}
      </div>

      {/* Queued Heroes Tray */}
      <div className="queue-tray">
        <div className="queue-label">발사 대기열 ({queuedHeroes.length}명)</div>
        <div className="queue-items">
          {queuedHeroes.length === 0 ? (
            <span className="queue-empty">아직 소환된 영웅이 없습니다</span>
          ) : (
            queuedHeroes.map((q) => (
              <div key={q.id} className={`queue-chip ${q.fromJackpot ? 'jackpot' : ''}`}>
                <HeroIcon classId={q.classId} size={32} level={q.level} showBadge />
                <span>{HERO_CLASSES[q.classId].nameKo}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="slot-actions">
        <button
          className="btn-primary spin-btn"
          disabled={!canSpin}
          onClick={handleSpin}
        >
          {spinning
            ? '🎰 회전 중...'
            : freeSpinsLeft > 0
              ? `🎰 무료 레버 당기기 (${freeSpinsLeft}회)`
              : `🎰 추가 소환 스핀 (${rerollCost}G)`}
        </button>

        <button
          className="btn-emerald proceed-btn"
          disabled={spinning || (!hasSpunThisWave && queuedHeroes.length === 0)}
          onClick={onProceedToBounce}
        >
          🎯 바운스 테이블로 이동 ({queuedHeroes.length}명 발사) →
        </button>
      </div>
    </div>
  );
};
