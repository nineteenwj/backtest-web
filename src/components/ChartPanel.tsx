'use client';

import { useRef, useEffect } from 'react';
import * as echarts from 'echarts';
import { Bar, BacktestResult } from '@/lib/types';

interface Props {
  result: BacktestResult;
  bars: Bar[];
  type: 'equity' | 'kline';
}

export default function ChartPanel({ result, bars, type }: Props) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current, 'dark');
    }
    const chart = chartInstance.current;

    if (type === 'equity') {
      renderEquityChart(chart, result, bars);
    } else {
      renderKlineChart(chart, result, bars);
    }

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [result, bars, type]);

  // 组件卸载时销毁图表
  useEffect(() => {
    return () => {
      chartInstance.current?.dispose();
      chartInstance.current = null;
    };
  }, []);

  return <div ref={chartRef} className="w-full h-[400px] bg-slate-800 rounded-xl border border-slate-700" />;
}

function renderEquityChart(chart: echarts.ECharts, result: BacktestResult, bars: Bar[]) {
  const dates = result.snapshots.map(s => s.date);
  const values = result.snapshots.map(s => s.totalValue);
  const initialCapital = result.initialCapital;

  // 基准：买入持有
  const basePrice = bars[0]?.close || 1;
  const benchmark = bars.map(b => (b.close / basePrice) * initialCapital);
  const benchDates = bars.map(b => b.date);

  // 买卖点
  const buyPoints: [string, number][] = [];
  const sellPoints: [string, number][] = [];
  for (const t of result.trades) {
    const snap = result.snapshots.find(s => s.date === t.date);
    if (snap) {
      if (t.direction === 'BUY') buyPoints.push([t.date, snap.totalValue]);
      else sellPoints.push([t.date, snap.totalValue]);
    }
  }

  chart.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#1e293b',
      borderColor: '#334155',
      textStyle: { color: '#f1f5f9', fontSize: 12 },
      formatter: (params: unknown) => {
        const items = params as Array<{ axisLabel: string; value: number; seriesName: string; color: string }>;
        if (!items || items.length === 0) return '';
        let html = `<div style="margin-bottom:4px;font-weight:bold">${items[0].axisLabel}</div>`;
        for (const item of items) {
          html += `<div style="display:flex;justify-content:space-between;gap:20px">
            <span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${item.color};margin-right:4px"></span>${item.seriesName}</span>
            <span style="font-weight:bold">¥${item.value.toLocaleString('zh-CN', { maximumFractionDigits: 0 })}</span>
          </div>`;
        }
        return html;
      },
    },
    legend: {
      data: ['账户净值', '买入持有'],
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
      {
        name: '账户净值',
        type: 'line',
        data: values,
        smooth: true,
        lineStyle: { color: '#3b82f6', width: 2 },
        itemStyle: { color: '#3b82f6' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(59,130,246,0.3)' },
            { offset: 1, color: 'rgba(59,130,246,0)' },
          ]),
        },
        markLine: {
          silent: true,
          lineStyle: { color: '#64748b', type: 'dashed' },
          data: [{ yAxis: initialCapital, label: { formatter: '初始资金', color: '#64748b' } }],
        },
        markPoint: {
          data: [
            ...buyPoints.map(([date, val]) => ({
              coord: [date, val] as [string, number],
              symbol: 'triangle',
              symbolSize: 14,
              itemStyle: { color: '#22c55e' },
              label: { show: false },
            })),
            ...sellPoints.map(([date, val]) => ({
              coord: [date, val] as [string, number],
              symbol: 'triangle',
              symbolRotate: 180,
              symbolSize: 14,
              itemStyle: { color: '#ef4444' },
              label: { show: false },
            })),
          ],
        },
      },
      {
        name: '买入持有',
        type: 'line',
        data: bars.map((b, i) => [i, benchmark[i]]),
        smooth: true,
        lineStyle: { color: '#64748b', width: 1, type: 'dashed' },
        itemStyle: { color: '#64748b' },
      },
    ],
    dataZoom: [
      {
        type: 'inside',
        xAxisIndex: 0,
      },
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
}

function renderKlineChart(chart: echarts.ECharts, result: BacktestResult, bars: Bar[]) {
  const dates = bars.map(b => b.date);
  const ohlc = bars.map(b => [b.open, b.close, b.low, b.high]);
  const volumes = bars.map(b => b.volume);

  // 买卖信号标注
  const buySignals: { coord: [number, number]; value: number }[] = [];
  const sellSignals: { coord: [number, number]; value: number }[] = [];

  for (const t of result.trades) {
    const idx = bars.findIndex(b => b.date === t.date);
    if (idx >= 0) {
      if (t.direction === 'BUY') {
        buySignals.push({ coord: [idx, bars[idx].low * 0.98], value: t.price });
      } else {
        sellSignals.push({ coord: [idx, bars[idx].high * 1.02], value: t.price });
      }
    }
  }

  chart.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      backgroundColor: '#1e293b',
      borderColor: '#334155',
      textStyle: { color: '#f1f5f9', fontSize: 12 },
    },
    grid: [
      { left: 80, right: 80, top: 30, height: '60%' },
      { left: 80, right: 80, top: '75%', height: '18%' },
    ],
    xAxis: [
      {
        type: 'category',
        data: dates,
        gridIndex: 0,
        axisLabel: { color: '#64748b', fontSize: 11 },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      {
        type: 'category',
        data: dates,
        gridIndex: 1,
        axisLabel: { show: false },
        axisLine: { lineStyle: { color: '#334155' } },
      },
    ],
    yAxis: [
      {
        type: 'value',
        gridIndex: 0,
        axisLabel: { color: '#64748b', fontSize: 11 },
        splitLine: { lineStyle: { color: '#1e293b' } },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      {
        type: 'value',
        gridIndex: 1,
        axisLabel: { show: false },
        splitLine: { show: false },
        axisLine: { show: false },
      },
    ],
    series: [
      {
        name: 'K线',
        type: 'candlestick',
        data: ohlc,
        xAxisIndex: 0,
        yAxisIndex: 0,
        itemStyle: {
          color: '#ef4444',       // 阳线填充
          color0: '#22c55e',      // 阴线填充
          borderColor: '#ef4444',
          borderColor0: '#22c55e',
        },
        markPoint: {
          data: [
            ...buySignals.map(b => ({
              coord: b.coord as [number, number],
              symbol: 'triangle',
              symbolSize: 16,
              itemStyle: { color: '#22c55e' },
              label: { formatter: '买', color: '#fff', fontSize: 10 },
            })),
            ...sellSignals.map(s => ({
              coord: s.coord as [number, number],
              symbol: 'triangle',
              symbolRotate: 180,
              symbolSize: 16,
              itemStyle: { color: '#ef4444' },
              label: { formatter: '卖', color: '#fff', fontSize: 10 },
            })),
          ],
        },
      },
      {
        name: '成交量',
        type: 'bar',
        data: volumes,
        xAxisIndex: 1,
        yAxisIndex: 1,
        itemStyle: {
          color: (params: { dataIndex: number }) => {
            const bar = bars[params.dataIndex];
            return bar.close >= bar.open ? 'rgba(239,68,68,0.5)' : 'rgba(34,197,94,0.5)';
          },
        },
      },
    ],
    dataZoom: [
      { type: 'inside', xAxisIndex: [0, 1] },
      {
        type: 'slider',
        xAxisIndex: [0, 1],
        height: 20,
        bottom: 5,
        borderColor: '#334155',
        fillerColor: 'rgba(59,130,246,0.1)',
        handleStyle: { color: '#3b82f6' },
        textStyle: { color: '#64748b' },
      },
    ],
  } as echarts.EChartsOption);
}
