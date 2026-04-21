'use client';

import { Trade } from '@/lib/types';

interface Props {
  trades: Trade[];
}

export default function TradeTable({ trades }: Props) {
  if (trades.length === 0) {
    return (
      <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
        <h3 className="text-sm font-semibold text-slate-300 mb-4">📋 交易明细</h3>
        <p className="text-slate-500 text-sm text-center py-8">暂无交易记录</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
      <h3 className="text-sm font-semibold text-slate-300 mb-4">📋 交易明细</h3>
      <div className="overflow-auto max-h-[320px]">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-800">
            <tr className="text-slate-400 text-xs border-b border-slate-700">
              <th className="text-left py-2 px-2">日期</th>
              <th className="text-center py-2 px-2">方向</th>
              <th className="text-right py-2 px-2">价格</th>
              <th className="text-right py-2 px-2">股数</th>
              <th className="text-right py-2 px-2">金额</th>
              <th className="text-right py-2 px-2">成本</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t, i) => (
              <tr
                key={i}
                className="border-b border-slate-700/50 hover:bg-slate-700/30 transition-colors"
              >
                <td className="py-2 px-2 text-slate-300 font-mono text-xs">{t.date}</td>
                <td className="py-2 px-2 text-center">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                      t.direction === 'BUY'
                        ? 'bg-green-900/40 text-green-400'
                        : 'bg-red-900/40 text-red-400'
                    }`}
                  >
                    {t.direction === 'BUY' ? '买入' : '卖出'}
                  </span>
                </td>
                <td className="py-2 px-2 text-right font-mono text-slate-200">
                  {t.price.toFixed(2)}
                </td>
                <td className="py-2 px-2 text-right font-mono text-slate-300">
                  {t.shares.toLocaleString()}
                </td>
                <td className="py-2 px-2 text-right font-mono text-slate-300">
                  ¥{t.amount.toLocaleString('zh-CN', { maximumFractionDigits: 0 })}
                </td>
                <td className="py-2 px-2 text-right font-mono text-slate-500 text-xs">
                  ¥{(t.commission + t.tax).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
