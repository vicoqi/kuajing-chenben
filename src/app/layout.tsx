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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@600;700&family=Noto+Sans+SC:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-fresh-bg text-fresh-text min-h-screen font-sans">
        {children}
      </body>
    </html>
  );
}
