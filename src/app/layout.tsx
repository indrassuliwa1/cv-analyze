import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "CV Analyze",
  description: "Platform cerdas bertenaga AI untuk analisis CV presisi, optimasi skor ATS, serta rekomendasi pekerjaan impian dengan teknologi mutakhir. Dibuat oleh Indra Suliwa.",
  authors: [{ name: "Indra Suliwa" }],
  creator: "Indra Suliwa",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans bg-[#f7f9fc] text-slate-900 selection:bg-blue-100 selection:text-blue-800">
        {children}
      </body>
    </html>
  );
}
