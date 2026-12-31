import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../stores/AppContext';
import { formatRupiah } from '../utils/format';
import { buildSalesCsv } from '../utils/salesReport';
import { downloadFile, fileTimestamp } from '../utils/download';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronDown,
  BarChart2,
  ShoppingBag,
  Receipt,
  Download,
} from 'lucide-react';
import { buildRevenueSeries } from '../utils/revenueChart';
import { RevenueChart } from '../components/report/RevenueChart';
import './ReportPage.css';

/* ─── helpers ─── */
function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function addMonths(d, n) {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
}

const FILTER_OPTIONS = [
  { value: 'hari_ini', label: 'Hari Ini' },
  { value: '7hari', label: 'Mingguan (7 Hari)' },
  { value: '30hari', label: '30 Hari Terakhir' },
  { value: 'bulanan', label: 'Bulanan (1 Tahun)' },
];

const PERIOD_LABELS = {
  hari_ini: { period: 'Hari Ini', previous: 'kemarin', unit: 'Jam' },
  '7hari': { period: '7 Hari Terakhir', previous: '7 hari sebelumnya', unit: 'Hari' },
  '30hari': { period: '30 Hari Terakhir', previous: '30 hari sebelumnya', unit: 'Hari' },
  bulanan: { period: '12 Bulan Terakhir', previous: '12 bulan sebelumnya', unit: 'Bulan' },
};

/** Perubahan dibanding periode sebelumnya. value null = periode sebelumnya kosong. */
const Badge = ({ value, previous }) => {
  if (value === null) return <span className="rp-badge rp-badge-neutral">Belum ada pembanding</span>;
  if (value === 0) return <span className="rp-badge rp-badge-neutral"><Minus size={12} /> Sama dengan {previous}</span>;
  const up = value > 0;
  return (
    <span className={`rp-badge ${up ? 'rp-badge-up' : 'rp-badge-down'}`}>
      {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {up ? '+' : ''}{value}% dari {previous}
    </span>
  );
};

/* ─── component ─── */
export const ReportPage = () => {
  const { salesTransactions: transactions, transactions: allTransactions, showToast } = useApp();
  const [filter, setFilter] = useState('7hari');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  /* close dropdown on outside click */
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  /* ── date ranges for current & previous period ── */
  const { currentStart, currentEnd, prevStart, prevEnd } = useMemo(() => {
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = addDays(todayStart, 1);

    if (filter === 'hari_ini') {
      const prevS = addDays(todayStart, -1);
      const prevE = todayStart;
      return { currentStart: todayStart, currentEnd: todayEnd, prevStart: prevS, prevEnd: prevE };
    }
    if (filter === '7hari') {
      const curS = addDays(todayStart, -6);
      const prevS = addDays(curS, -7);
      return { currentStart: curS, currentEnd: todayEnd, prevStart: prevS, prevEnd: curS };
    }
    if (filter === '30hari') {
      const curS = addDays(todayStart, -29);
      const prevS = addDays(curS, -30);
      return { currentStart: curS, currentEnd: todayEnd, prevStart: prevS, prevEnd: curS };
    }
    // bulanan: last 12 months vs previous 12
    const curS = addMonths(new Date(todayStart.getFullYear(), todayStart.getMonth(), 1), -11);
    const prevS = addMonths(curS, -12);
    return { currentStart: curS, currentEnd: todayEnd, prevStart: prevS, prevEnd: curS };
  }, [filter]);

  /* ── filtered transactions ── */
  const currentTxs = useMemo(
    () =>
      transactions.filter(
        (tx) => tx.timestamp >= currentStart.getTime() && tx.timestamp < currentEnd.getTime()
      ),
    [transactions, currentStart, currentEnd]
  );
  const prevTxs = useMemo(
    () =>
      transactions.filter(
        (tx) => tx.timestamp >= prevStart.getTime() && tx.timestamp < prevEnd.getTime()
      ),
    [transactions, prevStart, prevEnd]
  );

  /* ── export: termasuk transaksi batal, sebagai catatan ── */
  const exportTxs = allTransactions.filter(
    (tx) => tx.timestamp >= currentStart.getTime() && tx.timestamp < currentEnd.getTime()
  );
  const handleExport = () => {
    downloadFile(buildSalesCsv(exportTxs), 'text/csv;charset=utf-8', `laporan-${filter}-${fileTimestamp(Date.now())}.csv`);
    showToast('Laporan diekspor');
  };

  /* ── summary cards ── */
  const { revenue, txCount, avgTx, revPerc, countPerc, avgPerc } = useMemo(() => {
    const revenue = currentTxs.reduce((s, tx) => s + tx.total, 0);
    const txCount = currentTxs.length;
    const avgTx = txCount > 0 ? Math.round(revenue / txCount) : 0;

    const prevRevenue = prevTxs.reduce((s, tx) => s + tx.total, 0);
    const prevCount = prevTxs.length;
    const prevAvg = prevCount > 0 ? Math.round(prevRevenue / prevCount) : 0;

    const perc = (cur, prev) => {
      if (prev === 0) return null;
      return Math.round(((cur - prev) / prev) * 100);
    };

    return {
      revenue,
      txCount,
      avgTx,
      revPerc: perc(revenue, prevRevenue),
      countPerc: perc(txCount, prevCount),
      avgPerc: perc(avgTx, prevAvg),
    };
  }, [currentTxs, prevTxs]);

  const chartData = useMemo(() => buildRevenueSeries(transactions, filter), [transactions, filter]);

  /* ── top 5 products ── */
  const top5 = useMemo(() => {
    const map = {};
    currentTxs.forEach((tx) => {
      (tx.items || []).forEach((item) => {
        if (!map[item.name]) {
          map[item.name] = { name: item.name, qty: 0, total: 0 };
        }
        map[item.name].qty += item.qty;
        map[item.name].total += item.price * item.qty;
      });
    });
    return Object.values(map)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [currentTxs]);

  /* ── label helpers ── */
  const filterLabel = FILTER_OPTIONS.find((o) => o.value === filter)?.label ?? '';
  const { period: periodLabel, previous: prevPeriodLabel, unit } = PERIOD_LABELS[filter];

  return (
    <div className="rp-container">
      {/* ── Header ── */}
      <div className="rp-header">
        <div>
          <h2 className="rp-title">Laporan Penjualan</h2>
          <p className="rp-subtitle">{periodLabel}</p>
        </div>
        <button className="btn btn-secondary rp-export-btn" disabled={exportTxs.length === 0} onClick={handleExport}>
          <Download size={16} /> Ekspor CSV
        </button>
        <div className="rp-filter-wrapper" ref={dropdownRef}>
          <button
            className="rp-filter-btn"
            onClick={() => setDropdownOpen((p) => !p)}
          >
            {filterLabel}
            <ChevronDown size={16} className={`rp-chevron ${dropdownOpen ? 'open' : ''}`} />
          </button>
          {dropdownOpen && (
            <div className="rp-dropdown">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  className={`rp-dropdown-item ${filter === opt.value ? 'active' : ''}`}
                  onClick={() => {
                    setFilter(opt.value);
                    setDropdownOpen(false);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Summary Cards ── */}
      <div className="rp-cards">
        {/* Pendapatan */}
        <div className="rp-card">
          <div className="rp-card-icon rp-icon-green">
            <BarChart2 size={22} />
          </div>
          <div className="rp-card-body">
            <p className="rp-card-label">Pendapatan</p>
            <p className="rp-card-value">{formatRupiah(revenue)}</p>
            <Badge value={revPerc} previous={prevPeriodLabel} />
          </div>
        </div>

        {/* Total Transaksi */}
        <div className="rp-card">
          <div className="rp-card-icon rp-icon-blue">
            <Receipt size={22} />
          </div>
          <div className="rp-card-body">
            <p className="rp-card-label">Jumlah Transaksi</p>
            <p className="rp-card-value">{txCount} Transaksi</p>
            <Badge value={countPerc} previous={prevPeriodLabel} />
          </div>
        </div>

        {/* Rata-rata Transaksi */}
        <div className="rp-card">
          <div className="rp-card-icon rp-icon-gray">
            <ShoppingBag size={22} />
          </div>
          <div className="rp-card-body">
            <p className="rp-card-label">Rata-rata Transaksi</p>
            <p className="rp-card-value">{formatRupiah(avgTx)}</p>
            <Badge value={avgPerc} previous={prevPeriodLabel} />
          </div>
        </div>
      </div>

      {/* ── Bottom section: Chart + Top5 ── */}
      <div className="rp-bottom">
        {/* Chart */}
        <div className="rp-chart-card">
          <h3 className="rp-section-title">Pendapatan per {unit}</h3>
          <RevenueChart key={filter} data={chartData} unit={unit} />
        </div>

        {/* Top 5 */}
        <div className="rp-top5-card">
          <h3 className="rp-section-title">5 Produk Terlaris</h3>
          {top5.length === 0 ? (
            <p className="rp-empty">Belum ada data transaksi pada periode ini.</p>
          ) : (
            <ol className="rp-top5-list">
              {top5.map((item, i) => (
                <li key={i} className="rp-top5-item">
                  <span className="rp-rank">{i + 1}</span>
                  <div className="rp-top5-info">
                    <span className="rp-top5-name">{item.name}</span>
                    <span className="rp-top5-qty">{formatRupiah(item.total)}</span>
                  </div>
                  <span className="rp-top5-total">{item.qty} pcs</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
};
