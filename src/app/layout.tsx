import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "Booking AI — запись к врачу",
  description:
    "Портфолио: стриминговый AI-интерфейс записи к врачу на Next.js и Vercel AI SDK",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ru"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[radial-gradient(circle_at_top,_#e0f2fe,_transparent_45%),linear-gradient(180deg,#f8fafc,#eef2ff)] text-zinc-900 dark:bg-[radial-gradient(circle_at_top,_#0c4a6e55,_transparent_40%),#09090b] dark:text-zinc-50">
        {children}
      </body>
    </html>
  );
}
