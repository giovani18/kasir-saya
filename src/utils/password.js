import bcrypt from 'bcryptjs';

export const MIN_PASSWORD_LENGTH = 6;
export const DEFAULT_PASSWORDS = ['admin123', 'kasir123'];

export const hashPassword = (password) => bcrypt.hash(password, 10);
export const verifyPassword = (password, hash) => bcrypt.compare(password, hash);

/** Pesan kesalahan untuk password baru, atau null bila boleh dipakai. */
export const getPasswordError = (password) => {
  if (password.length < MIN_PASSWORD_LENGTH) return `Password minimal ${MIN_PASSWORD_LENGTH} karakter`;
  if (DEFAULT_PASSWORDS.includes(password)) return 'Password bawaan tidak boleh dipakai';
  return null;
};
