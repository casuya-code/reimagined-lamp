export interface User {
  id: string;
  email: string;
  fullName: string | null;
}

export interface AuthResponse {
  user: User;
}
