'use client';

import { useState, useEffect } from 'react';
import { strategies } from '@/lib/strategies';

interface InputPanelProps {
  code: string;
  onCodeChange: (code: string) => void;
  strategyId: string;
  onStrategyChange: (id: string) => void;
  capital: number;
  onCapitalChange: (c: number) => void;
  params: Record<string, number>;
  onParamsChange: (p: Record<string, number>) => void;
  onRun: () => void;
  loading: boolean;
}

export default function InputPanel({
  code, onCodeChange,
  strategyId, onStrategyChange,
  capital, onCapitalChange,
  params, onParamsChange,
  onRun, loading,
}: InputPanelProps) {
  const strategy = strategies.find(s => s.id === strategyId);

  // 策略切换时重置参数为默认值
  useEffect(() => {
    if (strategy) {
      const defaults: Record<string, number> = {};
      for (const p of strategy.params) {
        defaults[p.key] = p.default;
      }
      onParamsChange(defaults);
    }
  }, [strategyId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') onRun();
  };

  return (
    <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
      {/* 第一行：核心输入 */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 items-end">
        {/* 股票代码 */}
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">股票代码</label>
          <input
            type="text"
            value={code}
            onChange={e => onCodeChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
            onKeyDown={handleKeyDown}
            placeholder="600011"
            className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm
                       focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500
                       placeholder:text-slate-600"
          />
        </div>

        {/* 策略选择 */}
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">策略</label>
          <select
            value={strategyId}
            onChange={e => onStrategyChange(e.target.value)}
            className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm
                       focus:outline-none focus:border-blue-500 appearance-none cursor-pointer"
          >
            {strategies.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        {/* 初始资金 */}
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">初始资金</label>
          <input
            type="number"
            value={capital}
            onChange={e => onCapitalChange(Number(e.target.value) || 100000)}
            onKeyDown={handleKeyDown}
            className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm
                       focus:outline-none focus:border-blue-500"
          />
        </div>

        {/* 策略参数（占位） */}
        <div className="hidden md:block" />

        {/* 运行按钮 */}
        <div>
          <button
            onClick={onRun}
            disabled={loading || code.length !== 6}
            className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-600
                       disabled:cursor-not-allowed rounded-lg text-sm font-medium transition-colors
                       flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                运行中...
              </>
            ) : (
              <>▶ 运行回测</>
            )}
          </button>
        </div>
      </div>

      {/* 第二行：策略参数滑块 */}
      {strategy && strategy.params.length > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-700">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {strategy.params.map(p => (
              <div key={p.key}>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs text-slate-400">{p.label}</label>
                  <span className="text-xs text-blue-400 font-mono">
                    {params[p.key] ?? p.default}
                  </span>
                </div>
                <input
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={params[p.key] ?? p.default}
                  onChange={e => onParamsChange({
                    ...params,
                    [p.key]: p.step === 1 ? parseInt(e.target.value) : parseFloat(e.target.value),
                  })}
                  className="w-full"
                />
                <div className="flex justify-between text-[10px] text-slate-600 mt-0.5">
                  <span>{p.min}</span>
                  <span>{p.max}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
