import { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { ApiError } from '../middleware/error.middleware';
import {
  createUser,
  findUserByEmail,
  findUserById,
  publicUser,
  verifyPassword,
} from '../services/auth.service';
import { signSession } from '../utils/token.util';

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(10, 'Password must be at least 10 characters'),
  fullName: z.string().max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function setSessionCookie(res: Response, userId: string, email: string) {
  const token = signSession({ sub: userId, email }, env.jwtSecret);
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export async function register(req: Request, res: Response) {
  const { email, password, fullName } = req.body as z.infer<typeof registerSchema>;
  const existing = await findUserByEmail(email);
  if (existing) throw new ApiError(409, 'An account with that email already exists');
  const user = await createUser(email, password, fullName);
  setSessionCookie(res, user.id, user.email);
  res.status(201).json({ user: publicUser(user) });
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as z.infer<typeof loginSchema>;
  const user = await findUserByEmail(email);
  if (!user || !(await verifyPassword(user.password_hash, password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  setSessionCookie(res, user.id, user.email);
  res.json({ user: publicUser(user) });
}

export function logout(_req: Request, res: Response) {
  res.clearCookie(env.cookieName, { httpOnly: true, sameSite: 'lax', secure: env.cookieSecure, path: '/' });
  res.json({ ok: true });
}

export async function me(req: Request, res: Response) {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  const user = await findUserById(req.user.sub);
  if (!user) throw new ApiError(401, 'Invalid session');
  res.json({ user: publicUser(user) });
}
