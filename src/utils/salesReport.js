/** Menyaring riwayat. from/to berformat YYYY-MM-DD (waktu setempat) dan keduanya ikut terhitung. */
export const filterTransactions = (transactions, { search = '', from = '', to = '' }) => {
  const keyword = search.trim().toLowerCase();
  const start = from ? new Date(`${from}T00:00`).getTime() : -Infinity;
  let end = Infinity;
  if (to) {
    const nextDay = new Date(`${to}T00:00`);
    nextDay.setDate(nextDay.getDate() + 1);
    end = nextDay.getTime();
  }
  return transactions.filter((tx) =>
    tx.timestamp >= start && tx.timestamp < end &&
    (tx.id.toLowerCase().includes(keyword) || (tx.customerName || '').toLowerCase().includes(keyword)));
};

const HEADERS = ['ID Transaksi', 'Tanggal', 'Jam', 'Kasir', 'Pembeli', 'Barang', 'Varian', 'Qty', 'Harga', 'Pendapatan', 'Status', 'Alasan Batal'];

const toCell = (value) => {
  if (typeof value === 'number') return String(value);
  // Teks berawalan = + - @ bisa dijalankan Excel sebagai rumus
  const text = String(value ?? '').replace(/^(?=[=+\-@\t\r])/, "'");
  return `"${text.replaceAll('"', '""')}"`;
};

/**
 * Satu baris per barang. Pendapatan transaksi batal bernilai 0, sehingga jumlah kolomnya sama dengan laporan.
 * Pemisah titik koma dan BOM dipakai agar terbaca benar di Excel berbahasa Indonesia.
 */
export const buildSalesCsv = (transactions) => {
  const pad = (n) => String(n).padStart(2, '0');
  const rows = [...transactions].sort((a, b) => a.timestamp - b.timestamp).flatMap((tx) => {
    const d = new Date(tx.timestamp);
    return tx.items.map((item) => [
      tx.id,
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      `${pad(d.getHours())}:${pad(d.getMinutes())}`,
      tx.cashierName || tx.cashierUsername,
      tx.customerName,
      item.name,
      item.variantName,
      item.qty,
      Number(item.price),
      tx.voided ? 0 : item.price * item.qty,
      tx.voided ? 'Dibatalkan' : 'Selesai',
      tx.voided?.reason,
    ]);
  });
  return '\uFEFF' + [HEADERS, ...rows].map((row) => row.map(toCell).join(';')).join('\r\n');
};
