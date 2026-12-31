import { useRef, useState } from 'react';
import { AlertTriangle, Download, Upload } from 'lucide-react';
import { useApp } from '../stores/AppContext';
import { downloadBackup, getLastBackupTime, parseBackup, restoreBackup } from '../utils/backup';
import { formatDate } from '../utils/format';
import { useEscape } from '../utils/useEscape';
import './BackupPage.css';

export const BackupPage = () => {
  const { products, transactions, cart, showToast, refreshProducts, refreshTransactions } = useApp();
  const [lastBackup, setLastBackup] = useState(getLastBackupTime);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef(null);
  useEscape(pending && !busy ? () => setPending(null) : null);

  const handleDownload = async () => {
    try {
      const backup = await downloadBackup();
      setLastBackup(backup.exportedAt);
      showToast('File cadangan dibuat');
    } catch (e) {
      console.error(e);
      showToast('Gagal membuat cadangan', 'error');
    }
  };

  const handleFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPending(parseBackup(await file.text()));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRestore = async () => {
    setBusy(true);
    try {
      const result = await restoreBackup(pending);
      await Promise.all([refreshProducts(), refreshTransactions()]);
      showToast(`Dipulihkan: ${result.products} produk, ${result.addedTransactions} transaksi baru`);
    } catch (e) {
      console.error(e);
      showToast('Gagal memulihkan. Data tidak berubah.', 'error');
    } finally {
      setPending(null);
      setBusy(false);
    }
  };

  return (
    <div className="backup-page-container">
      <div className="page-header"><h2>Cadangan Data</h2></div>

      <section className="backup-card">
        <h3>Buat Cadangan</h3>
        <p>Simpan {products.length} produk dan {transactions.length} transaksi ke sebuah file. Salin file itu ke luar tablet, misalnya ke Google Drive atau WhatsApp.</p>
        <p>Akun pengguna dan password tidak ikut disimpan.</p>
        <p><strong>Cadangan terakhir: {lastBackup ? formatDate(lastBackup) : 'belum pernah'}</strong></p>
        <button className="btn btn-primary" onClick={handleDownload}><Download size={18} /> Unduh Cadangan</button>
      </section>

      <section className="backup-card">
        <h3>Pulihkan Data</h3>
        <p>Daftar produk diganti dengan isi file. Transaksi dari file ditambahkan, dan transaksi di tablet ini tidak dihapus.</p>
        {cart.length > 0 && <p>Selesaikan atau kosongkan keranjang terlebih dahulu.</p>}
        <input ref={fileInput} type="file" accept=".json,application/json" onChange={handleFile} hidden data-testid="backup-file" />
        <button className="btn btn-secondary" disabled={cart.length > 0} onClick={() => fileInput.current.click()}><Upload size={18} /> Pilih File Cadangan</button>
      </section>

      {pending && (
        <div className="modal-backdrop">
          <div className="modal-content animate-scale-in" style={{ width: '440px' }}>
            <div className="modal-header">
              <h3 className="modal-title backup-warning"><AlertTriangle size={20} /> Pulihkan Data?</h3>
            </div>
            <div className="modal-body">
              <p>Cadangan tanggal {formatDate(pending.exportedAt)} berisi {pending.products.length} produk dan {pending.transactions.length} transaksi.</p>
              <p><strong>{products.length} produk di tablet ini akan diganti.</strong> Transaksi yang sudah ada tetap disimpan.</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" disabled={busy} onClick={() => setPending(null)}>Batal</button>
              <button className="btn btn-danger" disabled={busy} onClick={handleRestore}>Ya, Pulihkan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
