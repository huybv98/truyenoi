import type { Metadata } from "next";
import { Be_Vietnam_Pro, Lora } from "next/font/google";
import { ToastProvider } from "@/components/common/Toast";
import { GlobalListen } from "@/components/listen/GlobalListen";
import { CloudflareBeacon } from "@/components/shell/CloudflareBeacon";
import { ServiceWorker } from "@/components/shell/ServiceWorker";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ThemeScript } from "@/components/theme/ThemeScript";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-ui",
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const lora = Lora({
  variable: "--font-read",
  subsets: ["vietnamese", "latin"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Truyện Ơi",
  description: "Đọc truyện chữ và truyện tranh trực tuyến",
  // Home screen on iOS (spec 2026-12-13-pwa-18), with app/apple-icon.png; other browsers read app/manifest.ts.
  appleWebApp: { title: "Truyện Ơi", statusBarStyle: "default" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${beVietnamPro.variable} ${lora.variable} h-full antialiased`}
    >
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <ToastProvider><GlobalListen>{children}</GlobalListen></ToastProvider>
          <ServiceWorker />
          <CloudflareBeacon />
        </ThemeProvider>
      </body>
    </html>
  );
}
