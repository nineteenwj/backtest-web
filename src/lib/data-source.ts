/**
 * 数据获取模块
 */
import { Bar } from './types';

export async function fetchKlineData(code: string): Promise<Bar[]> {
  try {
    const res = await fetch(`/api/kline?code=${code}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || !Array.isArray(data)) throw new Error('数据格式错误');

    return data.map((item: Record<string, string>) => ({
      date: item.day || item.date,
      open: parseFloat(item.open),
      high: parseFloat(item.high),
      low: parseFloat(item.low),
      close: parseFloat(item.close),
      volume: parseFloat(item.volume),
    })).filter((b: Bar) =>
      !isNaN(b.open) && !isNaN(b.close) && b.date
    );
  } catch (err) {
    console.error('获取K线数据失败:', err);
    return [];
  }
}

/** 基准收益：买入持有不动 */
export function calcBenchmark(bars: Bar[]): { dates: string[]; values: number[] } {
  if (bars.length === 0) return { dates: [], values: [] };
  const basePrice = bars[0].close;
  return {
    dates: bars.map(b => b.date),
    values: bars.map(b => b.close / basePrice),
  };
}
