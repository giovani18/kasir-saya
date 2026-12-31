import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import App from '../src/App';
import { ErrorBoundary } from '../src/components/shared/ErrorBoundary';
import { getAllTransactions, getAllUsers } from '../src/utils/db';

const login = async (username, password) => {
  fireEvent.change(await screen.findByPlaceholderText('Masukkan username'), { target: { value: username } });
  fireEvent.change(screen.getByPlaceholderText('Masukkan password'), { target: { value: password } });
  fireEvent.click(screen.getByText('Masuk ke Sistem'));
  await screen.findByText('Ganti Password');
  expect(screen.queryByRole('navigation')).toBeNull();
  fireEvent.change(screen.getByLabelText(/Password baru \(/), { target: { value: 'aman-sekali' } });
  fireEvent.change(screen.getByLabelText(/Ulangi/), { target: { value: 'aman-sekali' } });
  fireEvent.click(screen.getByText('Simpan Password'));
  await screen.findByTitle('Keluar');
};
const nav = (label) => fireEvent.click(within(screen.getByRole('navigation')).getByText(label));
const editProduct = async (name) => {
  nav('Produk');
  fireEvent.click(within((await screen.findByText(name)).closest('tr')).getByTitle('Edit Produk'));
};

it('kasir: bayar dua kali cepat = satu transaksi, tampil di riwayat', async () => {
  render(<App />);
  await login('kasir', 'kasir123');
  fireEvent.click(await screen.findByText('Indomie Goreng'));
  fireEvent.click(screen.getByText(/Bayar Sekarang/));
  fireEvent.click(screen.getByText('Uang Pas'));
  const form = screen.getByText('Bayar').closest('form');
  fireEvent.submit(form);
  fireEvent.submit(form);
  await screen.findByText('Detail Transaksi');
  const saved = await getAllTransactions();
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ total: 3500, cashierUsername: 'kasir' });
  nav('Riwayat');
  expect(await screen.findByText(saved[0].id)).toBeTruthy();
});

it('keranjang kosong setelah logout', async () => {
  render(<App />);
  await login('kasir', 'kasir123');
  fireEvent.click(await screen.findByText('Indomie Goreng'));
  expect(screen.queryByText('Belum ada barang')).toBeNull();
  fireEvent.click(screen.getByTitle('Keluar'));
  expect(localStorage.getItem('kios_cart')).toBeNull();
  await login('admin', 'admin123');
  nav('Kasir');
  expect(await screen.findByText('Belum ada barang')).toBeTruthy();
});

it('keranjang tetap ada setelah aplikasi dimuat ulang', async () => {
  const { unmount } = render(<App />);
  await login('kasir', 'kasir123');
  fireEvent.click(await screen.findByText('Indomie Goreng'));
  unmount();
  render(<App />);
  await screen.findByTitle('Keluar');
  expect(screen.queryByText('Belum ada barang')).toBeNull();
});

it('Esc menutup modal dan dashboard menampilkan produk terlaris', async () => {
  render(<App />);
  await login('admin', 'admin123');
  nav('Kasir');
  fireEvent.click(await screen.findByText('Indomie Goreng'));
  fireEvent.click(screen.getByText(/Bayar Sekarang/));
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByText('Uang Pas')).toBeNull();
  fireEvent.click(screen.getByText(/Bayar Sekarang/));
  fireEvent.click(screen.getByText('Uang Pas'));
  fireEvent.click(screen.getByText('Bayar'));
  await screen.findByText('Detail Transaksi');
  nav('Dashboard');
  expect(screen.getByText('1 pcs')).toBeTruthy();
});

it('admin membatalkan transaksi: pendapatan berkurang, kasir tidak bisa membatalkan', async () => {
  render(<App />);
  await login('kasir', 'kasir123');
  fireEvent.click(await screen.findByText('Indomie Goreng'));
  fireEvent.click(screen.getByText(/Bayar Sekarang/));
  fireEvent.click(screen.getByText('Uang Pas'));
  fireEvent.click(screen.getByText('Bayar'));
  await screen.findByText('Detail Transaksi');
  nav('Riwayat');
  fireEvent.click(await screen.findByText('Lihat'));
  expect(screen.queryByText('Batalkan Transaksi')).toBeNull();
  fireEvent.click(screen.getByTitle('Keluar'));

  await login('admin', 'admin123');
  await screen.findByText('1 Transaksi');
  nav('Riwayat');
  fireEvent.click(await screen.findByText('Lihat'));
  fireEvent.click(screen.getByText('Batalkan Transaksi'));
  expect(screen.getByText('Ya, Batalkan').disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Alasan pembatalan'), { target: { value: 'salah barang' } });
  fireEvent.click(screen.getByText('Ya, Batalkan'));
  expect(await screen.findByText('Dibatalkan')).toBeTruthy();
  nav('Dashboard');
  expect(screen.getByText('0 Transaksi')).toBeTruthy();
});

it('batal edit varian tidak mengubah harga', async () => {
  render(<App />);
  await login('admin', 'admin123');
  await editProduct('Minyak Goreng Sinco');
  fireEvent.change(screen.getByDisplayValue('15000'), { target: { value: '1' } });
  fireEvent.click(screen.getByText('Batal'));
  const row = screen.getByText('Minyak Goreng Sinco').closest('tr');
  expect(within(row).getByText(/Rp 15\.000 – Rp 170\.000/)).toBeTruthy();
  fireEvent.click(within(row).getByText('3 varian'));
  expect(within(screen.getByText('1L Eceran').closest('li')).getByText('Rp 15.000')).toBeTruthy();
});

it('produk satu varian bisa diubah menjadi banyak varian', async () => {
  render(<App />);
  await login('admin', 'admin123');
  await editProduct('Gula Pasir Gulaku 1kg');
  fireEvent.click(screen.getByText('Banyak Varian'));
  fireEvent.change(screen.getByPlaceholderText(/1 Dus/), { target: { value: 'Karung' } });
  fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '90000' } });
  fireEvent.click(screen.getByText('Simpan Produk'));
  fireEvent.click(await screen.findByText('1 varian'));
  expect(within(screen.getByText('Karung').closest('li')).getByText('Rp 90.000')).toBeTruthy();
});

it('admin terakhir tidak bisa diturunkan menjadi kasir', async () => {
  render(<App />);
  await login('admin', 'admin123');
  nav('Pengguna');
  const row = (await screen.findByText('Admin (akses penuh)')).closest('tr');
  fireEvent.click(within(row).getByTitle('Edit Pengguna'));
  fireEvent.click(screen.getByText('Kasir (Terbatas)'));
  fireEvent.click(screen.getByText('Simpan'));
  expect(screen.getByText(/minimal satu admin/)).toBeTruthy();
  expect((await getAllUsers()).find((u) => u.username === 'admin').role).toBe('admin');
});

it('error boundary menampilkan pesan, bukan layar kosong', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = () => { throw new Error('rusak'); };
  render(<ErrorBoundary><Broken /></ErrorBoundary>);
  await waitFor(() => expect(screen.getByText('Terjadi kesalahan')).toBeTruthy());
});
