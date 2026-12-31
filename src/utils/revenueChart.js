/** Skala sumbu dengan angka bulat (kelipatan 1, 2, 2,5, atau 5) yang selalu memuat nilai tertinggi. */
export const getScale = (maxValue) => {
  const rough = Math.max(maxValue, 4) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * magnitude >= rough) * magnitude;
  const count = Math.ceil(Math.max(maxValue, 4) / step);
  return { max: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
};

export const formatShortAmount = (value) => {
  const format = (n) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 });
  if (value >= 1_000_000) return `${format(value / 1_000_000)} jt`;
  if (value >= 1_000) return `${format(value / 1_000)} rb`;
  return format(value);
};

const OPEN_HOUR = 7;
const CLOSE_HOUR = 20;

const hourBuckets = (transactions, now) => {
  const day = (hour) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour);
  const hours = transactions
    .filter((tx) => tx.timestamp >= day(0).getTime() && tx.timestamp < day(24).getTime())
    .map((tx) => new Date(tx.timestamp).getHours());
  const first = Math.min(OPEN_HOUR, ...hours);
  const last = Math.max(CLOSE_HOUR, ...hours);
  return Array.from({ length: last - first + 1 }, (_, i) => {
    const hour = String(first + i).padStart(2, '0');
    return { start: day(first + i), end: day(first + i + 1), tick: hour, label: `Pukul ${hour}.00–${hour}.59` };
  });
};

const dayBuckets = (days, now) => Array.from({ length: days }, (_, i) => {
  const day = (offset) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - i) + offset);
  return {
    start: day(0),
    end: day(1),
    tick: day(0).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
    label: day(0).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' }),
  };
});

const monthBuckets = (now) => Array.from({ length: 12 }, (_, i) => {
  const month = (offset) => new Date(now.getFullYear(), now.getMonth() - (11 - i) + offset, 1);
  return {
    start: month(0),
    end: month(1),
    tick: month(0).toLocaleDateString('id-ID', { month: 'short' }),
    label: month(0).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
  };
});

/** Pendapatan dan jumlah transaksi per jam (hari ini), per hari, atau per bulan. */
export const buildRevenueSeries = (transactions, filter, now = new Date()) => {
  const buckets =
    filter === 'hari_ini' ? hourBuckets(transactions, now)
      : filter === 'bulanan' ? monthBuckets(now)
        : dayBuckets(filter === '7hari' ? 7 : 30, now);
  return buckets.map(({ start, end, tick, label }) => {
    const inBucket = transactions.filter((tx) => tx.timestamp >= start.getTime() && tx.timestamp < end.getTime());
    return { tick, label, value: inBucket.reduce((sum, tx) => sum + tx.total, 0), count: inBucket.length };
  });
};
