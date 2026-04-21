'use client';

import { BacktestResult } from '@/lib/types';

interface Props {
  result: BacktestResult;
}

function getColor(value: number, type: 'positive' | 'negative'): string {
  if (type === 'positive') {
    return value > 0 ? 'text-green-400' : value < 0 ? 'text-red-400' : 'text-slate-300';
  }
  return value < -0.05 ? 'text-red-400' : value < -0.02 ? 'text-yellow-400' : 'text-green-400';
}

function getIndicator(value: number, type: 'return' | 'sharpe' | 'drawdown'): string {
  if (type === 'return') return value > 0 ? '🟢' : '🔴';
  if (type === 'sharpe') return value > 1 ? '🟢' : value > 0 ? '🟡' : '🔴';
  return value > -0.1 ? '🟢' : value > -0.2 ? '🟡' : '🔴';
}

export default function StatsCards({ result }: Props) {
  const cards = [
    {
      label: '总收益率',
      value: result.totalReturnPct,
      color: getColor(result.totalReturn, 'positive'),
      indicator: getIndicator(result.totalReturn, 'return'),
    },
    {
      label: '年化收益',
      value: result.annualReturnPct,
      color: getColor(result.annualReturn, 'positive'),
      indicator: getIndicator(result.annualReturn, 'return'),
    },
    {
      label: '夏普比率',
      value: result.sharpeRatio.toFixed(3),
      color: result.sharpeRatio > 0 ? 'text-green-400' : 'text-red-400',
      indicator: getIndicator(result.sharpeRatio, 'sharpe'),
    },
    {
      label: '最大回撤',
      value: result.maxDrawdownPct,
      color: getColor(result.maxDrawdown, 'negative'),
      indicator: getIndicator(result.maxDrawdown, 'drawdown'),
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {cards.map((card, i) => (
        <div
          key={i}
          className="bg-slate-800 rounded-xl p-4 border border-slate-700 text-center"
        >
          <div className="text-xs text-slate-400 mb-2">{card.label}</div>
          <div className={`text-2xl font-bold ${card.color} mb-1`}>
            {card.value}
          </div>
          <div className="text-sm">{card.indicator}</div>
        </div>
      ))}
    </div>
  );
}
