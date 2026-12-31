import { initDB, getAllProducts, getAllTransactions } from './db';
import { normalizeProduct, normalizeTransaction } from './records';

const APP_ID = 'kasir-saya';
const FORMAT_VERSION = 1;
const LAST_BACKUP_KEY = 'kios_last_backup';

// Akun pengguna sengaja tidak disertakan karena password masih tersimpan sebagai teks biasa.
export const createBackup = async () => ({
  app: APP_ID,
  version: FORMAT_VERSION,
  exportedAt: Date.now(),
  products: await getAllProducts(),
  transactions: await getAllTransactions(),
});

export const downloadBackup = async () => {
  const backup = await createBackup();
  const d = new Date(backup.exportedAt);
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `cadangan-kasir-${stamp}.json`;
  a.click();
  // Beberapa browser tablet membaca blob setelah klik selesai diproses
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  localStorage.setItem(LAST_BACKUP_KEY, String(backup.exportedAt));
  return backup;
};

export const getLastBackupTime = () => Number(localStorage.getItem(LAST_BACKUP_KEY)) || null;

const isNumber = Number.isFinite;
const isValidProduct = (p) =>
  Number.isSafeInteger(p?.id) && p.id > 0 && typeof p.name === 'string' &&
  (p.type === 'single' ? isNumber(p.price)
    : p.type === 'multi' && Array.isArray(p.variants) && p.variants.every((v) => typeof v?.name === 'string' && isNumber(v.price)));
const isValidTransaction = (t) =>
  typeof t?.id === 'string' && t.id !== '' &&
  [t.timestamp, t.total, t.payment, t.change].every(isNumber) &&
  Array.isArray(t.items) &&
  t.items.every((i) => typeof i?.name === 'string' && isNumber(i.price) && isNumber(i.qty));

/** Memeriksa isi file cadangan sepenuhnya sebelum ada data yang disentuh. */
export const parseBackup = (text) => {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('File bukan cadangan yang valid');
  }
  if (data?.app !== APP_ID || !Array.isArray(data.products) || !Array.isArray(data.transactions)) {
    throw new Error('File ini bukan cadangan Kasir Saya');
  }
  if (data.version !== FORMAT_VERSION) throw new Error('Versi file cadangan tidak didukung');
  if (!data.products.every(isValidProduct) || !data.transactions.every(isValidTransaction)) {
    throw new Error('File cadangan rusak atau tidak lengkap');
  }
  return data;
};

/**
 * Daftar produk diganti dengan isi cadangan. Transaksi hanya ditambahkan:
 * transaksi yang sudah ada di perangkat tidak pernah dihapus atau ditimpa.
 * Semuanya dalam satu transaksi database, jadi gagal sebagian = tidak ada yang berubah.
 */
export const restoreBackup = async (backup) => {
  const newProducts = backup.products.map(normalizeProduct);
  const backupTransactions = backup.transactions.map(normalizeTransaction);
  const db = await initDB();
  const dbTx = db.transaction(['products', 'transactions'], 'readwrite');
  const products = dbTx.objectStore('products');
  const transactions = dbTx.objectStore('transactions');
  const existingIds = new Set(await transactions.getAllKeys());
  const newTransactions = backupTransactions.filter((t) => !existingIds.has(t.id));

  await Promise.all([
    products.clear(),
    ...newProducts.map((p) => products.put(p)),
    ...newTransactions.map((t) => transactions.put(t)),
    dbTx.done,
  ]);
  return { products: newProducts.length, addedTransactions: newTransactions.length };
};
