import { useState } from 'react';
import { useApp } from '../stores/AppContext';
import { formatRupiah, formatDate } from '../utils/format';
import { filterTransactions } from '../utils/salesReport';
import { Eye, Search } from 'lucide-react';
import { DetailTransactionModal } from '../components/shared/DetailTransactionModal';
import { VoidTransactionModal } from '../components/shared/VoidTransactionModal';
import './HistoryPage.css';

const PAGE_SIZE = 100;
const NO_FILTER = { search: '', from: '', to: '' };

export const HistoryPage = () => {
  const { transactions, currentUser } = useApp();
  const [selectedTx, setSelectedTx] = useState(null);
  const [voidingTx, setVoidingTx] = useState(null);
  const [filter, setFilter] = useState(NO_FILTER);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const isAdmin = currentUser?.role === 'admin';
  const ownTransactions = isAdmin ? transactions : transactions.filter(tx => tx.cashierUsername === currentUser?.username);
  const filteredTransactions = filterTransactions(ownTransactions, filter);
  const total = filteredTransactions.reduce((sum, tx) => sum + (tx.voided ? 0 : tx.total), 0);
  const isFiltered = Boolean(filter.search || filter.from || filter.to);

  const updateFilter = (changes) => {
    setFilter({ ...filter, ...changes });
    setLimit(PAGE_SIZE);
  };

  return (
    <div className="history-page-container">
      <div className="page-header">
        <h2>Riwayat Transaksi</h2>
      </div>

      <div className="history-filters">
        <div className="search-bar">
          <Search size={18} className="search-icon" />
          <input type="text" aria-label="Cari transaksi" placeholder="Cari ID atau nama pembeli..." value={filter.search} onChange={e => updateFilter({ search: e.target.value })} />
        </div>
        <label>Dari <input type="date" className="form-input" value={filter.from} max={filter.to || undefined} onChange={e => updateFilter({ from: e.target.value })} /></label>
        <label>Sampai <input type="date" className="form-input" value={filter.to} min={filter.from || undefined} onChange={e => updateFilter({ to: e.target.value })} /></label>
        {isFiltered && <button className="btn btn-secondary" onClick={() => updateFilter(NO_FILTER)}>Hapus Filter</button>}
      </div>
      <p className="history-summary">{filteredTransactions.length} transaksi, total {formatRupiah(total)}</p>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID Transaksi</th>
              <th>Waktu</th>
              <th>Nama Pembeli</th>
              <th>Item</th>
              <th>Total</th>
              {isAdmin && <th>Kasir</th>}
              <th style={{ textAlign: 'center' }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredTransactions.slice(0, limit).map(tx => (
              <tr key={tx.id}>
                <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.9rem' }}>{tx.id}</td>
                <td>{formatDate(tx.timestamp)}</td>
                <td style={{ fontWeight: 500 }}>{tx.customerName || '-'}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{tx.items.length} macam</td>
                <td style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
                  <span className={tx.voided ? 'voided-total' : undefined}>{formatRupiah(tx.total)}</span>
                  {tx.voided && <span className="voided-badge">Dibatalkan</span>}
                </td>
                {isAdmin && <td>{tx.cashierName || tx.cashierUsername || '-'}</td>}
                <td style={{ textAlign: 'center' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => setSelectedTx(tx)}>
                    <Eye size={16} /> Lihat
                  </button>
                </td>
              </tr>
            ))}
            {filteredTransactions.length === 0 && (
              <tr><td colSpan={isAdmin ? 7 : 6} className="empty-state">{isFiltered ? 'Tidak ada transaksi yang cocok' : 'Belum ada transaksi'}</td></tr>
            )}
          </tbody>
        </table>
        {filteredTransactions.length > limit && (
          <button className="btn btn-secondary history-more" onClick={() => setLimit(limit + PAGE_SIZE)}>
            Tampilkan lebih banyak ({filteredTransactions.length - limit} lagi)
          </button>
        )}
      </div>

      {selectedTx && (
        <DetailTransactionModal
          transaction={selectedTx}
          onClose={() => setSelectedTx(null)}
          onVoid={isAdmin && !selectedTx.voided ? () => { setVoidingTx(selectedTx); setSelectedTx(null); } : undefined}
        />
      )}
      {voidingTx && <VoidTransactionModal transaction={voidingTx} onClose={() => setVoidingTx(null)} />}
    </div>
  );
};
