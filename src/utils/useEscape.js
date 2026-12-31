import { useEffect } from 'react';

/** Menjalankan onEscape saat tombol Esc ditekan. Isi null untuk menonaktifkan. */
export const useEscape = (onEscape) => {
  useEffect(() => {
    if (!onEscape) return;
    const handler = (e) => { if (e.key === 'Escape') onEscape(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onEscape]);
};
