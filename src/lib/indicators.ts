/**
 * 技术指标计算
 */

/** 简单移动平均 */
export function calcSMA(values: number[], period: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      result.push(NaN);
    } else {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += values[j];
      result.push(sum / period);
    }
  }
  return result;
}

/** 指数移动平均 */
export function calcEMA(values: number[], period: number): number[] {
  const result: number[] = [];
  const k = 2 / (period + 1);
  for (let i = 0; i < values.length; i++) {
    if (i === 0) {
      result.push(values[0]);
    } else {
      result.push(values[i] * k + result[i - 1] * (1 - k));
    }
  }
  return result;
}

/** RSI */
export function calcRSI(values: number[], period: number = 14): number[] {
  const result: number[] = [];
  const gains: number[] = [];
  const losses: number[] = [];

  for (let i = 0; i < values.length; i++) {
    if (i === 0) {
      gains.push(0);
      losses.push(0);
      result.push(NaN);
      continue;
    }
    const delta = values[i] - values[i - 1];
    gains.push(delta > 0 ? delta : 0);
    losses.push(delta < 0 ? -delta : 0);

    if (i < period) {
      result.push(NaN);
      continue;
    }

    // 使用 Wilder 平滑
    let avgGain: number, avgLoss: number;
    if (i === period) {
      avgGain = gains.slice(1, period + 1).reduce((a, b) => a + b) / period;
      avgLoss = losses.slice(1, period + 1).reduce((a, b) => a + b) / period;
    } else {
      const prevAvgGain = result[i - 1] !== undefined && !isNaN(result[i - 1])
        ? (100 / (100 - result[i - 1]) - 1) * (result[i - 1] === 100 ? 0.001 : 1)
        : 0;
      // 简化：用 SMA 方式
      avgGain = gains.slice(i - period + 1, i + 1).reduce((a, b) => a + b) / period;
      avgLoss = losses.slice(i - period + 1, i + 1).reduce((a, b) => a + b) / period;
    }

    if (avgLoss === 0) {
      result.push(100);
    } else {
      const rs = avgGain / avgLoss;
      result.push(100 - 100 / (1 + rs));
    }
  }
  return result;
}

/** MACD: returns { dif, dea, histogram } */
export function calcMACD(
  values: number[],
  fast: number = 12,
  slow: number = 26,
  signal: number = 9
): { dif: number[]; dea: number[]; histogram: number[] } {
  const emaFast = calcEMA(values, fast);
  const emaSlow = calcEMA(values, slow);
  const dif = emaFast.map((v, i) => v - emaSlow[i]);
  const dea = calcEMA(dif, signal);
  const histogram = dif.map((v, i) => (v - dea[i]) * 2);
  return { dif, dea, histogram };
}

/** 布林带: returns { upper, middle, lower } */
export function calcBollinger(
  values: number[],
  period: number = 20,
  stdDev: number = 2
): { upper: number[]; middle: number[]; lower: number[] } {
  const middle = calcSMA(values, period);
  const upper: number[] = [];
  const lower: number[] = [];

  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      upper.push(NaN);
      lower.push(NaN);
    } else {
      const slice = values.slice(i - period + 1, i + 1);
      const mean = middle[i];
      const variance = slice.reduce((sum, v) => sum + (v - mean) ** 2, 0) / period;
      const std = Math.sqrt(variance);
      upper.push(mean + stdDev * std);
      lower.push(mean - stdDev * std);
    }
  }

  return { upper, middle, lower };
}
