import React, { useEffect, useMemo, useState } from 'react';
import { LABORS } from '../engine/data/labors.js';
import { CARDS } from '../engine/data/cards.js';
import { RELICS } from '../engine/data/relics.js';
import { syncCombatToRun, claimRewardAndAdvance } from '../engine/runEngine.js';
import { playCard, endPlayerTurn } from '../engine/combatEngine.js';
import HandBar from './HandBar.jsx';
import RewardModal from './RewardModal.jsx';

function getCardLabel(cardId) {
  const entry = CARDS?.[cardId];
  if (!entry) return cardId;
  return typeof entry === 'string' ? entry : entry.name || cardId;
}

function getCardCost(cardId) {
  const entry = CARDS?.[cardId];
  if (!entry || typeof entry === 'string') return 0;
  return Number(entry.cost ?? 0);
}

function getCardDescription(cardId) {
  const entry = CARDS?.[cardId];
  if (!entry || typeof entry === 'string') return '';
  return entry.description || entry.desc || '';
}

function getRelicLabel(relicId) {
  const entry = RELICS?.[relicId];
  if (!entry) return relicId;
  return typeof entry === 'string' ? entry : entry.name || relicId;
}

export default function BattleBoard({
  runId,
  initialRunState,
  onSaveRun,
  onRestartNewRun,
  saving = false,
}) {
  const [runState, setRunState] = useState(initialRunState);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setRunState(initialRunState);
  }, [initialRunState]);

  const labor = useMemo(() => {
    if (!runState) return null;
    const idx = Math.max(0, Math.min(Number(runState.laborIndex ?? 0), LABORS.length - 1));
    return LABORS[idx];
  }, [runState]);

  if (!runState || !runState.combat) {
    return (
      <div className="battle-empty">
        <p>진행 중인 런 상태가 없습니다. <strong>새 런 시작</strong>을 눌러 주세요.</p>
      </div>
    );
  }

  const combat = runState.combat;
  const isCombatActive = runState.runStatus === 'in_progress' && combat.phase === 'player_turn';

  const enemyPattern = combat.enemy?.pattern || [];
  const nextAction =
    enemyPattern.length > 0
      ? enemyPattern[(combat.enemy?.patternIndex ?? 0) % enemyPattern.length]
      : null;

  const formattedHand = (combat.hand || []).map((cardId, idx) => ({
    id: cardId,
    index: idx,
    name: getCardLabel(cardId),
    cost: getCardCost(cardId),
    description: getCardDescription(cardId),
  }));

  async function commitRun(nextRunState, { autoSave = false } = {}) {
    setRunState(nextRunState);
    if (autoSave && typeof onSaveRun === 'function') {
      setBusy(true);
      try {
        await onSaveRun(nextRunState);
      } finally {
        setBusy(false);
      }
    }
  }

  async function handlePlayCard(cardIndex) {
    if (!isCombatActive || busy) return;
    const nextCombat = playCard(combat, cardIndex);
    if (!nextCombat || nextCombat === combat) return;
    const nextRun = syncCombatToRun(runState, nextCombat);
    const shouldSave = nextRun.runStatus !== 'in_progress';
    await commitRun(nextRun, { autoSave: shouldSave });
  }

  async function handleEndTurn() {
    if (!isCombatActive || busy) return;
    const nextCombat = endPlayerTurn(combat);
    if (!nextCombat || nextCombat === combat) return;
    const nextRun = syncCombatToRun(runState, nextCombat);
    const shouldSave = nextRun.runStatus !== 'in_progress';
    await commitRun(nextRun, { autoSave: shouldSave });
  }

  async function handleClaimReward(chosenCardId) {
    if (runState.runStatus !== 'reward_selection' || busy) return;
    const nextRun = claimRewardAndAdvance(runState, chosenCardId);
    await commitRun(nextRun, { autoSave: true });
  }

  async function handleManualSave() {
    if (!onSaveRun || busy || saving) return;
    setBusy(true);
    try {
      await onSaveRun(runState);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="battle-board">
      <div className="battle-meta">
        <div>
          <h2>
            과업 {Number(runState.laborIndex ?? 0) + 1} / {LABORS.length}
            {labor?.name ? ` · ${labor.name}` : ''}
          </h2>
          <p>
            런 #{runId || '-'} · 턴 {combat.turn ?? 1} · 상태: <strong>{runState.runStatus}</strong> ·
            처치 과업: {runState.clearedLabors?.length ?? 0}
          </p>
        </div>

        <div className="battle-actions">
          <button
            type="button"
            onClick={handleManualSave}
            disabled={busy || saving}
          >
            {busy || saving ? '저장 중...' : '진행 저장'}
          </button>
          <button
            type="button"
            onClick={handleEndTurn}
            disabled={!isCombatActive || busy || saving}
          >
            턴 종료
          </button>
        </div>
      </div>

      <div className="relic-strip">
        <span>보유 유물:</span>
        {runState.relics?.length ? (
          runState.relics.map((relicId) => (
            <span key={relicId} className="relic-tag">
              {getRelicLabel(relicId)}
            </span>
          ))
        ) : (
          <span>없음</span>
        )}
      </div>

      <div className="combat-arena">
        <div className="combatant player-panel">
          <h3>헤라클레스</h3>
          <p>
            HP: {combat.player?.hp ?? runState.player?.hp} /{' '}
            {combat.player?.maxHp ?? runState.player?.maxHp}
          </p>
          <p>방어도: {combat.player?.block ?? 0}</p>
          <p>
            에너지: {combat.energy ?? 0} / {combat.maxEnergy ?? runState.player?.maxEnergy ?? 3}
          </p>
        </div>

        <div className="combatant enemy-panel">
          <h3>{combat.enemy?.name || labor?.name || '과업의 적'}</h3>
          <p>
            HP: {combat.enemy?.hp ?? 0} / {combat.enemy?.maxHp ?? 0}
          </p>
          <p>방어도: {combat.enemy?.block ?? 0}</p>
          <p>
            다음 행동: {nextAction?.label || nextAction?.type || '-'}
            {typeof nextAction?.value === 'number' ? ` (${nextAction.value})` : ''}
          </p>
        </div>
      </div>

      <HandBar
        hand={formattedHand}
        energy={combat.energy ?? 0}
        disabled={!isCombatActive || busy || saving}
        getCardLabel={getCardLabel}
        onPlayCard={handlePlayCard}
      />

      <div className="combat-logs">
        <h4>전투 로그</h4>
        <ul>
          {(combat.logs || []).slice(-8).map((entry, idx) => (
            <li key={`${idx}-${entry}`}>{entry}</li>
          ))}
        </ul>
      </div>

      {runState.runStatus === 'reward_selection' && runState.reward && (
        <RewardModal
          reward={runState.reward}
          getCardLabel={getCardLabel}
          getRelicLabel={getRelicLabel}
          onSelectCard={handleClaimReward}
          disabled={busy || saving}
        />
      )}

      {runState.runStatus === 'game_over' && (
        <div className="run-end-banner">
          <h3>패배했습니다</h3>
          <button type="button" onClick={onRestartNewRun}>
            새 런으로 재도전
          </button>
        </div>
      )}

      {runState.runStatus === 'completed' && (
        <div className="run-end-banner">
          <h3>12과업 완주!</h3>
          <button type="button" onClick={onRestartNewRun}>
            새 런 시작
          </button>
        </div>
      )}
    </div>
  );
}