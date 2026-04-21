import { NextRequest, NextResponse } from 'next/server';

// 简单的内存缓存
const cache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL = 60 * 1000; // 1 分钟

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');

  if (!code || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: '请提供6位股票代码' }, { status: 400 });
  }

  // 判断沪/深
  const prefix = code.startsWith('6') ? 'sh' : 'sz';
  const symbol = `${prefix}${code}`;

  // 检查缓存
  const cacheKey = symbol;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return NextResponse.json(cached.data);
  }

  try {
    const url = `https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol=${symbol}&scale=240&ma=no&datalen=250`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://finance.sina.com.cn',
      },
      next: { revalidate: 60 },
    });

    if (!res.ok) {
      return NextResponse.json({ error: `数据源返回 ${res.status}` }, { status: 502 });
    }

    const text = await res.text();
    // 新浪返回的是 JSON，但 Content-Type 可能不对
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      // 尝试修复 JSON 格式（新浪有时返回非标准 JSON）
      const fixed = text.replace(/'/g, '"').replace(/\bNone\b/g, 'null');
      data = JSON.parse(fixed);
    }

    if (!Array.isArray(data)) {
      return NextResponse.json({ error: '数据格式异常' }, { status: 502 });
    }

    // 缓存
    cache.set(cacheKey, { data, timestamp: Date.now() });

    return NextResponse.json(data);
  } catch (err) {
    console.error('获取新浪数据失败:', err);
    return NextResponse.json({ error: '数据获取失败，请检查股票代码' }, { status: 502 });
  }
}
