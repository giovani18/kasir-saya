import { useState } from 'react';
import { formatRupiah } from '../../utils/format';
import { formatShortAmount, getScale } from '../../utils/revenueChart';
import './RevenueChart.css';

export const RevenueChart = ({ data, unit }) => {
  const [active, setActive] = useState(null);
  const highest = Math.max(...data.map((d) => d.value));
  const { max, ticks } = getScale(highest);
  const peak = data.findIndex((d) => d.value === highest);
  // Label waktu dijarangkan agar selalu mendatar dan tidak bertumpuk
  const labelEvery = data.length > 24 ? 5 : data.length > 12 ? 2 : 1;
  const position = (i) => ((i + 0.5) / data.length) * 100;
  const selected = active === null ? null : data[active];

  if (highest === 0) return <p className="rp-empty">Belum ada penjualan pada periode ini.</p>;

  return (
    <div className="rc">
      <p className="rc-caption">Tertinggi: {data[peak].label}, <strong>{formatRupiah(highest)}</strong></p>
      <div className="rc-plot" role="group" aria-label={`Grafik pendapatan per ${unit}`} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null); }}>
        {ticks.map((tick) => (
          <div key={tick} className="rc-gridline" style={{ bottom: `${(tick / max) * 100}%` }}>
            <span>{formatShortAmount(tick)}</span>
          </div>
        ))}
        <div className="rc-columns">
          {data.map((d, i) => (
            <button
              key={d.label}
              type="button"
              className={`rc-column ${active === i ? 'active' : ''}`}
              aria-label={`${d.label}: ${formatRupiah(d.value)}, ${d.count} transaksi`}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(i)}
            >
              <span className="rc-bar" style={{ height: `${(d.value / max) * 100}%` }} />
              {(data.length - 1 - i) % labelEvery === 0 && <span className="rc-tick">{d.tick}</span>}
            </button>
          ))}
        </div>
        {selected ? (
          <div className="rc-tooltip" style={{ left: `clamp(84px, ${position(active)}%, calc(100% - 84px))` }}>
            <strong>{formatRupiah(selected.value)}</strong>
            <span>{selected.label}</span>
            <span>{selected.count} transaksi</span>
          </div>
        ) : (
          <span className="rc-peak" style={{ left: `clamp(24px, ${position(peak)}%, calc(100% - 24px))`, bottom: `calc(${(highest / max) * 100}% + 4px)` }}>
            {formatShortAmount(highest)}
          </span>
        )}
      </div>
      <details className="rc-table">
        <summary>Lihat angka dalam tabel</summary>
        <table>
          <thead><tr><th>Waktu</th><th>Transaksi</th><th>Pendapatan</th></tr></thead>
          <tbody>
            {data.map((d) => <tr key={d.label}><td>{d.label}</td><td>{d.count}</td><td>{formatRupiah(d.value)}</td></tr>)}
          </tbody>
        </table>
      </details>
    </div>
  );
};
