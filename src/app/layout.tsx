import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'A 股回测系统',
  description: '在线 A 股策略回测工具 — 支持 6 种内置策略、交互式图表、全策略对比',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-[#0f172a] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
