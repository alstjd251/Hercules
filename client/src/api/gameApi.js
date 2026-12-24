const API_BASE = import.meta.env.VITE_API_BASE || '';

export class AuthRequiredError extends Error {
  constructor(message = '로그인이 필요합니다.') {
    super(message);
    this.name = 'AuthRequiredError';
    this.status = 401;
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    throw new AuthRequiredError(data.error || data.message || '로그인이 필요합니다.');
  }

  if (!response.ok) {
    const err = new Error(data.error || data.message || '요청 처리에 실패했습니다.');
    err.status = response.status;
    throw err;
  }

  return data;
}

export const authApi = {
  me: () => request('/api/auth/me', { method: 'GET' }),
  register: (payload) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
};

export const gameApi = {
  listRuns: (limit = 20) =>
    request(`/api/runs?limit=${encodeURIComponent(limit)}`, { method: 'GET' }),
  getRun: (runId) =>
    request(`/api/runs/${encodeURIComponent(runId)}`, { method: 'GET' }),
  saveRun: (payload) =>
    request('/api/runs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listRecords: ({ limit = 20, mine = false } = {}) => {
    const query = new URLSearchParams({ limit: String(limit) });
    if (mine) query.set('mine', '1');
    return request(`/api/runs/records?${query.toString()}`, { method: 'GET' });
  },
  deleteRun: (runId) =>
    request(`/api/runs/${encodeURIComponent(runId)}`, {
      method: 'DELETE',
    }),
};