const CART_KEY = 'kios_cart';

export const saveCart = (username, items) => localStorage.setItem(CART_KEY, JSON.stringify({ username, items }));

export const clearSavedCart = () => localStorage.removeItem(CART_KEY);

/** Keranjang yang belum dibayar milik pengguna ini, untuk dipulihkan setelah muat ulang. */
export const loadCart = (username) => {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY));
    return saved?.username === username && Array.isArray(saved.items) ? saved.items : [];
  } catch {
    return [];
  }
};
