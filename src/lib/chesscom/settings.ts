/** Usuário do chess.com da pessoa, guardado nas páginas da extensão. */
const USERNAME_KEY = 'izichess:chesscom-user';

export function savedUsername(): string | null {
  try {
    return localStorage.getItem(USERNAME_KEY);
  } catch {
    return null;
  }
}

export function saveUsername(username: string | null): void {
  if (username) localStorage.setItem(USERNAME_KEY, username);
  else localStorage.removeItem(USERNAME_KEY);
}
