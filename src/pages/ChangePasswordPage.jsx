import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useApp } from '../stores/AppContext';
import { changeOwnPassword, logout } from '../utils/auth';
import { getPasswordError } from '../utils/password';
import './LoginPage.css';

export const ChangePasswordPage = () => {
  const { currentUser, setCurrentUser, showToast } = useApp();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const invalid = getPasswordError(password) || (password !== confirmation ? 'Kedua password tidak sama' : null);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    try {
      setCurrentUser(await changeOwnPassword(currentUser.username, password));
      showToast('Password berhasil diganti');
    } catch (err) {
      console.error(err);
      setError('Gagal menyimpan password');
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    setCurrentUser(null);
  };

  return (
    <div className="login-container">
      <div className="login-background"></div>
      <div className="login-card animate-scale-in">
        <div className="login-header">
          <div className="login-logo"><KeyRound size={32} /></div>
          <h2>Ganti Password</h2>
          <p>Akun <strong>{currentUser.username}</strong> masih memakai password bawaan. Buat password baru dan catat di tempat aman.</p>
        </div>
        <form onSubmit={handleSubmit} className="login-form">
          {error && <div role="alert" style={{ color: 'var(--color-danger)' }}>{error}</div>}
          <div>
            <label className="form-label" htmlFor="new-password">Password baru (minimal 6 karakter)</label>
            <input id="new-password" className="form-input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
          </div>
          <div>
            <label className="form-label" htmlFor="confirm-password">Ulangi password baru</label>
            <input id="confirm-password" className="form-input" type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary login-btn" disabled={saving}>Simpan Password</button>
          <button type="button" className="btn btn-secondary" onClick={handleLogout}>Keluar</button>
        </form>
      </div>
    </div>
  );
};
