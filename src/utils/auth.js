import { getUserByUsername, seedDatabase, setSessionToken, updatePassword } from './db';
import { verifyPassword } from './password';
import { clearSavedCart } from './cartStorage';

const SESSION_KEY = 'kios_session';
const LEGACY_SESSION_KEY = 'kios_current_user';

const toSessionUser = (user) => ({
  username: user.username,
  name: user.name,
  role: user.role,
  mustChangePassword: Boolean(user.mustChangePassword),
});

// getRandomValues dipakai karena randomUUID tidak tersedia di alamat http biasa
const createToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

export const login = async (username, password) => {
  try {
    if (!username || !password) {
      return { success: false, message: 'Username dan password wajib diisi' };
    }
    await seedDatabase();

    const user = await getUserByUsername(username);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return { success: false, message: 'Username atau password salah' };
    }

    const token = createToken();
    await setSessionToken(user.username, token);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ username: user.username, token }));
    return { success: true, user: toSessionUser(user) };
  } catch (error) {
    console.error('Login error:', error);
    return { success: false, message: 'Terjadi kesalahan sistem' };
  }
};

export const logout = async () => {
  localStorage.removeItem(SESSION_KEY);
  clearSavedCart();
  return { success: true };
};

/** Sesi hanya sah bila tokennya cocok dengan database; role selalu dibaca dari database. */
export const restoreSession = async () => {
  localStorage.removeItem(LEGACY_SESSION_KEY);
  let session;
  try {
    session = JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    session = null;
  }
  if (!session?.username || !session.token) return null;
  const user = await getUserByUsername(session.username);
  return user?.sessionToken === session.token ? toSessionUser(user) : null;
};

export const changeOwnPassword = async (username, password) => toSessionUser(await updatePassword(username, password));
