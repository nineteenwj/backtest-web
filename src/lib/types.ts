// ─── K 线数据 ───
export interface Bar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

// ─── 持仓 ───
export interface Position {
  code: string;
  shares: number;
  avgCost: number;
  entryDate: string;
  entryPrice: number;
}

// ─── 交易记录 ───
export interface Trade {
  date: string;
  code: string;
  direction: 'BUY' | 'SELL';
  price: number;
  shares: number;
  amount: number;
  commission: number;
  tax: number;
  totalCost: number;
  reason: string;
}

// ─── 每日快照 ───
export interface Snapshot {
  date: string;
  cash: number;
  positionValue: number;
  totalValue: number;
  dailyReturn: number;
}

// ─── 持仓状态 ───
export interface PortfolioState {
  cash: number;
  positions: Map<string, Position>;
  trades: Trade[];
  snapshots: Snapshot[];
  prevTotalValue: number;
  initialCapital: number;
}

// ─── 买卖信号 ───
export type Signal = { type: 'BUY' | 'SELL'; code: string; reason?: string };

// ─── 策略参数定义 ───
export interface StrategyParam {
  key: string;
  label: string;
  min: number;
  max: number;
  default: number;
  step: number;
}

// ─── 策略定义 ───
export interface StrategyDef {
  id: string;
  name: string;
  params: StrategyParam[];
  onBar: (bar: Bar, history: Bar[], state: PortfolioState, params: Record<string, number>) => Signal[];
}

// ─── 回测配置 ───
export interface BacktestConfig {
  initialCapital: number;
  commissionRate: number;   // 佣金率 万三
  taxRate: number;          // 印花税 千一 (卖出)
  minCommission: number;    // 最低佣金 5 元
  slippage: number;         // 滑点 千一
}

// ─── 回测结果 ───
export interface BacktestResult {
  strategyName: string;
  initialCapital: number;
  finalValue: number;
  totalReturn: number;
  totalReturnPct: string;
  annualReturn: number;
  annualReturnPct: string;
  sharpeRatio: number;
  maxDrawdown: number;
  maxDrawdownPct: string;
  tradingDays: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  winRatePct: string;
  avgProfit: number;
  avgLoss: number;
  profitLossRatio: number;
  totalCommission: number;
  totalTax: number;
  pairTrades: PairTrade[];
  snapshots: Snapshot[];
  trades: Trade[];
}

export interface PairTrade {
  code: string;
  buyDate: string;
  sellDate: string;
  buyPrice: number;
  sellPrice: number;
  pnlPct: number;
  shares: number;
}

export const DEFAULT_CONFIG: BacktestConfig = {
  initialCapital: 100000,
  commissionRate: 0.0003,
  taxRate: 0.001,
  minCommission: 5,
  slippage: 0.001,
};
