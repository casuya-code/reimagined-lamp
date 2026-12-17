import { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../middleware/error.middleware';
import { requestPasswordReset, resetPassword } from '../services/password.service';

export const forgotSchema = z.object({ email: z.string().email() });
export const resetSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(10, 'Password must be at least 10 characters'),
});

const GENERIC_MESSAGE = 'If that email exists, a reset link has been sent.';

export async function forgotPassword(req: Request, res: Response) {
  const { email } = req.body as z.infer<typeof forgotSchema>;
  await requestPasswordReset(email);
  res.json({ message: GENERIC_MESSAGE });
}

export async function resetPasswordHandler(req: Request, res: Response) {
  const { token, password } = req.body as z.infer<typeof resetSchema>;
  const ok = await resetPassword(token, password);
  if (!ok) throw new ApiError(400, 'Invalid or expired reset token');
  res.json({ message: 'Password has been reset. You can now log in.' });
}
