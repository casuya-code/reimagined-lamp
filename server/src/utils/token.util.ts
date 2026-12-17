import crypto from 'crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';

export function generateResetToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signSession(payload: object, secret: string, expiresIn: SignOptions['expiresIn'] = '7d'): string {
  return jwt.sign(payload, secret, { expiresIn });
}

export function verifySession<T>(token: string, secret: string): T {
  return jwt.verify(token, secret) as T;
}
