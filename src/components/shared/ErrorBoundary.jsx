import { Component } from 'react';

export class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Kesalahan tampilan:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div role="alert" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', width: '100%', height: '100%', padding: '24px', textAlign: 'center' }}>
        <h3>Terjadi kesalahan</h3>
        <p>Halaman ini gagal ditampilkan. Data yang sudah tersimpan tetap aman.</p>
        <button className="btn btn-primary" onClick={() => this.setState({ hasError: false })}>Coba Lagi</button>
        <button className="btn btn-secondary" onClick={() => window.location.reload()}>Muat Ulang Aplikasi</button>
      </div>
    );
  }
}
