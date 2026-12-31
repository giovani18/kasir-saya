import { openDB } from 'idb';
import { getProductError, normalizeProduct, normalizeTransaction } from './records';
import { DEFAULT_PASSWORDS, hashPassword } from './password';

const DB_NAME = 'kios_bu_sribekti_db';
const DB_VERSION = 2;

const SEED_PRODUCTS = [
  { name: 'Minyak Goreng Sinco', category: 'Sembako', type: 'multi', variants: [{ name: '1L Eceran', price: 15000 }, { name: '2L Eceran', price: 29000 }, { name: '1 Dus (12L)', price: 170000 }] },
  { name: 'Gula Pasir Gulaku 1kg', category: 'Sembako', type: 'single', price: 17500 },
  { name: 'Beras Pandan Wangi 5kg', category: 'Sembako', type: 'single', price: 78000 },
  { name: 'Tepung Terigu Segitiga Biru 1kg', category: 'Sembako', type: 'single', price: 13500 },
  { name: 'Indomie Goreng', category: 'Makanan & Mie', type: 'single', price: 3500 },
  { name: 'Indomie Ayam Bawang', category: 'Makanan & Mie', type: 'single', price: 3200 },
  { name: 'Teh Pucuk Harum 350ml', category: 'Minuman', type: 'single', price: 4000 },
  { name: 'Aqua Mineral', category: 'Minuman', type: 'multi', variants: [{ name: '600ml Botol', price: 3500 }, { name: '1.5L Botol', price: 6500 }, { name: '1 Dus Botol 600ml', price: 68000 }] },
  { name: 'Sabun Mandi Lifebuoy Merah', category: 'Sabun & Cuci', type: 'single', price: 4500 },
  { name: 'Deterjen Rinso Cair 800ml', category: 'Sabun & Cuci', type: 'single', price: 21000 }
];

const DEFAULT_USERS = [
  { username: 'admin', password: 'admin123', role: 'admin', name: 'Administrator' },
  { username: 'kasir', password: 'kasir123', role: 'kasir', name: 'Kasir Utama' }
];

export const initDB = async () => {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('products')) {
        const productStore = db.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
        productStore.createIndex('category', 'category', { unique: false });
        // Contoh produk hanya diisi sekali, saat database pertama kali dibuat
        for (const product of SEED_PRODUCTS) productStore.add({ ...product, createdAt: Date.now() });
      }
      if (!db.objectStoreNames.contains('transactions')) {
        const transactionStore = db.createObjectStore('transactions', { keyPath: 'id' });
        transactionStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
      if (!db.objectStoreNames.contains('users')) {
        db.createObjectStore('users', { keyPath: 'username' });
      }
    },
  });
};

const toHashedUser = async ({ password, ...user }) => ({
  ...user,
  passwordHash: await hashPassword(password),
  mustChangePassword: DEFAULT_PASSWORDS.includes(password),
});

/** Membuat akun bawaan bila belum ada akun, dan mengubah password teks biasa dari versi lama menjadi hash. */
export const seedDatabase = async () => {
  const db = await initDB();
  const users = await db.getAll('users');
  const isEmpty = users.length === 0;
  const pending = isEmpty ? DEFAULT_USERS : users.filter((u) => !u.passwordHash);
  if (pending.length === 0) return;

  // Hash dihitung sebelum transaksi dibuka karena IndexedDB menutup transaksi yang menganggur
  const hashed = await Promise.all(pending.map(toHashedUser));
  const tx = db.transaction('users', 'readwrite');
  for (const user of hashed) {
    const current = await tx.store.get(user.username);
    if (isEmpty ? !current : current && !current.passwordHash) await tx.store.put(user);
  }
  await tx.done;
};

// --- Product Operations ---
export const getAllProducts = async () => {
  const db = await initDB();
  return (await db.getAll('products')).map(normalizeProduct);
};

export const saveProduct = async (productData) => {
  const product = normalizeProduct(productData);
  const error = getProductError(product);
  if (error) throw new Error(error);
  const db = await initDB();
  if (product.id) {
    return db.put('products', product);
  } else {
    const newProduct = { ...product, createdAt: Date.now() };
    return db.add('products', newProduct);
  }
};

export const deleteProduct = async (id) => {
  const db = await initDB();
  return db.delete('products', Number(id));
};

// --- Transaction Operations ---
export const getAllTransactions = async () => {
  const db = await initDB();
  return (await db.getAll('transactions')).map(normalizeTransaction);
};

export const saveTransaction = async (transaction) => {
  const db = await initDB();
  await db.put('transactions', transaction);
  return transaction;
};

/** Menandai transaksi batal. Datanya tetap disimpan sebagai catatan. */
export const voidTransaction = async (id, { reason, by }) => {
  const cleanReason = reason.trim();
  if (!cleanReason) throw new Error('Alasan pembatalan wajib diisi');
  const db = await initDB();
  const tx = db.transaction('transactions', 'readwrite');
  const existing = await tx.store.get(id);
  if (!existing) throw new Error('Transaksi tidak ditemukan');
  if (existing.voided) throw new Error('Transaksi sudah dibatalkan');
  await tx.store.put({ ...existing, voided: { at: Date.now(), by, reason: cleanReason } });
  await tx.done;
};

// --- User Operations ---
// Hash password dan token sesi tidak pernah dikirim ke tampilan.
export const getAllUsers = async () => {
  const db = await initDB();
  return (await db.getAll('users')).map(({ username, name, role }) => ({ username, name, role }));
};

// Menolak (ConstraintError) bila username sudah ada, sehingga akun lama tidak tertimpa.
export const createUser = async ({ username, name, role, password }) => {
  const user = await toHashedUser({ username: username.toLowerCase().trim(), name, role, password });
  const db = await initDB();
  return db.add('users', user);
};

const updateUser = async (username, changes) => {
  const db = await initDB();
  const tx = db.transaction('users', 'readwrite');
  const existing = await tx.store.get(username);
  if (!existing) throw new Error('Pengguna tidak ditemukan');
  const updated = { ...existing, ...changes };
  await tx.store.put(updated);
  await tx.done;
  return updated;
};

/** Password hanya berubah bila diisi. */
export const saveUser = async ({ username, name, role, password }) => {
  await updateUser(username, { name, role });
  if (password) await updatePassword(username, password);
};

export const updatePassword = async (username, password) => {
  const { passwordHash, mustChangePassword } = await toHashedUser({ password });
  return updateUser(username, { passwordHash, mustChangePassword });
};

export const setSessionToken = (username, sessionToken) => updateUser(username, { sessionToken });

export const deleteUser = async (username) => {
  const db = await initDB();
  return db.delete('users', username);
};

/** Data lengkap termasuk hash, hanya untuk proses login. */
export const getUserByUsername = async (username) => {
  const db = await initDB();
  return (await db.get('users', username.toLowerCase().trim())) || null;
};
