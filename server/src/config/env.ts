import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

function toInt(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const env = {
  port: toInt(process.env.PORT, 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || '',
  cookieName: process.env.COOKIE_NAME || '3d_studio_session',
  cookieSecure: String(process.env.COOKIE_SECURE || 'false') === 'true',
  mailFrom: process.env.MAIL_FROM || '3D Studio <no-reply@3dstudio.local>',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: toInt(process.env.SMTP_PORT, 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  nodeEnv: process.env.NODE_ENV || 'development',
};

export function requireEnv() {
  if (!env.databaseUrl) throw new Error('DATABASE_URL is required');
  if (!env.jwtSecret) throw new Error('JWT_SECRET is required');
  if (env.nodeEnv === 'production' && env.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }
}
