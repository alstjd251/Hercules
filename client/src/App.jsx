import React, { useCallback, useEffect, useState } from 'react';
import { authApi, gameApi, AuthRequiredError } from './api/gameApi';
import { createNewRun } from './engine/runEngine';
import LoginView from './components/LoginView';
import BattleBoard from './components/BattleBoard';
import './styles/global.css';
import RunSelectDropdown from './components/RunSelectDropdown';

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [savedRuns, setSavedRuns] = useState([]);
  const [runsLoading, setRunsLoading] = useState(false);
  const [savingRun, setSavingRun] = useState(false);
  const [activeRunId, setActiveRunId] = useState('');
  const [manualRunId, setManualRunId] = useState('');
  const [activeRunState, setActiveRunState] = useState(null);
  const [uiMessage, setUiMessage] = useState('');
  const [uiError, setUiError] = useState('');

  // 인증 만료(401) 공통 처리
  const resetToLoggedOut = useCallback((message = '') => {
    setUser(null);
    setSavedRuns([]);
    setSavingRun(false);
    setActiveRunId('');
    setManualRunId('');
    setActiveRunState(null);
    setUiMessage('');
    setUiError(message);
  }, []);

  // 내 저장 런 목록 조회
  const fetchMyRuns = useCallback(async () => {
    setRunsLoading(true);
    setUiError('');
    try {
      const data = await gameApi.listRuns(20);
      setSavedRuns(Array.isArray(data.runs) ? data.runs : []);
    } catch (err) {
      if (err instanceof AuthRequiredError) {
        resetToLoggedOut('세션이 만료되었습니다. 다시 로그인해 주세요.');
        return;
      }
      setUiError(err.message || '저장 런 목록을 불러오지 못했습니다.');
    } finally {
      setRunsLoading(false);
    }
  }, [resetToLoggedOut]);

  // 1) 앱 최초 진입 시 세션 복원
  useEffect(() => {
    let alive = true;

    async function restoreSession() {
      try {
        const data = await authApi.me();
        if (!alive) return;
        setUser(data?.user || null);
      } catch {
        if (!alive) return;
        setUser(null);
      } finally {
        if (alive) setAuthChecking(false);
      }
    }

    restoreSession();
    return () => {
      alive = false;
    };
  }, []);

  // 2) 로그인 상태가 되면 내 런 목록 로드
  useEffect(() => {
    if (user) {
      fetchMyRuns();
    }
  }, [user, fetchMyRuns]);

  // 로그인/회원가입 성공 콜백
  function handleAuthenticated(loggedInUser) {
    setUser(loggedInUser);
    setUiError('');
    setUiMessage(`${loggedInUser.nickname || loggedInUser.username}님, 환영합니다.`);
  }

  // 로그아웃
  async function handleLogout() {
    setUiError('');
    try {
      await authApi.logout();
    } finally {
      resetToLoggedOut('');
    }
  }

  // 특정 런 불러오기 (목록 선택 / 직접 입력 공용)
  async function handleLoadRun(runId) {
    const targetId = String(runId || '').trim();
    if (!targetId) {
      setUiError('불러올 Run ID를 선택하거나 입력해 주세요.');
      return;
    }

    setUiError('');
    setUiMessage('');
    try {
      const data = await gameApi.getRun(targetId);
      const run = data?.run;
      if (!run) {
        setUiError('런 데이터를 찾지 못했습니다.');
        return;
      }

      setActiveRunId(String(run.id));
      setManualRunId(String(run.id));
      setActiveRunState(run.state_snapshot || null);
      setUiMessage(`Run #${run.id} 불러오기 완료`);
    } catch (err) {
      if (err instanceof AuthRequiredError) {
        resetToLoggedOut('세션이 만료되었습니다. 다시 로그인해 주세요.');
        return;
      }
      setUiError(err.message || `Run #${targetId}을(를) 불러오지 못했습니다.`);
    }
  }

  // 새 런 생성 및 DB 저장
  async function handleStartNewRun() {
    setUiError('');
    setUiMessage('');
    const initialRunState = createNewRun(0);

    try {
      const data = await gameApi.saveRun({
        playerName: user.nickname || user.username,
        runState: initialRunState,
      });
      const createdRun = data?.run;
      if (createdRun) {
        setActiveRunId(String(createdRun.id));
        setManualRunId(String(createdRun.id));
        setActiveRunState(createdRun.state_snapshot || initialRunState);
        await fetchMyRuns();
        setUiMessage(`새 런 #${createdRun.id} 시작!`);
      }
    } catch (err) {
      if (err instanceof AuthRequiredError) {
        resetToLoggedOut('세션이 만료되었습니다. 다시 로그인해 주세요.');
        return;
      }
      setUiError(err.message || '새 런을 시작하지 못했습니다.');
    }
  }

  // 현재 런 진행 상태 저장
  async function handleSaveRun(nextRunState) {
    if (!activeRunId) return;
    setSavingRun(true);
    setUiError('');
    try {
      const data = await gameApi.saveRun({
        runId: Number(activeRunId),
        playerName: user.nickname || user.username,
        runState: nextRunState,
      });
      const savedRun = data?.run;
      if (savedRun) {
        setActiveRunState(savedRun.state_snapshot || nextRunState);
        await fetchMyRuns();
        setUiMessage(`Run #${savedRun.id} 저장 완료`);
      }
    } catch (err) {
      if (err instanceof AuthRequiredError) {
        resetToLoggedOut('세션이 만료되었습니다. 다시 로그인해 주세요.');
        return;
      }
      setUiError(err.message || '런 저장에 실패했습니다.');
    } finally {
      setSavingRun(false);
    }
  }

  // 저장 런 삭제
  const [deletingRunId, setDeletingRunId] = useState('');

  async function handleDeleteRun(runId) {
    const targetId = String(runId || '').trim();
    if (!targetId || deletingRunId) return;

    if (!window.confirm(`Run #${targetId}을(를) 삭제할까요?`)) return;

    setDeletingRunId(targetId);
    setUiError('');
    setUiMessage('');
    try {
      await gameApi.deleteRun(targetId);
      if (String(activeRunId) === targetId) {
        setActiveRunId('');
        setManualRunId('');
        setActiveRunState(null);
      }
      await fetchMyRuns();
      setUiMessage(`Run #${targetId} 삭제 완료`);
    } catch (err) {
      if (err instanceof AuthRequiredError) {
        resetToLoggedOut('세션이 만료되었습니다. 다시 로그인해 주세요.');
        return;
      }
      setUiError(err.message || `Run #${targetId} 삭제에 실패했습니다.`);
    } finally {
      setDeletingRunId('');
    }
  }

  if (authChecking) {
    return (
      <div className="app-loading">
        <p>세션 확인 중...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app-auth-wrapper">
        {uiError && <p className="auth-error">{uiError}</p>}
        <LoginView onAuthenticated={handleAuthenticated} />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <strong>헤라클레스의 12과업</strong>
          <span className="user-badge">
            {user.nickname || user.username} ({user.username})
          </span>
        </div>
        <button type="button" onClick={handleLogout}>
          로그아웃
        </button>
      </header>

      <section className="run-toolbar">
        <div className="run-selector">
          <label>내 저장 런</label>
          <RunSelectDropdown
            runs={savedRuns}
            activeRunId={activeRunId}
            loading={runsLoading}
            onSelect={(selectedId) => {
              setActiveRunId(selectedId);
              handleLoadRun(selectedId);
            }}
            onDelete={handleDeleteRun}
          />
          <button type="button" onClick={fetchMyRuns} disabled={runsLoading}>
            목록 새로고침
          </button>
          <button type="button" onClick={handleStartNewRun} disabled={savingRun}>
            새 런 시작
          </button>
        </div>

        <form
          className="run-manual-load"
          onSubmit={(e) => {
            e.preventDefault();
            handleLoadRun(manualRunId);
          }}
        >
          <input
            type="text"
            value={manualRunId}
            onChange={(e) => setManualRunId(e.target.value)}
            placeholder="Run ID 직접 입력"
          />
          <button type="submit">불러오기</button>
        </form>
      </section>

      {uiMessage && <p className="status-message">{uiMessage}</p>}
      {uiError && <p className="error-message">{uiError}</p>}

      <main className="game-container">
        <BattleBoard
          runId={activeRunId}
          initialRunState={activeRunState}
          onSaveRun={handleSaveRun}
          onRestartNewRun={handleStartNewRun}
          saving={savingRun}
        />
      </main>
    </div>
  );
}