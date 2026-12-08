import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jackie — My Forever",
  description: "A cinematic love story experience built for Jackie.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full scroll-smooth antialiased">
      <body className="min-h-full bg-[#10070b] text-white">{children}</body>
    </html>
  );
}
