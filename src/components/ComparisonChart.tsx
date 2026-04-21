'use client';

import { useRef, useEffect } from 'react';
import * as echarts from 'echarts';
import { BacktestResult } from '@/lib/types';

interface Props {
  results: BacktestResult[];
}

const COLORS = ['#3b82f6', '#22c55e', '#eab308', '#ef4444', '#a855f7', '#ec4899'];

export default function ComparisonChart({ results }: Props) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current || results.length === 0) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current, 'dark');
    }
    const chart = chartInstance.current;

    // 找到最长的 snapshots 长度作为 x 轴
    const maxLen = Math.max(...results.map(r => r.snapshots.length));

    // 统一用第一组的日期（所有策略基于同一批 K 线，日期应该一样）
    const dates = results[0].snapshots.map(s => s.date);

    const series = results.map((r, i) => ({
      name: r.strategyName,
      type: 'line' as const,
      data: r.snapshots.map(s => s.totalValue),
      smooth: true,
      lineStyle: { color: COLORS[i % COLORS.length], width: 2 },
      itemStyle: { color: COLORS[i % COLORS.length] },
    }));

    // 初始资金基准线
    const initialCapital = results[0].initialCapital;

    // 按最终收益排序 legend
    const sorted = [...results].sort((a, b) => b.totalReturn - a.totalReturn);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#1e293b',
        borderColor: '#334155',
        textStyle: { color: '#f1f5f9', fontSize: 12 },
        formatter: (params: unknown) => {
          const items = params as Array<{
            axisLabel: string;
            value: number;
            seriesName: string;
            color: string;
          }>;
          if (!items || items.length === 0) return '';
          let html = `<div style="margin-bottom:4px;font-weight:bold">${items[0].axisLabel}</div>`;
          // 按值从大到小排序
          const sorted = [...items].sort((a, b) => b.value - a.value);
          for (const item of sorted) {
            const pctVal = (item.value / initialCapital - 1) * 100;
            const pct = pctVal.toFixed(2);
            html += `<div style="display:flex;justify-content:space-between;gap:16px;margin:2px 0">
              <span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${item.color};margin-right:4px"></span>${item.seriesName}</span>
              <span style="font-weight:bold">${pctVal > 0 ? '+' : ''}${pct}%</span>
            </div>`;
          }
          return html;
        },
      },
      legend: {
        data: sorted.map(r => r.strategyName),
        top: 10,
        textStyle: { color: '#94a3b8', fontSize: 12 },
      },
      grid: { left: 80, right: 30, top: 50, bottom: 40 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { color: '#64748b', fontSize: 11 },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          color: '#64748b',
          fontSize: 11,
          formatter: (v: number) => `¥${(v / 10000).toFixed(1)}万`,
        },
        splitLine: { lineStyle: { color: '#1e293b' } },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      series: [
        ...series,
        {
          name: '初始资金',
          type: 'line',
          data: new Array(maxLen).fill(initialCapital),
          lineStyle: { color: '#475569', type: 'dashed', width: 1 },
          itemStyle: { color: '#475569' },
          symbol: 'none',
        },
      ],
      dataZoom: [
        { type: 'inside', xAxisIndex: 0 },
        {
          type: 'slider',
          xAxisIndex: 0,
          height: 20,
          bottom: 5,
          borderColor: '#334155',
          fillerColor: 'rgba(59,130,246,0.1)',
          handleStyle: { color: '#3b82f6' },
          textStyle: { color: '#64748b' },
        },
      ],
    } as echarts.EChartsOption);

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [results]);

  useEffect(() => {
    return () => {
      chartInstance.current?.dispose();
      chartInstance.current = null;
    };
  }, []);

  return (
    <div className="space-y-4">
      <div
        ref={chartRef}
        className="w-full h-[400px] bg-slate-800 rounded-xl border border-slate-700"
      />
      {/* 排行榜 */}
      <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
        <h4 className="text-xs font-semibold text-slate-400 mb-3">🏆 策略排行</h4>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[...results]
            .sort((a, b) => b.totalReturn - a.totalReturn)
            .map((r, i) => (
              <div
                key={r.strategyName}
                className="flex items-center gap-3 px-3 py-2 bg-slate-900/50 rounded-lg"
              >
                <span className="text-lg">
                  {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-slate-300 truncate">{r.strategyName}</div>
                  <div
                    className={`text-sm font-bold ${
                      r.totalReturn >= 0 ? 'text-green-400' : 'text-red-400'
                    }`}
                  >
                    {r.totalReturn >= 0 ? '+' : ''}
                    {(r.totalReturn * 100).toFixed(2)}%
                  </div>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
