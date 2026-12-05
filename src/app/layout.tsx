import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Armageddon Crusade — Warhammer 40,000 11th Edition",
  description:
    "Public Crusade campaign tracker, 11e New Recruit .json parser, pre-game mission roller, realtime table companion, and post-battle wizard for Armageddon.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-ash-950 text-gray-100 antialiased selection:bg-amber-500/30 selection:text-amber-200">
        {children}
      </body>
    </html>
  );
}
