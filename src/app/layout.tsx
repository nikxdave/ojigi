import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { AuthGate } from "@/components/Auth";
import { Header, BottomNav } from "@/components/Shell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Ojigi",
  description: "Scan, tag and find business cards from your phone or computer.",
  appleWebApp: { capable: true, title: "Ojigi", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f4f5" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Header />
        <main className="mx-auto w-full max-w-3xl px-4 pb-28 pt-4">
          <Suspense fallback={<p className="py-10 text-center text-sm text-zinc-500">Loading…</p>}>
            <AuthGate>{children}</AuthGate>
          </Suspense>
        </main>
        <Suspense>
          <BottomNav />
        </Suspense>
      </body>
    </html>
  );
}
