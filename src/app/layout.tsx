import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "跨境卖家价格核算器",
  description: "全链路成本估算与售价推算",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="bg-apple-bg text-apple-text min-h-screen">
        {children}
      </body>
    </html>
  );
}
