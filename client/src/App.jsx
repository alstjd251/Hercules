import React, { useEffect, useState } from 'react';
import { LABORS } from './engine/data/labors.js';
import { CARDS } from './engine/data/cards.js';
import { RELICS } from './engine/data/relics.js';
import { playCard, endPlayerTurn } from './engine/combatEngine.js';
import {
  createNewRun,
  syncCombatToRun,
  claimRewardAndAdvance,
} from './engine/runEngine.js';
import {
  saveRun,
  loadRun,
  fetchClearRecords,
} from './api/gameApi.js';

function formatStatuses(statuses = {}) {
  const entries = Object.entries(statuses).filter(([, value]) => value > 0);
  if (entries.length === 0) return '없음';
  return entries.map(([name, value]) => `${name}: ${value}`).join(', ');
}

export default function App() {
  const [run, setRun] = useState(() => createNewRun(0));
  const [selectedRewardCard, setSelectedRewardCard] = useState(null);

  // DB 연동 상태
  const [playerName, setPlayerName] = useState('Heracles');
  const [currentRunId, setCurrentRunId] = useState(null);
  const [loadRunIdInput, setLoadRunIdInput] = useState('');
  const [records, setRecords] = useState([]);
  const [apiNotice, setApiNotice] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  const currentLabor = LABORS[run.laborIndex];
  const combat = run.combat;
  const currentPattern =
    combat.enemy.pattern[combat.enemy.patternIndex % combat.enemy.pattern.length];

  const refreshRecords = async () => {
    try {
      const data = await fetchClearRecords(10);
      setRecords(data.records || []);
    } catch (err) {
      setApiNotice(`기록 조회 실패: ${err.message}`);
    }
  };

  useEffect(() => {
    refreshRecords();
  }, []);

  const persistRunToServer = async (targetRun, overrideRunId = currentRunId) => {
    setIsSyncing(true);
    try {
      const result = await saveRun({
        runId: overrideRunId,
        playerName: playerName.trim() || 'Heracles',
        runState: targetRun,
      });
      const savedId = result.run?.id ?? overrideRunId;
      setCurrentRunId(savedId);
      setLoadRunIdInput(savedId ? String(savedId) : '');
      setApiNotice(`런 저장 완료 (Run ID: #${savedId})`);

      if (targetRun.runStatus === 'completed') {
        await refreshRecords();
      }
    } catch (err) {
      setApiNotice(`저장 실패: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLoadRun = async () => {
    const parsedId = Number(loadRunIdInput);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      setApiNotice('유효한 Run ID 숫자를 입력해 주세요.');
      return;
    }

    setIsSyncing(true);
    try {
      const data = await loadRun(parsedId);
      const snapshot = data.run?.state_snapshot;
      if (!snapshot) {
        throw new Error('저장된 상태 스냅샷이 비어 있습니다.');
      }
      setRun(snapshot);
      setCurrentRunId(data.run.id);
      if (data.run.player_name) {
        setPlayerName(data.run.player_name);
      }
      setSelectedRewardCard(null);
      setApiNotice(`Run #${data.run.id} 불러오기 완료`);
    } catch (err) {
      setApiNotice(`불러오기 실패: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRestartRun = (startIdx = 0) => {
    setSelectedRewardCard(null);
    setCurrentRunId(null);
    setApiNotice('새 런을 시작했습니다.');
    setRun(createNewRun(startIdx));
  };

  const handlePlayCard = (handIndex) => {
    if (run.runStatus !== 'in_progress') return;
    setRun((prev) => {
      const nextCombat = playCard(prev.combat, handIndex);
      const nextRun = syncCombatToRun(prev, nextCombat);
      if (nextRun.runStatus === 'completed') {
        persistRunToServer(nextRun);
      }
      return nextRun;
    });
  };

  const handleEndTurn = () => {
    if (run.runStatus !== 'in_progress') return;
    setRun((prev) => {
      const nextCombat = endPlayerTurn(prev.combat);
      const nextRun = syncCombatToRun(prev, nextCombat);
      if (nextRun.runStatus === 'completed') {
        persistRunToServer(nextRun);
      }
      return nextRun;
    });
  };

  const handleConfirmReward = () => {
    setRun((prev) => claimRewardAndAdvance(prev, selectedRewardCard));
    setSelectedRewardCard(null);
  };

  return (
    <main style={{ maxWidth: 960, margin: '24px auto', padding: '0 16px', fontFamily: 'sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <h1 style={{ margin: 0 }}>헤라클레스의 12과업 — 덱빌딩 로그라이크</h1>
          <div style={{ fontSize: 13, color: '#555', marginTop: 4 }}>
            현재 과업: <strong>{currentLabor.id} / 12 — {currentLabor.name}</strong> ({currentLabor.region}) | 덱 크기: <strong>{run.player.deck.length}장</strong>
            {currentRunId && <span> | 저장 ID: <strong>#{currentRunId}</strong></span>}
          </div>
        </div>
        <button
          type="button"
          onClick={() => handleRestartRun(0)}
          style={{ padding: '8px 14px', borderRadius: 6, border: '1px solid #333', background: '#fff', cursor: 'pointer' }}
        >
          1과업부터 새 런 시작
        </button>
      </header>

      {/* PostgreSQL 저장 / 불러오기 컨트롤 바 */}
      <section
        style={{
          marginBottom: 16,
          padding: 12,
          border: '1px solid #bbb',
          borderRadius: 8,
          background: '#f9f9fb',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <label style={{ fontSize: 13 }}>
          영웅 이름:{' '}
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            style={{ padding: '5px 8px', borderRadius: 4, border: '1px solid #aaa', width: 120 }}
          />
        </label>

        <button
          type="button"
          disabled={isSyncing}
          onClick={() => persistRunToServer(run)}
          style={{
            padding: '6px 12px',
            borderRadius: 6,
            border: '1px solid #1565c0',
            background: '#1565c0',
            color: '#fff',
            cursor: 'pointer',
            fontSize: 13,
          }}
        >
          {currentRunId ? `현재 런 덮어쓰기 (#${currentRunId})` : '현재 런 DB 저장'}
        </button>

        <span style={{ color: '#ccc' }}>|</span>

        <label style={{ fontSize: 13 }}>
          Run ID:{' '}
          <input
            type="number"
            min="1"
            placeholder="번호"
            value={loadRunIdInput}
            onChange={(e) => setLoadRunIdInput(e.target.value)}
            style={{ padding: '5px 8px', borderRadius: 4, border: '1px solid #aaa', width: 80 }}
          />
        </label>

        <button
          type="button"
          disabled={isSyncing}
          onClick={handleLoadRun}
          style={{
            padding: '6px 12px',
            borderRadius: 6,
            border: '1px solid #333',
            background: '#fff',
            cursor: 'pointer',
            fontSize: 13,
          }}
        >
          불러오기
        </button>

        {apiNotice && (
          <span style={{ fontSize: 13, color: '#1b5e20', marginLeft: 'auto' }}>
            {apiNotice}
          </span>
        )}
      </section>

      {/* 12과업 진행 현황 트랙 */}
      <section style={{ marginBottom: 16, padding: 12, border: '1px solid #ccc', borderRadius: 8 }}>
        <div style={{ fontWeight: 'bold', marginBottom: 8 }}>12과업 진행 트랙</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
          {LABORS.map((labor, idx) => {
            const isCleared = run.clearedLabors.includes(labor.id);
            const isCurrent = idx === run.laborIndex;
            return (
              <div
                key={labor.id}
                style={{
                  padding: '6px 8px',
                  borderRadius: 6,
                  fontSize: 12,
                  border: isCurrent ? '2px solid #111' : '1px solid #ddd',
                  background: isCleared ? '#e8f5e9' : isCurrent ? '#f4f4f4' : '#fff',
                }}
              >
                <strong>{labor.id}. {labor.name}</strong>
                <div>{isCleared ? '완료' : isCurrent ? '진행 중' : '대기'}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 보유 신화 유물 */}
      <section style={{ marginBottom: 16, padding: 12, border: '1px solid #ddd', borderRadius: 8 }}>
        <div style={{ fontWeight: 'bold', marginBottom: 6 }}>획득한 신화 유물 ({run.relics.length}개)</div>
        {run.relics.length === 0 ? (
          <div style={{ fontSize: 13, color: '#666' }}>아직 획득한 유물이 없습니다. 과업을 클리어하면 유물을 얻습니다.</div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {run.relics.map((relicId) => {
              const relic = RELICS[relicId];
              return (
                <div
                  key={relicId}
                  style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #999', background: '#fafafa', fontSize: 13 }}
                >
                  <strong>{relic?.name ?? relicId}</strong>: {relic?.description ?? ''}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 과업 승리 후 보상 선택 패널 */}
      {run.runStatus === 'reward_selection' && run.reward && (
        <section
          style={{
            marginBottom: 18,
            padding: 16,
            border: '2px solid #2e7d32',
            borderRadius: 10,
            background: '#f7fcf8',
          }}
        >
          <h2 style={{ marginTop: 0, color: '#1b5e20' }}>
            {run.reward.laborName} 과업 클리어! 보상 선택
          </h2>
          <p style={{ margin: '4px 0 12px', fontSize: 14 }}>
            전투 후 체력 <strong>+{run.reward.healAmount}</strong> 회복 완료 | 획득 유물:{' '}
            <strong>{RELICS[run.reward.relicId]?.name ?? run.reward.relicId}</strong> (
            {RELICS[run.reward.relicId]?.description})
          </p>

          <div style={{ fontWeight: 'bold', marginBottom: 8 }}>덱에 추가할 카드 1장 선택 (선택 안 함 가능)</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            {run.reward.cardChoices.map((cardId) => {
              const card = CARDS[cardId];
              const isPicked = selectedRewardCard === cardId;
              return (
                <button
                  key={cardId}
                  type="button"
                  onClick={() => setSelectedRewardCard(isPicked ? null : cardId)}
                  style={{
                    width: 180,
                    padding: 12,
                    borderRadius: 8,
                    textAlign: 'left',
                    border: isPicked ? '2px solid #1b5e20' : '1px solid #aaa',
                    background: isPicked ? '#e8f5e9' : '#fff',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong>{card?.name ?? cardId}</strong>
                    <span>AP {card?.cost ?? 0}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#666', marginBottom: 6 }}>{card?.type}</div>
                  <div style={{ fontSize: 13 }}>{card?.description}</div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleConfirmReward}
            style={{
              padding: '10px 18px',
              borderRadius: 6,
              border: '1px solid #1b5e20',
              background: '#1b5e20',
              color: '#fff',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            보상 확정하고 다음 과업으로 이동
          </button>
        </section>
      )}

      {/* 12과업 완주 / 패배 안내 */}
      {run.runStatus === 'completed' && (
        <section style={{ marginBottom: 18, padding: 16, border: '2px solid #1565c0', borderRadius: 10, background: '#f3f8fd' }}>
          <h2 style={{ marginTop: 0, color: '#0d47a1' }}>축하합니다! 12과업을 모두 완주했습니다.</h2>
          <p>최종 체력: {run.player.hp} / {run.player.maxHp} | 획득 유물: {run.relics.length}개 | 최종 덱: {run.player.deck.length}장</p>
          <button
            type="button"
            onClick={() => handleRestartRun(0)}
            style={{ padding: '8px 14px', borderRadius: 6, border: '1px solid #0d47a1', background: '#0d47a1', color: '#fff', cursor: 'pointer' }}
          >
            다시 도전하기
          </button>
        </section>
      )}

      {run.runStatus === 'game_over' && (
        <section style={{ marginBottom: 18, padding: 16, border: '2px solid #c62828', borderRadius: 10, background: '#fdf3f4' }}>
          <h2 style={{ marginTop: 0, color: '#b71c1c' }}>헤라클레스가 쓰러졌습니다 (과업 {currentLabor.id}에서 중단)</h2>
          <button
            type="button"
            onClick={() => handleRestartRun(0)}
            style={{ padding: '8px 14px', borderRadius: 6, border: '1px solid #b71c1c', background: '#b71c1c', color: '#fff', cursor: 'pointer' }}
          >
            1과업부터 다시 시작
          </button>
        </section>
      )}

      {/* 전장 상태 */}
      <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
        <div style={{ padding: 14, border: '1px solid #ccc', borderRadius: 8 }}>
          <h2 style={{ marginTop: 0 }}>헤라클레스</h2>
          <p>체력: <strong>{run.player.hp}</strong> / {run.player.maxHp}</p>
          <p>전투 방어도: <strong>{combat.player.block}</strong></p>
          <p>기력: <strong>{combat.energy}</strong> / {combat.maxEnergy} | 턴: <strong>{combat.turn}</strong></p>
          <p>상태 이상: {formatStatuses(combat.player.statuses)}</p>
          <p style={{ fontSize: 13, color: '#555' }}>
            뽑기: {combat.drawPile.length}장 | 버린 더미: {combat.discardPile.length}장
          </p>
        </div>

        <div style={{ padding: 14, border: '1px solid #ccc', borderRadius: 8 }}>
          <h2 style={{ marginTop: 0 }}>{combat.enemy.name}</h2>
          <p>체력: <strong>{combat.enemy.hp}</strong> / {combat.enemy.maxHp}</p>
          <p>방어도: <strong>{combat.enemy.block}</strong></p>
          <p>고유 기믹: <code>{combat.enemy.mechanic}</code></p>
          <p>
            다음 행동 예고: <strong>{currentPattern?.label}</strong> ({currentPattern?.type}, 위력 {currentPattern?.value})
          </p>
          <p>상태 이상: {formatStatuses(combat.enemy.statuses)}</p>
        </div>
      </section>

      {/* 턴 종료 버튼 */}
      <section style={{ marginBottom: 16 }}>
        <button
          type="button"
          onClick={handleEndTurn}
          disabled={run.runStatus !== 'in_progress' || combat.phase !== 'player_turn'}
          style={{
            padding: '10px 16px',
            borderRadius: 6,
            border: '1px solid #222',
            background: run.runStatus === 'in_progress' && combat.phase === 'player_turn' ? '#222' : '#999',
            color: '#fff',
            cursor: run.runStatus === 'in_progress' && combat.phase === 'player_turn' ? 'pointer' : 'not-allowed',
          }}
        >
          턴 종료
        </button>
      </section>

      {/* 손패 */}
      <section style={{ marginBottom: 16 }}>
        <h3>손패 ({combat.hand.length}장)</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {combat.hand.map((cardId, idx) => {
            const card = CARDS[cardId];
            const playable =
              run.runStatus === 'in_progress' &&
              combat.phase === 'player_turn' &&
              card &&
              combat.energy >= card.cost;

            return (
              <button
                key={`${cardId}-${idx}`}
                type="button"
                onClick={() => handlePlayCard(idx)}
                disabled={!playable}
                style={{
                  width: 170,
                  padding: 12,
                  textAlign: 'left',
                  borderRadius: 8,
                  border: playable ? '1px solid #222' : '1px solid #ccc',
                  background: playable ? '#fafafa' : '#eee',
                  cursor: playable ? 'pointer' : 'not-allowed',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <strong>{card?.name ?? cardId}</strong>
                  <span>AP {card?.cost ?? 0}</span>
                </div>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 6 }}>{card?.type}</div>
                <div style={{ fontSize: 13 }}>{card?.description}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 전투 로그 */}
      <section style={{ marginBottom: 16, padding: 12, border: '1px solid #ddd', borderRadius: 8, background: '#fcfcfc' }}>
        <h3 style={{ marginTop: 0 }}>전투 로그</h3>
        <ul style={{ margin: 0, paddingLeft: 18, maxHeight: 180, overflowY: 'auto', fontSize: 13 }}>
          {[...combat.logs].reverse().map((entry, idx) => (
            <li key={idx}>{entry}</li>
          ))}
        </ul>
      </section>

      {/* 명예의 전당 (12과업 클리어 기록) */}
      <section style={{ padding: 12, border: '1px solid #ddd', borderRadius: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>명예의 전당 (12과업 완주 기록)</h3>
          <button
            type="button"
            onClick={refreshRecords}
            style={{ padding: '4px 10px', borderRadius: 4, border: '1px solid #aaa', background: '#fff', cursor: 'pointer', fontSize: 12 }}
          >
            새로고침
          </button>
        </div>

        {records.length === 0 ? (
          <div style={{ fontSize: 13, color: '#666' }}>아직 등록된 완주 기록이 없습니다.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #ccc', textAlign: 'left' }}>
                <th style={{ padding: 6 }}>순위</th>
                <th style={{ padding: 6 }}>영웅</th>
                <th style={{ padding: 6 }}>클리어 과업</th>
                <th style={{ padding: 6 }}>유물 수</th>
                <th style={{ padding: 6 }}>최종 덱</th>
                <th style={{ padding: 6 }}>잔여 체력</th>
                <th style={{ padding: 6 }}>달성 시각</th>
              </tr>
            </thead>
            <tbody>
              {records.map((rec, idx) => (
                <tr key={rec.id} style={{ borderBottom: '1px solid #eee' }}>
                  <td style={{ padding: 6 }}>{idx + 1}</td>
                  <td style={{ padding: 6 }}>{rec.player_name}</td>
                  <td style={{ padding: 6 }}>{rec.cleared_count} / 12</td>
                  <td style={{ padding: 6 }}>{rec.relic_count}개</td>
                  <td style={{ padding: 6 }}>{rec.final_deck_size}장</td>
                  <td style={{ padding: 6 }}>{rec.final_hp}</td>
                  <td style={{ padding: 6 }}>{new Date(rec.cleared_at).toLocaleString('ko-KR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}