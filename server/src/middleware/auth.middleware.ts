import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { ApiError } from './error.middleware';
import { verifySession } from '../utils/token.util';

export interface SessionPayload {
  sub: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: SessionPayload;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const raw = req.cookies?.[env.cookieName];
  if (!raw) return next(new ApiError(401, 'Authentication required'));
  try {
    req.user = verifySession<SessionPayload>(raw, env.jwtSecret);
    next();
  } catch {
    next(new ApiError(401, 'Invalid session'));
  }
}
