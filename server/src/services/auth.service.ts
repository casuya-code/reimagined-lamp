import argon2 from 'argon2';
import { pool } from '../config/db';

export interface UserRow {
  id: string;
  email: string;
  full_name: string | null;
  password_hash: string;
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function createUser(email: string, password: string, fullName?: string) {
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const normalized = normalizeEmail(email);
  const { rows } = await pool.query<UserRow>(
    `INSERT INTO users (email, email_normalized, full_name, password_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING id, email, full_name, password_hash`,
    [email.trim(), normalized, fullName?.trim() || null, passwordHash]
  );
  return rows[0];
}

export async function findUserByEmail(email: string) {
  const { rows } = await pool.query<UserRow>(
    'SELECT id, email, full_name, password_hash FROM users WHERE email_normalized = $1',
    [normalizeEmail(email)]
  );
  return rows[0];
}

export async function findUserById(id: string) {
  const { rows } = await pool.query<UserRow>(
    'SELECT id, email, full_name, password_hash FROM users WHERE id = $1',
    [id]
  );
  return rows[0];
}

export async function verifyPassword(hash: string, password: string) {
  return argon2.verify(hash, password);
}

export function publicUser(user: UserRow) {
  return { id: user.id, email: user.email, fullName: user.full_name };
}
