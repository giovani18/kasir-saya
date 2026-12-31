import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RevenueChart } from '../src/components/report/RevenueChart';
import { buildRevenueSeries, formatShortAmount, getScale } from '../src/utils/revenueChart';

const now = new Date(2026, 11, 31, 15);
const sale = (total, ...date) => ({ total, timestamp: new Date(...date).getTime() });

describe('data grafik', () => {
  it.each([[3_650_000, 4_000_000], [1_513_000, 2_000_000], [7_500, 8_000], [100, 100], [0, 4]])('skala bulat untuk %i', (value, max) => {
    const scale = getScale(value);
    expect(scale.max).toBe(max);
    expect(scale.ticks.at(-1)).toBe(max);
  });

  it('angka ringkas', () => {
    expect([0, 500, 2_500, 1_250_000].map(formatShortAmount)).toEqual(['0', '500', '2,5 rb', '1,25 jt']);
  });

  it('hari ini dibagi per jam dan memuat jam di luar jam buka', () => {
    const series = buildRevenueSeries([sale(1000, 2026, 11, 31, 5, 30), sale(500, 2026, 11, 31, 9), sale(700, 2026, 11, 31, 9, 59), sale(9, 2026, 11, 30, 9)], 'hari_ini', now);
    expect(series[0]).toMatchObject({ tick: '05', value: 1000 });
    expect(series.find((d) => d.tick === '09')).toMatchObject({ value: 1200, count: 2 });
    expect(series.at(-1).tick).toBe('20');
    expect(series.reduce((s, d) => s + d.value, 0)).toBe(2200);
  });

  it('per hari dan per bulan melewati pergantian tahun', () => {
    const jan = new Date(2027, 0, 2, 9);
    const list = [sale(10, 2026, 11, 31, 23, 59), sale(20, 2027, 0, 1), sale(40, 2026, 1, 1)];
    expect(buildRevenueSeries(list, '7hari', jan).map((d) => d.value)).toEqual([0, 0, 0, 0, 10, 20, 0]);
    expect(buildRevenueSeries(list, '30hari', jan)).toHaveLength(30);
    expect(buildRevenueSeries(list, 'bulanan', jan).map((d) => d.value)).toEqual([40, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 20]);
  });
});

it('menyentuh batang menampilkan nilainya', () => {
  render(<RevenueChart unit="Hari" data={[{ tick: '1', label: 'Senin', value: 5000, count: 2 }, { tick: '2', label: 'Selasa', value: 9000, count: 3 }]} />);
  fireEvent.click(screen.getByRole('button', { name: /^Senin/ }));
  expect(document.querySelector('.rc-tooltip').textContent).toMatch(/5\.000.*Senin.*2 transaksi/);
});

it('periode tanpa penjualan menampilkan pesan', () => {
  render(<RevenueChart unit="Hari" data={[{ tick: '1', label: 'Senin', value: 0, count: 0 }]} />);
  expect(screen.getByText(/Belum ada penjualan/)).toBeTruthy();
});
