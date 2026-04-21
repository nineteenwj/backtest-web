'use client';

import { useState, useCallback } from 'react';
import { Bar, BacktestResult, DEFAULT_CONFIG } from '@/lib/types';
import { strategies, getStrategyById } from '@/lib/strategies';
import { runBacktest } from '@/lib/engine';
import { fetchKlineData } from '@/lib/data-source';
import InputPanel from '@/components/InputPanel';
import StatsCards from '@/components/StatsCards';
import ChartPanel from '@/components/ChartPanel';
import DrawdownChart from '@/components/DrawdownChart';
import TradeTable from '@/components/TradeTable';
import ComparisonChart from '@/components/ComparisonChart';

type TabType = 'equity' | 'kline' | 'comparison';

export default function Home() {
  const [code, setCode] = useState('600011');
  const [strategyId, setStrategyId] = useState('sma_cross');
  const [capital, setCapital] = useState(100000);
  const [params, setParams] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [allResults, setAllResults] = useState<BacktestResult[] | null>(null);
  const [bars, setBars] = useState<Bar[]>([]);
  const [activeTab, setActiveTab] = useState<TabType>('equity');

  const strategy = getStrategyById(strategyId);

  const handleRun = useCallback(async () => {
    setError('');
    setLoading(true);
    setResult(null);
    setAllResults(null);

    try {
      const data = await fetchKlineData(code);
      if (data.length < 20) {
        setError(`数据不足：仅获取到 ${data.length} 条K线，至少需要 20 条`);
        setLoading(false);
        return;
      }
      setBars(data);

      const strat = getStrategyById(strategyId);
      if (!strat) { setError('策略不存在'); setLoading(false); return; }

      // 合并默认参数
      const mergedParams: Record<string, number> = {};
      for (const p of strat.params) {
        mergedParams[p.key] = params[p.key] ?? p.default;
      }

      const config = { ...DEFAULT_CONFIG, initialCapital: capital };
      const res = runBacktest(data, strat, mergedParams, config);
      setResult(res);
      setActiveTab('equity');
    } catch (err) {
      setError(err instanceof Error ? err.message : '回测出错');
    } finally {
      setLoading(false);
    }
  }, [code, strategyId, params, capital]);

  const handleCompareAll = useCallback(async () => {
    if (bars.length === 0) return;
    setLoading(true);
    try {
      const config = { ...DEFAULT_CONFIG, initialCapital: capital };
      const results: BacktestResult[] = [];
      for (const strat of strategies) {
        const mergedParams: Record<string, number> = {};
        for (const p of strat.params) {
          mergedParams[p.key] = p.default;
        }
        results.push(runBacktest(bars, strat, mergedParams, config));
      }
      setAllResults(results);
      setActiveTab('comparison');
    } finally {
      setLoading(false);
    }
  }, [bars, capital]);

  return (
    <main className="max-w-7xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <span>📈</span> A 股回测系统
        </h1>
        <a
          href="https://github.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-slate-400 hover:text-slate-200 transition-colors"
        >
          v1.0
        </a>
      </div>

      {/* 输入区 */}
      <InputPanel
        code={code}
        onCodeChange={setCode}
        strategyId={strategyId}
        onStrategyChange={setStrategyId}
        capital={capital}
        onCapitalChange={setCapital}
        params={params}
        onParamsChange={setParams}
        onRun={handleRun}
        loading={loading}
      />

      {/* 错误提示 */}
      {error && (
        <div className="mt-4 px-4 py-3 bg-red-900/30 border border-red-800 rounded-lg text-red-300 text-sm">
          ⚠️ {error}
        </div>
      )}

      {/* 结果区 */}
      {result && (
        <div className="mt-6 space-y-6">
          {/* 指标卡片 */}
          <StatsCards result={result} />

          {/* Tab 切换 */}
          <div className="flex gap-2 border-b border-slate-700 pb-0">
            {[
              { key: 'equity' as TabType, label: '权益曲线' },
              { key: 'kline' as TabType, label: 'K线 + 信号' },
              { key: 'comparison' as TabType, label: '全部策略对比' },
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => {
                  setActiveTab(tab.key);
                  if (tab.key === 'comparison' && !allResults) handleCompareAll();
                }}
                className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
                  activeTab === tab.key
                    ? 'bg-slate-800 text-blue-400 border-b-2 border-blue-400'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 主图表 */}
          {activeTab === 'equity' && (
            <ChartPanel result={result} bars={bars} type="equity" />
          )}
          {activeTab === 'kline' && (
            <ChartPanel result={result} bars={bars} type="kline" />
          )}
          {activeTab === 'comparison' && allResults && (
            <ComparisonChart results={allResults} />
          )}

          {/* 回撤图 */}
          <DrawdownChart result={result} />

          {/* 统计 + 交易明细 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 统计面板 */}
            <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
              <h3 className="text-sm font-semibold text-slate-300 mb-4">📊 交易统计</h3>
              <div className="space-y-3 text-sm">
                {[
                  { label: '总交易次数', value: result.totalTrades },
                  { label: '盈利次数', value: result.winningTrades, color: 'text-green-400' },
                  { label: '亏损次数', value: result.losingTrades, color: 'text-red-400' },
                  { label: '胜率', value: result.winRatePct },
                  { label: '盈亏比', value: result.profitLossRatio === Infinity ? '∞' : result.profitLossRatio },
                  { label: '累计佣金', value: `¥${result.totalCommission.toFixed(2)}` },
                  { label: '累计印花税', value: `¥${result.totalTax.toFixed(2)}` },
                ].map((item, i) => (
                  <div key={i} className="flex justify-between">
                    <span className="text-slate-400">{item.label}</span>
                    <span className={item.color || 'text-slate-100'}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 交易明细 */}
            <div className="lg:col-span-2">
              <TradeTable trades={result.trades} />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
