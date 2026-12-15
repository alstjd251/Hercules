CREATE TABLE IF NOT EXISTS runs (
  id BIGSERIAL PRIMARY KEY,
  player_name VARCHAR(60) NOT NULL DEFAULT 'Heracles',
  run_status VARCHAR(30) NOT NULL DEFAULT 'in_progress', -- 'in_progress' | 'reward_selection' | 'completed' | 'game_over'
  labor_index INT NOT NULL DEFAULT 0,
  cleared_labors JSONB NOT NULL DEFAULT '[]'::jsonb,
  relics JSONB NOT NULL DEFAULT '[]'::jsonb,
  deck JSONB NOT NULL DEFAULT '[]'::jsonb,
  player_hp INT NOT NULL DEFAULT 80,
  player_max_hp INT NOT NULL DEFAULT 80,
  state_snapshot JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clear_records (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT REFERENCES runs(id) ON DELETE SET NULL,
  player_name VARCHAR(60) NOT NULL DEFAULT 'Heracles',
  cleared_count INT NOT NULL DEFAULT 12,
  relic_count INT NOT NULL DEFAULT 0,
  final_deck_size INT NOT NULL DEFAULT 0,
  final_hp INT NOT NULL DEFAULT 0,
  cleared_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_runs_updated_at ON runs(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_clear_records_ranking
  ON clear_records(cleared_count DESC, relic_count DESC, final_hp DESC, cleared_at ASC);