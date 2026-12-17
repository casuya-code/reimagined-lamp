import { getSession } from '../api/authApi';
import type { User } from '../types/auth.types';

export async function requireSessionOrRedirect(): Promise<User | null> {
  try {
    const session = await getSession();
    return session.user;
  } catch {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login.html?next=${next}`;
    return null;
  }
}
