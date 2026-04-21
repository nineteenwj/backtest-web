'use client';

import { useRef, useEffect } from 'react';
import * as echarts from 'echarts';
import { BacktestResult } from '@/lib/types';

interface Props {
  result: BacktestResult;
}

export default function DrawdownChart({ result }: Props) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current, 'dark');
    }
    const chart = chartInstance.current;

    const snapshots = result.snapshots;
    const dates = snapshots.map(s => s.date);

    // 计算回撤序列
    let peak = snapshots[0]?.totalValue ?? result.initialCapital;
    const drawdowns: number[] = [];
    for (const s of snapshots) {
      peak = Math.max(peak, s.totalValue);
      drawdowns.push(((s.totalValue - peak) / peak) * 100);
    }

    const maxDD = Math.min(...drawdowns);
    const maxDDIdx = drawdowns.indexOf(maxDD);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#1e293b',
        borderColor: '#334155',
        textStyle: { color: '#f1f5f9', fontSize: 12 },
        formatter: (params: unknown) => {
          const items = params as Array<{ axisLabel: string; value: number }>;
          if (!items || items.length === 0) return '';
          return `${items[0].axisLabel}<br/>回撤: ${items[0].value.toFixed(2)}%`;
        },
      },
      grid: { left: 80, right: 30, top: 20, bottom: 30 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { color: '#64748b', fontSize: 11 },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      yAxis: {
        type: 'value',
        max: 0,
        axisLabel: {
          color: '#64748b',
          fontSize: 11,
          formatter: '{value}%',
        },
        splitLine: { lineStyle: { color: '#1e293b' } },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      series: [
        {
          type: 'line',
          data: drawdowns,
          smooth: true,
          lineStyle: { color: '#ef4444', width: 1.5 },
          itemStyle: { color: '#ef4444' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(239,68,68,0.4)' },
              { offset: 1, color: 'rgba(239,68,68,0)' },
            ]),
          },
          markPoint: {
            data: [
              {
                coord: [maxDDIdx, maxDD] as [number, number],
                value: `${maxDD.toFixed(2)}%`,
                symbol: 'pin',
                symbolSize: 50,
                itemStyle: { color: '#ef4444' },
                label: { color: '#fff', fontSize: 11 },
              },
            ],
          },
        },
      ],
      dataZoom: [{ type: 'inside', xAxisIndex: 0 }],
    } as echarts.EChartsOption);

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [result]);

  useEffect(() => {
    return () => {
      chartInstance.current?.dispose();
      chartInstance.current = null;
    };
  }, []);

  return (
    <div
      ref={chartRef}
      className="w-full h-[180px] bg-slate-800 rounded-xl border border-slate-700"
    />
  );
}
