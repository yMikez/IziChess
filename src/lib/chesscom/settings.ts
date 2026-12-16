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

/**
 * As cores da pessoa na partida: a do usuário salvo, se ele jogou; senão as
 * duas (partida de outra pessoa, ou usuário não informado).
 */
export function userColors(headers: Record<string, string>): Array<'w' | 'b'> {
  const user = savedUsername()?.toLowerCase();
  if (user && headers.White?.toLowerCase() === user) return ['w'];
  if (user && headers.Black?.toLowerCase() === user) return ['b'];
  return ['w', 'b'];
}
