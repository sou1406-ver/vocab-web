import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppProvider } from "../state/provider";
import { Shell } from "./Shell";
import { ServiceWorker } from "./ServiceWorker";
import { illustrationPath } from "./illustrations.server";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Vocab Learn — Học một chút, nhớ lâu hơn", template: "%s | Vocab Learn" },
  description: "Đọc để hiểu, tra trong ngữ cảnh và luyện từ vựng theo nhịp của bạn.",
  icons: {
    icon: [
      { url: "/favicon.ico?v=word-card", sizes: "any" },
      { url: "/favicon.svg?v=word-card", type: "image/svg+xml" },
      { url: "/favicon-32.png?v=word-card", sizes: "32x32", type: "image/png" },
    ],
    apple: { url: "/apple-touch-icon.png?v=word-card", sizes: "180x180", type: "image/png" },
  },
  manifest: "/site.webmanifest",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href="/theme-tokens.css" precedence="theme" />
        <meta name="theme-color" content="" />
      </head>
      <body>
        <AppProvider>
          <Shell>{children}</Shell>
        </AppProvider>
        <ServiceWorker hasOfflineArt={Boolean(illustrationPath("states", "offline"))} />
      </body>
    </html>
  );
}
