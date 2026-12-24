import React, { useState } from 'react';
import { authApi } from '../api/gameApi';

export default function LoginView({ onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload =
        mode === 'register'
          ? { username, password, nickname }
          : { username, password, rememberMe };

      const data =
        mode === 'register'
          ? await authApi.register(payload)
          : await authApi.login(payload);

      if (!data?.user) {
        throw new Error('사용자 정보를 불러오지 못했습니다.');
      }
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message || '인증에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-card">
      <div className="auth-hero">
        <div className="auth-crest" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="40" height="40" fill="currentColor">
            <path d="M24 4L8 10v13c0 10.6 6.8 19.6 16 23 9.2-3.4 16-12.4 16-23V10L24 4zm0 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-7 16c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5v2H17v-2z" />
          </svg>
        </div>
        <p className="auth-greek">ΗΡΑΚΛΗΣ · ΔΩΔΕΚΑ ΑΘΛΟΙ</p>
        <h1 className="auth-title">열두 과업</h1>
        <p className="auth-subtitle">영웅의 이름을 새겨라</p>
      </div>

      <div className="auth-tabs" role="tablist" aria-label="인증 방식">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          className={mode === 'login' ? 'active' : ''}
          onClick={() => {
            setMode('login');
            setError('');
          }}
        >
          로그인
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          className={mode === 'register' ? 'active' : ''}
          onClick={() => {
            setMode('register');
            setError('');
          }}
        >
          회원가입
        </button>
      </div>

      <form onSubmit={handleSubmit} className="auth-form">
        <label className="auth-field">
          <span>아이디</span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="영웅 아이디"
            autoComplete="username"
            required
          />
        </label>

        {mode === 'register' && (
          <label className="auth-field">
            <span>닉네임</span>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="미입력 시 아이디 사용"
            />
          </label>
        )}

        <label className="auth-field">
          <span>비밀번호</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호"
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            required
          />
        </label>

        {mode === 'login' && (
          <div className="auth-meta-row">
            <label className="auth-remember">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>로그인 유지</span>
            </label>
            <span className="auth-helper-note">세션 쿠키 기반 인증</span>
          </div>
        )}

        {error && <p className="auth-error">{error}</p>}

        <button type="submit" className="auth-submit-btn" disabled={submitting}>
          {submitting
            ? '처리 중...'
            : mode === 'register'
              ? '계정 생성'
              : '시련에 도전하기'}
        </button>
      </form>

      <div className="auth-switch-footer">
        <span>{mode === 'login' ? '처음이신가요?' : '이미 계정이 있으신가요?'}</span>
        <button
          type="button"
          className="auth-link-btn"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError('');
          }}
        >
          {mode === 'login' ? '회원가입' : '로그인'}
        </button>
      </div>

      <footer className="auth-legal">
        <span>Olympus Games</span>
        <span>·</span>
        <span>이용약관</span>
        <span>·</span>
        <span>개인정보처리방침</span>
      </footer>
    </div>
  );
}