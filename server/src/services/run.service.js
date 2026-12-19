import { pool } from '../db/pool.js';

export async function saveRunState(payload, userId) {
  if (!userId) {
    const err = new Error('UNAUTHORIZED');
    err.statusCode = 401;
    throw err;
  }

  const {
    runId = null,
    playerName = 'Heracles',
    runState,
  } = payload || {};

  if (!runState || typeof runState !== 'object') {
    const err = new Error('INVALID_RUN_STATE');
    err.statusCode = 400;
    throw err;
  }

  const laborIndex = Number(runState.laborIndex ?? 0);
  const runStatus = String(runState.runStatus || 'in_progress');
  const clearedLabors = Array.isArray(runState.clearedLabors) ? runState.clearedLabors : [];
  const relics = Array.isArray(runState.relics) ? runState.relics : [];
  const deck = Array.isArray(runState.player?.deck) ? runState.player.deck : [];
  const playerHp = Number(runState.player?.hp ?? 0);
  const playerMaxHp = Number(runState.player?.maxHp ?? 80);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let savedRun;
    if (runId) {
      const updateQuery = `
        UPDATE runs
        SET
          player_name = $1,
          run_status = $2,
          labor_index = $3,
          cleared_labors = $4::jsonb,
          relics = $5::jsonb,
          deck = $6::jsonb,
          player_hp = $7,
          player_max_hp = $8,
          state_snapshot = $9::jsonb,
          updated_at = NOW()
        WHERE id = $10 AND user_id = $11
        RETURNING *;
      `;
      const { rows } = await client.query(updateQuery, [
        playerName,
        runStatus,
        laborIndex,
        JSON.stringify(clearedLabors),
        JSON.stringify(relics),
        JSON.stringify(deck),
        playerHp,
        playerMaxHp,
        JSON.stringify(runState),
        runId,
        userId,
      ]);

      if (rows.length === 0) {
        const err = new Error('RUN_NOT_FOUND');
        err.statusCode = 404;
        throw err;
      }
      savedRun = rows[0];
    } else {
      const insertQuery = `
        INSERT INTO runs (
          user_id,
          player_name,
          run_status,
          labor_index,
          cleared_labors,
          relics,
          deck,
          player_hp,
          player_max_hp,
          state_snapshot
        )
        VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8, $9, $10::jsonb)
        RETURNING *;
      `;
      const { rows } = await client.query(insertQuery, [
        userId,
        playerName,
        runStatus,
        laborIndex,
        JSON.stringify(clearedLabors),
        JSON.stringify(relics),
        JSON.stringify(deck),
        playerHp,
        playerMaxHp,
        JSON.stringify(runState),
      ]);
      savedRun = rows[0];
    }

    let clearRecord = null;
    if (runStatus === 'completed') {
      const recordQuery = `
        INSERT INTO clear_records (
          run_id,
          user_id,
          player_name,
          cleared_count,
          relic_count,
          final_deck_size,
          final_hp
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *;
      `;
      const { rows: recordRows } = await client.query(recordQuery, [
        savedRun.id,
        userId,
        playerName,
        clearedLabors.length,
        relics.length,
        deck.length,
        playerHp,
      ]);
      clearRecord = recordRows[0];
    }

    await client.query('COMMIT');
    return { run: savedRun, clearRecord };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function listRunsByUser(userId, limit = 20) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const { rows } = await pool.query(
    `
    SELECT
      id,
      user_id,
      player_name,
      run_status,
      labor_index,
      player_hp,
      player_max_hp,
      created_at,
      updated_at
    FROM runs
    WHERE user_id = $1
    ORDER BY updated_at DESC, id DESC
    LIMIT $2;
    `,
    [userId, safeLimit]
  );
  return rows;
}

export async function getRunById(runId, userId) {
  const { rows } = await pool.query(
    'SELECT * FROM runs WHERE id = $1 AND user_id = $2;',
    [runId, userId]
  );
  if (rows.length === 0) {
    const err = new Error('RUN_NOT_FOUND');
    err.statusCode = 404;
    throw err;
  }
  return rows[0];
}

export async function listClearRecords({ limit = 20, userId = null } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);

  if (userId) {
    const { rows } = await pool.query(
      `
      SELECT id, run_id, user_id, player_name, cleared_count, relic_count, final_deck_size, final_hp, cleared_at
      FROM clear_records
      WHERE user_id = $1
      ORDER BY cleared_count DESC, relic_count DESC, final_hp DESC, cleared_at ASC
      LIMIT $2;
      `,
      [userId, safeLimit]
    );
    return rows;
  }

  const { rows } = await pool.query(
    `
    SELECT id, run_id, user_id, player_name, cleared_count, relic_count, final_deck_size, final_hp, cleared_at
    FROM clear_records
    ORDER BY cleared_count DESC, relic_count DESC, final_hp DESC, cleared_at ASC
    LIMIT $1;
    `,
    [safeLimit]
  );
  return rows;
}