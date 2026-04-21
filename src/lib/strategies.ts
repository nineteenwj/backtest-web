/**
 * 内置策略集合
 */
import { Bar, PortfolioState, Signal, StrategyDef } from './types';
import { calcSMA, calcRSI, calcMACD, calcBollinger } from './indicators';

// ─── 辅助 ───
function getCloses(history: Bar[]): number[] {
  return history.map(b => b.close);
}
function getVolumes(history: Bar[]): number[] {
  return history.map(b => b.volume);
}

// ─── 1. 均线交叉 ───
const smaCross: StrategyDef = {
  id: 'sma_cross',
  name: '均线交叉',
  params: [
    { key: 'shortWindow', label: '短期均线', min: 2, max: 30, default: 5, step: 1 },
    { key: 'longWindow', label: '长期均线', min: 10, max: 60, default: 20, step: 1 },
  ],
  onBar(bar, history, state, params) {
    const sw = params.shortWindow;
    const lw = params.longWindow;
    if (history.length < lw + 1) return [];

    const closes = getCloses(history);
    const smaS = calcSMA(closes, sw);
    const smaL = calcSMA(closes, lw);
    const i = closes.length - 1;

    const golden = smaS[i] > smaL[i] && smaS[i - 1] <= smaL[i - 1];
    const death = smaS[i] < smaL[i] && smaS[i - 1] >= smaL[i - 1];

    if (golden && !state.positions.has('default')) return [{ type: 'BUY', code: 'default', reason: '金叉' }];
    if (death && state.positions.has('default')) return [{ type: 'SELL', code: 'default', reason: '死叉' }];
    return [];
  },
};

// ─── 2. RSI 超买超卖 ───
const rsi: StrategyDef = {
  id: 'rsi',
  name: 'RSI 超买超卖',
  params: [
    { key: 'period', label: 'RSI 周期', min: 5, max: 30, default: 14, step: 1 },
    { key: 'oversold', label: '超卖线', min: 10, max: 40, default: 30, step: 1 },
    { key: 'overbought', label: '超买线', min: 60, max: 90, default: 70, step: 1 },
  ],
  onBar(bar, history, state, params) {
    const period = params.period;
    if (history.length < period + 1) return [];

    const closes = getCloses(history);
    const rsiValues = calcRSI(closes, period);
    const cur = rsiValues[rsiValues.length - 1];
    if (isNaN(cur)) return [];

    if (cur < params.oversold && !state.positions.has('default'))
      return [{ type: 'BUY', code: 'default', reason: `RSI=${cur.toFixed(1)} 超卖` }];
    if (cur > params.overbought && state.positions.has('default'))
      return [{ type: 'SELL', code: 'default', reason: `RSI=${cur.toFixed(1)} 超买` }];
    return [];
  },
};

// ─── 3. MACD ───
const macd: StrategyDef = {
  id: 'macd',
  name: 'MACD',
  params: [
    { key: 'fast', label: '快线周期', min: 5, max: 20, default: 12, step: 1 },
    { key: 'slow', label: '慢线周期', min: 20, max: 40, default: 26, step: 1 },
    { key: 'signalPeriod', label: '信号线', min: 5, max: 15, default: 9, step: 1 },
  ],
  onBar(bar, history, state, params) {
    const minLen = params.slow + params.signalPeriod;
    if (history.length < minLen + 1) return [];

    const closes = getCloses(history);
    const { dif, dea } = calcMACD(closes, params.fast, params.slow, params.signalPeriod);
    const i = closes.length - 1;

    const crossUp = dif[i] > dea[i] && dif[i - 1] <= dea[i - 1];
    const crossDown = dif[i] < dea[i] && dif[i - 1] >= dea[i - 1];

    if (crossUp && !state.positions.has('default'))
      return [{ type: 'BUY', code: 'default', reason: 'DIF 上穿 DEA' }];
    if (crossDown && state.positions.has('default'))
      return [{ type: 'SELL', code: 'default', reason: 'DIF 下穿 DEA' }];
    return [];
  },
};

// ─── 4. 布林带 ───
const bollinger: StrategyDef = {
  id: 'bollinger',
  name: '布林带',
  params: [
    { key: 'period', label: '周期', min: 10, max: 40, default: 20, step: 1 },
    { key: 'stdDev', label: '标准差倍数', min: 1, max: 3, default: 2, step: 0.5 },
  ],
  onBar(bar, history, state, params) {
    if (history.length < params.period + 1) return [];

    const closes = getCloses(history);
    const { upper, lower } = calcBollinger(closes, params.period, params.stdDev);
    const i = closes.length - 1;
    const close = closes[i];

    if (close <= lower[i] && !state.positions.has('default'))
      return [{ type: 'BUY', code: 'default', reason: '触及下轨' }];
    if (close >= upper[i] && state.positions.has('default'))
      return [{ type: 'SELL', code: 'default', reason: '触及上轨' }];
    return [];
  },
};

// ─── 5. 均线 + RSI 组合 ───
const smaRsi: StrategyDef = {
  id: 'sma_rsi',
  name: '均线 + RSI 组合',
  params: [
    { key: 'shortWindow', label: '短期均线', min: 2, max: 15, default: 5, step: 1 },
    { key: 'longWindow', label: '长期均线', min: 15, max: 40, default: 20, step: 1 },
    { key: 'rsiPeriod', label: 'RSI 周期', min: 7, max: 21, default: 14, step: 1 },
    { key: 'rsiOverbought', label: 'RSI 超买', min: 55, max: 80, default: 65, step: 1 },
  ],
  onBar(bar, history, state, params) {
    const minLen = Math.max(params.longWindow, params.rsiPeriod + 1);
    if (history.length < minLen + 1) return [];

    const closes = getCloses(history);
    const smaS = calcSMA(closes, params.shortWindow);
    const smaL = calcSMA(closes, params.longWindow);
    const rsiValues = calcRSI(closes, params.rsiPeriod);
    const i = closes.length - 1;

    const golden = smaS[i] > smaL[i] && smaS[i - 1] <= smaL[i - 1];
    const death = smaS[i] < smaL[i] && smaS[i - 1] >= smaL[i - 1];
    const rsiVal = rsiValues[i];

    if (golden && rsiVal < params.rsiOverbought && !state.positions.has('default'))
      return [{ type: 'BUY', code: 'default', reason: '金叉 + RSI 未超买' }];
    if ((death || rsiVal > params.rsiOverbought) && state.positions.has('default'))
      return [{ type: 'SELL', code: 'default', reason: death ? '死叉' : 'RSI 超买' }];
    return [];
  },
};

// ─── 6. 动量策略 ───
const momentum: StrategyDef = {
  id: 'momentum',
  name: '动量',
  params: [
    { key: 'lookback', label: '回看天数', min: 3, max: 30, default: 10, step: 1 },
  ],
  onBar(bar, history, state, params) {
    const lb = params.lookback;
    if (history.length < lb + 1) return [];

    const closes = getCloses(history);
    const current = closes[closes.length - 1];
    const past = closes[closes.length - 1 - lb];
    const momentumVal = (current / past - 1) * 100;

    if (momentumVal > 0 && !state.positions.has('default'))
      return [{ type: 'BUY', code: 'default', reason: `${lb}日动量 +${momentumVal.toFixed(1)}%` }];
    if (momentumVal <= 0 && state.positions.has('default'))
      return [{ type: 'SELL', code: 'default', reason: `${lb}日动量 ${momentumVal.toFixed(1)}%` }];
    return [];
  },
};

// ─── 策略注册表 ───
export const strategies: StrategyDef[] = [
  smaCross,
  rsi,
  macd,
  bollinger,
  smaRsi,
  momentum,
];

export function getStrategyById(id: string): StrategyDef | undefined {
  return strategies.find(s => s.id === id);
}
