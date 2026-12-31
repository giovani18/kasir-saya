import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { createUser, deleteProduct, deleteUser, getAllProducts, getAllTransactions, getAllUsers, initDB, saveProduct, saveTransaction, saveUser, seedDatabase, voidTransaction } from '../src/utils/db';
import { changeOwnPassword, login, restoreSession } from '../src/utils/auth';
import { createBackup, parseBackup, restoreBackup } from '../src/utils/backup';
import { buildSalesCsv, filterTransactions } from '../src/utils/salesReport';
import { printReceipt } from '../src/utils/print';

const tx = (id, extra = {}) => ({ id, timestamp: 1, items: [{ name: 'A', price: 1000, qty: 1 }], total: 1000, payment: 1000, change: 0, ...extra });

describe('pengguna', () => {
  it('username beda huruf besar tidak menimpa admin', async () => {
    await seedDatabase();
    await expect(createUser({ username: ' Admin ', name: 'X', password: 'baru', role: 'kasir' })).rejects.toThrow();
    expect((await getAllUsers()).find((u) => u.username === 'admin').role).toBe('admin');
  });

  it('akun bawaan yang dihapus tidak bisa login lagi', async () => {
    await seedDatabase();
    expect((await login('kasir', 'kasir123')).success).toBe(true);
    await deleteUser('kasir');
    expect((await login('kasir', 'kasir123')).success).toBe(false);
  });
});

describe('password dan sesi', () => {
  it('password teks biasa dari versi lama diubah menjadi hash dan tetap bisa dipakai', async () => {
    const db = await initDB();
    await db.put('users', { username: 'ibu', name: 'Ibu', role: 'admin', password: 'rahasia' });
    await db.put('users', { username: 'kasir', name: 'K', role: 'kasir', password: 'kasir123' });
    await seedDatabase();
    const users = await db.getAll('users');
    expect(users).toHaveLength(2);
    expect(JSON.stringify(users)).not.toMatch(/rahasia|kasir123/);
    expect(await login('ibu', 'rahasia')).toMatchObject({ success: true, user: { mustChangePassword: false } });
    expect(await login('kasir', 'kasir123')).toMatchObject({ success: true, user: { mustChangePassword: true } });
  });

  it('password lama tidak berlaku setelah diganti', async () => {
    await seedDatabase();
    expect((await changeOwnPassword('admin', 'baru-aman')).mustChangePassword).toBe(false);
    expect((await login('admin', 'admin123')).success).toBe(false);
    expect((await login('admin', 'baru-aman')).success).toBe(true);
  });

  it('sesi palsu ditolak dan role dibaca dari database', async () => {
    await login('kasir', 'kasir123');
    const session = JSON.parse(localStorage.getItem('kios_session'));
    localStorage.setItem('kios_session', JSON.stringify({ ...session, role: 'admin' }));
    expect((await restoreSession()).role).toBe('kasir');
    localStorage.setItem('kios_session', JSON.stringify({ ...session, username: 'admin' }));
    expect(await restoreSession()).toBeNull();
  });

  it('ubah nama tanpa password tidak mengganti password', async () => {
    await seedDatabase();
    await saveUser({ username: 'kasir', name: 'Nama Baru', role: 'kasir', password: '' });
    expect(await login('kasir', 'kasir123')).toMatchObject({ success: true, user: { name: 'Nama Baru' } });
  });
});

describe('produk', () => {
  it('contoh produk tidak muncul lagi setelah semua dihapus, dan tidak dobel', async () => {
    await Promise.all([seedDatabase(), seedDatabase()]);
    const products = await getAllProducts();
    expect(products).toHaveLength(10);
    for (const p of products) await deleteProduct(p.id);
    await seedDatabase();
    expect(await getAllProducts()).toHaveLength(0);
  });

  it('menolak nama varian yang sama', async () => {
    const variants = [{ name: 'Dus', price: 1 }, { name: ' dus ', price: 2 }];
    await expect(saveProduct({ name: 'A', type: 'multi', variants })).rejects.toThrow('sama');
  });

  it.each([-5000, 0, '', 'abc', 10.5])('menolak harga %s', async (price) => {
    await expect(saveProduct({ name: 'A', type: 'single', price })).rejects.toThrow('Harga');
  });

  it('menyimpan harga sebagai angka', async () => {
    await saveProduct({ name: 'A', type: 'single', price: '5000', variants: [{ name: '', price: '' }] });
    expect((await getAllProducts()).find((p) => p.name === 'A').price).toBe(5000);
  });
});

describe('transaksi lama', () => {
  it('nama kasir format lama tetap terbaca', async () => {
    await saveTransaction(tx('T1', { cashier_username: 'kasir', cashier_name: 'Kasir Utama' }));
    expect(await getAllTransactions()).toMatchObject([{ cashierUsername: 'kasir', cashierName: 'Kasir Utama' }]);
  });
});

describe('riwayat dan laporan', () => {
  const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();

  it('filter tanggal mencakup hari awal dan akhir, serta mencari ID dan pembeli', () => {
    const list = [
      tx('TRX-A', { timestamp: at(2026, 12, 30, 23), customerName: 'Budi' }),
      tx('TRX-B', { timestamp: at(2026, 12, 31, 0) }),
      tx('TRX-C', { timestamp: at(2026, 12, 31, 23) }),
      tx('TRX-D', { timestamp: at(2027, 1, 1, 0) }),
    ];
    const ids = (f) => filterTransactions(list, f).map((t) => t.id);
    expect(ids({ from: '2026-12-31', to: '2026-12-31' })).toEqual(['TRX-B', 'TRX-C']);
    expect(ids({ search: ' budi ' })).toEqual(['TRX-A']);
    expect(ids({ search: 'trx-d' })).toEqual(['TRX-D']);
    expect(ids({})).toHaveLength(4);
  });

  it('pembatalan wajib beralasan, tetap tercatat, dan hanya sekali', async () => {
    await saveTransaction(tx('T1'));
    await expect(voidTransaction('T1', { reason: '  ', by: 'A' })).rejects.toThrow('Alasan');
    await voidTransaction('T1', { reason: ' salah ', by: 'A' });
    expect((await getAllTransactions())[0]).toMatchObject({ total: 1000, voided: { reason: 'salah', by: 'A' } });
    await expect(voidTransaction('T1', { reason: 'lagi', by: 'A' })).rejects.toThrow('sudah');
    const { transactions } = parseBackup(JSON.stringify(await createBackup()));
    expect(transactions[0].voided.reason).toBe('salah');
  });

  it('CSV: transaksi batal bernilai 0, tanda kutip dan rumus aman', () => {
    const csv = buildSalesCsv([
      tx('T2', { timestamp: at(2026, 12, 31), customerName: '=1+1', items: [{ name: 'Paku 2" ; besar', variantName: null, price: '500', qty: 3 }] }),
      tx('T1', { timestamp: at(2026, 12, 30), voided: { at: 1, by: 'A', reason: 'salah' } }),
    ]);
    const lines = csv.split('\r\n');
    expect(csv.startsWith('\uFEFF"ID Transaksi";')).toBe(true);
    expect(lines[1]).toBe('"T1";"2026-12-30";"12:00";"";"";"A";"";1;1000;0;"Dibatalkan";"salah"');
    expect(lines[2]).toBe('"T2";"2026-12-31";"12:00";"";"\'=1+1";"Paku 2"" ; besar";"";3;500;1500;"Selesai";""');
  });
});

describe('cadangan', () => {
  it('memulihkan produk dan transaksi ke perangkat baru, tanpa password', async () => {
    for (const p of await getAllProducts()) await deleteProduct(p.id);
    await saveProduct({ name: 'Asli', type: 'multi', variants: [{ name: 'Dus', price: 9000 }] });
    await saveTransaction(tx('T1'));
    const text = JSON.stringify(await createBackup());
    expect(text).not.toMatch(/password|users/);

    globalThis.indexedDB = new IDBFactory();
    await seedDatabase();
    await saveTransaction(tx('T2'));
    await restoreBackup(parseBackup(text));

    expect((await getAllProducts()).map((p) => p.name)).toEqual(['Asli']);
    expect((await getAllTransactions()).map((t) => t.id)).toEqual(['T1', 'T2']);
    await saveProduct({ name: 'Baru', type: 'single', price: 1 });
    expect(await getAllProducts()).toHaveLength(2);
  });

  it('tidak menimpa transaksi yang sudah ada', async () => {
    await saveTransaction(tx('T1', { total: 7777 }));
    await restoreBackup({ products: [], transactions: [tx('T1')] });
    expect((await getAllTransactions())[0].total).toBe(7777);
  });

  it.each([
    'bukan json', 'null', '{}',
    JSON.stringify({ app: 'kasir-saya', version: 2, products: [], transactions: [] }),
    JSON.stringify({ app: 'kasir-saya', version: 1, products: [{ id: 1, name: 'A', type: 'multi' }], transactions: [] }),
    JSON.stringify({ app: 'kasir-saya', version: 1, products: [], transactions: [{ id: 'T' }] }),
  ])('menolak file tidak valid: %s', (text) => {
    expect(() => parseBackup(text)).toThrow();
  });
});

it('struk cetak menampilkan nama pembeli sebagai teks', () => {
  const append = vi.spyOn(document.body, 'appendChild');
  printReceipt({ ...tx('T1'), customerName: '<img src=x onerror=alert(1)>' });
  const doc = append.mock.calls[0][0].contentWindow.document;
  expect(doc.querySelector('img')).toBeNull();
  expect(doc.body.textContent).toContain('<img src=x onerror=alert(1)>');
});
