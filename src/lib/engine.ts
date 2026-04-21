/**
 * 回测引擎核心
 */
import {
  Bar, Trade, Snapshot, Position, PortfolioState,
  Signal, BacktestConfig, BacktestResult, PairTrade, StrategyDef, DEFAULT_CONFIG,
} from './types';

// ─── Portfolio 操作 ───

function createPortfolio(capital: number): PortfolioState {
  return {
    cash: capital,
    positions: new Map(),
    trades: [],
    snapshots: [],
    prevTotalValue: capital,
    initialCapital: capital,
  };
}

function positionValue(state: PortfolioState, currentPrice: number): number {
  let val = 0;
  state.positions.forEach(pos => { val += pos.shares * currentPrice; });
  return val;
}

function totalValue(state: PortfolioState, currentPrice: number): number {
  return state.cash + positionValue(state, currentPrice);
}

function buy(
  state: PortfolioState, date: string, code: string, price: number,
  config: BacktestConfig
): PortfolioState {
  if (state.positions.has(code)) return state;

  const execPrice = price * (1 + config.slippage);
  let shares = Math.floor(state.cash / execPrice / 100) * 100;
  if (shares <= 0) return state;

  const amount = execPrice * shares;
  const commission = Math.max(amount * config.commissionRate, config.minCommission);
  const tax = 0; // A 股买入无印花税
  const totalCost = amount + commission + tax;

  if (totalCost > state.cash) {
    // 尝试减少股数
    shares = Math.floor((state.cash - config.minCommission) / execPrice / 100) * 100;
    if (shares <= 0) return state;
    const newAmount = execPrice * shares;
    const newCommission = Math.max(newAmount * config.commissionRate, config.minCommission);
    const newTotalCost = newAmount + newCommission;
    if (newTotalCost > state.cash) return state;

    const trade: Trade = {
      date, code, direction: 'BUY', price: execPrice, shares,
      amount: newAmount, commission: newCommission, tax: 0,
      totalCost: newTotalCost, reason: '策略信号',
    };
    const position: Position = { code, shares, avgCost: execPrice, entryDate: date, entryPrice: execPrice };
    const newPositions = new Map(state.positions);
    newPositions.set(code, position);
    return {
      ...state,
      cash: state.cash - newTotalCost,
      positions: newPositions,
      trades: [...state.trades, trade],
    };
  }

  const trade: Trade = {
    date, code, direction: 'BUY', price: execPrice, shares,
    amount, commission, tax, totalCost, reason: '策略信号',
  };
  const position: Position = { code, shares, avgCost: execPrice, entryDate: date, entryPrice: execPrice };
  const newPositions = new Map(state.positions);
  newPositions.set(code, position);
  return {
    ...state,
    cash: state.cash - totalCost,
    positions: newPositions,
    trades: [...state.trades, trade],
  };
}

function sell(
  state: PortfolioState, date: string, code: string, price: number,
  config: BacktestConfig
): PortfolioState {
  const pos = state.positions.get(code);
  if (!pos) return state;

  const execPrice = price * (1 - config.slippage);
  const amount = execPrice * pos.shares;
  const commission = Math.max(amount * config.commissionRate, config.minCommission);
  const tax = amount * config.taxRate;
  const totalReceived = amount - commission - tax;

  const trade: Trade = {
    date, code, direction: 'SELL', price: execPrice, shares: pos.shares,
    amount, commission, tax, totalCost: totalReceived, reason: '策略信号',
  };
  const newPositions = new Map(state.positions);
  newPositions.delete(code);
  return {
    ...state,
    cash: state.cash + totalReceived,
    positions: newPositions,
    trades: [...state.trades, trade],
  };
}

function takeSnapshot(state: PortfolioState, date: string, currentPrice: number): PortfolioState {
  const pv = positionValue(state, currentPrice);
  const tv = state.cash + pv;
  const dailyReturn = state.prevTotalValue > 0 ? tv / state.prevTotalValue - 1 : 0;

  const snapshot: Snapshot = {
    date, cash: state.cash, positionValue: pv,
    totalValue: tv, dailyReturn,
  };
  return {
    ...state,
    snapshots: [...state.snapshots, snapshot],
    prevTotalValue: tv,
  };
}

// ─── 统计计算 ───

function computeStats(
  state: PortfolioState, strategyName: string
): BacktestResult {
  const snapshots = state.snapshots;
  const nDays = snapshots.length;
  const initialCapital = state.initialCapital;
  const finalValue = snapshots.length > 0 ? snapshots[snapshots.length - 1].totalValue : initialCapital;
  const totalReturn = finalValue / initialCapital - 1;
  const years = nDays / 252;
  const annualReturn = years > 0 ? Math.pow(1 + totalReturn, 1 / years) - 1 : 0;

  // 夏普比率
  const dailyReturns = snapshots.map(s => s.dailyReturn);
  const meanReturn = dailyReturns.reduce((a, b) => a + b, 0) / dailyReturns.length;
  const stdReturn = Math.sqrt(
    dailyReturns.reduce((sum, r) => sum + (r - meanReturn) ** 2, 0) / dailyReturns.length
  );
  const sharpe = stdReturn > 0 ? (meanReturn / stdReturn) * Math.sqrt(252) : 0;

  // 最大回撤
  let peak = snapshots[0]?.totalValue ?? initialCapital;
  let maxDD = 0;
  for (const s of snapshots) {
    peak = Math.max(peak, s.totalValue);
    const dd = (s.totalValue - peak) / peak;
    if (dd < maxDD) maxDD = dd;
  }

  // 交易配对
  const buyTrades = state.trades.filter(t => t.direction === 'BUY');
  const sellTrades = state.trades.filter(t => t.direction === 'SELL');
  const pairTrades: PairTrade[] = [];
  const profitTrades: number[] = [];
  const lossTrades: number[] = [];

  for (const sellT of sellTrades) {
    // 找最近的同代码买入
    let matchBuy: Trade | undefined;
    for (let j = buyTrades.length - 1; j >= 0; j--) {
      if (buyTrades[j].code === sellT.code && buyTrades[j].date <= sellT.date) {
        // 检查这个买入是否已被配对
        const alreadyPaired = pairTrades.some(
          p => p.buyDate === buyTrades[j].date && p.code === sellT.code
        );
        if (!alreadyPaired) {
          matchBuy = buyTrades[j];
          break;
        }
      }
    }
    if (matchBuy) {
      const pnlPct = (sellT.price - matchBuy.price) / matchBuy.price;
      pairTrades.push({
        code: sellT.code,
        buyDate: matchBuy.date,
        sellDate: sellT.date,
        buyPrice: matchBuy.price,
        sellPrice: sellT.price,
        pnlPct,
        shares: sellT.shares,
      });
      if (pnlPct > 0) profitTrades.push(pnlPct);
      else lossTrades.push(pnlPct);
    }
  }

  const totalTrades = profitTrades.length + lossTrades.length;
  const winRate = totalTrades > 0 ? profitTrades.length / totalTrades : 0;
  const avgProfit = profitTrades.length > 0 ? profitTrades.reduce((a, b) => a + b) / profitTrades.length : 0;
  const avgLoss = lossTrades.length > 0 ? lossTrades.reduce((a, b) => a + b) / lossTrades.length : 0;
  const profitLossRatio = avgLoss !== 0 ? Math.abs(avgProfit / avgLoss) : Infinity;

  const totalCommission = state.trades.reduce((s, t) => s + t.commission, 0);
  const totalTax = state.trades.reduce((s, t) => s + t.tax, 0);

  return {
    strategyName,
    initialCapital,
    finalValue: Math.round(finalValue * 100) / 100,
    totalReturn,
    totalReturnPct: `${(totalReturn * 100).toFixed(2)}%`,
    annualReturn,
    annualReturnPct: `${(annualReturn * 100).toFixed(2)}%`,
    sharpeRatio: Math.round(sharpe * 1000) / 1000,
    maxDrawdown: maxDD,
    maxDrawdownPct: `${(maxDD * 100).toFixed(2)}%`,
    tradingDays: nDays,
    totalTrades,
    winningTrades: profitTrades.length,
    losingTrades: lossTrades.length,
    winRate,
    winRatePct: `${(winRate * 100).toFixed(1)}%`,
    avgProfit,
    avgLoss,
    profitLossRatio: Math.round(profitLossRatio * 100) / 100,
    totalCommission: Math.round(totalCommission * 100) / 100,
    totalTax: Math.round(totalTax * 100) / 100,
    pairTrades,
    snapshots,
    trades: state.trades,
  };
}

// ─── 主引擎 ───

export function runBacktest(
  bars: Bar[],
  strategy: StrategyDef,
  params: Record<string, number>,
  config: BacktestConfig = DEFAULT_CONFIG
): BacktestResult {
  let state = createPortfolio(config.initialCapital);

  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    const history = bars.slice(0, i + 1);

    // 获取策略信号
    const signals = strategy.onBar(bar, history, state, params);

    for (const sig of signals) {
      if (sig.type === 'BUY') {
        state = buy(state, bar.date, sig.code, bar.close, config);
      } else if (sig.type === 'SELL') {
        state = sell(state, bar.date, sig.code, bar.close, config);
      }
    }

    // 快照
    state = takeSnapshot(state, bar.date, bar.close);
  }

  return computeStats(state, strategy.name);
}
