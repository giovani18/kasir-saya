import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { createUser, deleteUser, getAllProducts, getAllTransactions, getAllUsers, saveProduct, saveTransaction, seedDatabase } from '../src/utils/db';
import { login } from '../src/utils/auth';
import { createBackup, parseBackup, restoreBackup } from '../src/utils/backup';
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

describe('produk', () => {
  it.each([-5000, 0, '', 'abc', 10.5])('menolak harga %s', async (price) => {
    await expect(saveProduct({ name: 'A', type: 'single', price })).rejects.toThrow('Harga');
  });

  it('menyimpan harga sebagai angka', async () => {
    await saveProduct({ name: 'A', type: 'single', price: '5000', variants: [{ name: '', price: '' }] });
    expect(await getAllProducts()).toMatchObject([{ price: 5000 }]);
  });
});

describe('transaksi lama', () => {
  it('nama kasir format lama tetap terbaca', async () => {
    await saveTransaction(tx('T1', { cashier_username: 'kasir', cashier_name: 'Kasir Utama' }));
    expect(await getAllTransactions()).toMatchObject([{ cashierUsername: 'kasir', cashierName: 'Kasir Utama' }]);
  });
});

describe('cadangan', () => {
  it('memulihkan produk dan transaksi ke perangkat baru, tanpa password', async () => {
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
