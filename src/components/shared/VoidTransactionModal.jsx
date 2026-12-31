import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../../stores/AppContext';
import { formatRupiah } from '../../utils/format';
import { useEscape } from '../../utils/useEscape';

export const VoidTransactionModal = ({ transaction, onClose }) => {
  const { voidTransaction } = useApp();
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  useEscape(saving ? null : onClose);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || !reason.trim()) return;
    setSaving(true);
    if (await voidTransaction(transaction.id, reason)) onClose();
    else setSaving(false);
  };

  return (
    <div className="modal-backdrop">
      <form className="modal-content animate-scale-in" style={{ width: '440px' }} onSubmit={handleSubmit}>
        <div className="modal-header">
          <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-danger)' }}>
            <AlertTriangle size={20} /> Batalkan Transaksi?
          </h3>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <p>{transaction.id} senilai <strong>{formatRupiah(transaction.total)}</strong> tidak akan dihitung di pendapatan. Tindakan ini tidak dapat dikembalikan.</p>
          <div>
            <label className="form-label" htmlFor="void-reason">Alasan pembatalan</label>
            <input id="void-reason" className="form-input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Misal: salah input barang" maxLength={200} required autoFocus />
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={onClose}>Kembali</button>
          <button type="submit" className="btn btn-danger" disabled={saving || !reason.trim()}>Ya, Batalkan</button>
        </div>
      </form>
    </div>
  );
};
