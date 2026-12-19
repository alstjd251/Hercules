import crypto from 'node:crypto';
import { pool } from '../db/pool.js';

const SCRYPT_KEYLEN = 64;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, expectedHex] = String(storedHash || '').split(':');
  if (!salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export async function registerUser({ username, password, nickname }) {
  const normalizedUsername = username.trim().toLowerCase();
  const displayNickname = (nickname || username).trim();
  const passwordHash = hashPassword(password);

  const { rows } = await pool.query(
    `INSERT INTO users (username, password_hash, nickname)
     VALUES ($1, $2, $3)
     RETURNING id, username, nickname, created_at`,
    [normalizedUsername, passwordHash, displayNickname]
  );
  return rows[0];
}

export async function verifyCredentials(username, password) {
  const normalizedUsername = username.trim().toLowerCase();
  const { rows } = await pool.query(
    `SELECT id, username, password_hash, nickname
     FROM users
     WHERE username = $1`,
    [normalizedUsername]
  );
  const user = rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    return null;
  }
  return { id: user.id, username: user.username, nickname: user.nickname };
}

export async function findUserById(userId) {
  if (!userId) return null;
  const { rows } = await pool.query(
    `SELECT id, username, nickname, created_at
     FROM users
     WHERE id = $1`,
    [userId]
  );
  return rows[0] || null;
}