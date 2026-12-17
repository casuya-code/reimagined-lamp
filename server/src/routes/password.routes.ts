import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { forgotPassword, forgotSchema, resetPasswordHandler, resetSchema } from '../controllers/password.controller';
import { validateBody } from '../middleware/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

const passwordLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });

router.post('/forgot-password', passwordLimiter, validateBody(forgotSchema), asyncHandler(forgotPassword));
router.post('/reset-password', passwordLimiter, validateBody(resetSchema), asyncHandler(resetPasswordHandler));

export default router;
