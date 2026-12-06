import type { Metadata } from "next";
import "./globals.css";
import { ViewModeProvider } from "@/context/ViewModeContext";
import { TopNavShell } from "@/components/TopNavShell";

export const metadata: Metadata = {
  title: "Armageddon Crusade — 11th Edition",
  description: "Warhammer 40,000 11th Edition Armageddon Crusade Campaign Tracker",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#0b0d11] text-zinc-100 min-h-screen antialiased">
        <ViewModeProvider>
          <TopNavShell />
          <main className="max-w-7xl mx-auto px-3 sm:px-6 py-5">{children}</main>
        </ViewModeProvider>
      </body>
    </html>
  );
}
