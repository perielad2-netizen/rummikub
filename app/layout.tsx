import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tile Club",
  description: "משחק אריחים חברתי עם חדרים, חברים ומטבעות.",
  manifest: "/manifest.webmanifest",
  applicationName: "Tile Club",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Tile Club",
  },
  icons: { icon: "/art/icon.jpg", apple: "/art/icon.jpg" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#0d3b32",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
