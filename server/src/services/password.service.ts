import argon2 from 'argon2';
import { pool } from '../config/db';
import { env } from '../config/env';
import { generateResetToken, hashToken } from '../utils/token.util';
import { findUserByEmail } from './auth.service';
import { sendPasswordResetEmail } from './mail.service';

const RESET_TTL_MS = 30 * 60 * 1000;

export async function requestPasswordReset(email: string) {
  const user = await findUserByEmail(email);
  if (!user) return; // Generic response prevents enumeration.

  const token = generateResetToken();
  const tokenHash = hashToken(token);
  await pool.query(
    'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
    [user.id, tokenHash, new Date(Date.now() + RESET_TTL_MS)]
  );
  const resetUrl = `${env.clientOrigin}/reset-password.html?token=${encodeURIComponent(token)}`;
  await sendPasswordResetEmail(user.email, resetUrl);
}

export async function resetPassword(token: string, newPassword: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const tokenHash = hashToken(token);
    const { rows } = await client.query<{ id: string; user_id: string }>(
      `SELECT id, user_id FROM password_resets
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
       FOR UPDATE`,
      [tokenHash]
    );
    const reset = rows[0];
    if (!reset) {
      await client.query('ROLLBACK');
      return false;
    }
    const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, reset.user_id]);
    await client.query('UPDATE password_resets SET used_at = NOW() WHERE id = $1', [reset.id]);
    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
