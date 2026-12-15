// client/src/api/gameApi.js

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `API 요청 실패 (HTTP ${response.status})`);
  }
  return data;
}

export async function checkServerHealth() {
  return request('/health');
}

export async function saveRun({ runId = null, playerName = 'Heracles', runState }) {
  return request('/runs', {
    method: 'POST',
    body: JSON.stringify({
      runId,
      playerName,
      runState,
    }),
  });
}

export async function loadRun(runId) {
  return request(`/runs/${encodeURIComponent(runId)}`);
}

export async function fetchClearRecords(limit = 10) {
  return request(`/runs/records?limit=${encodeURIComponent(limit)}`);
}