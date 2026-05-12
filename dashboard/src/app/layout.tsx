import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mantle — Employee AI Protection",
  description:
    "Detect and prevent sensitive data leaks in AI tools. Enterprise-grade DLP for ChatGPT, Claude, Gemini, and Copilot.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans antialiased">{children}</body>
    </html>
  );
}
