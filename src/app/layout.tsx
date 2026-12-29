import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Poppins } from "next/font/google";

import { AppProviders } from "@/providers/app-providers";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const poppins = Poppins({ subsets: ["latin"], weight: ["600"], variable: "--font-poppins", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-stack", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Tillfree", template: "%s · Tillfree" },
  description: "One platform. Every operation. Room to grow.",
  // Workspace pages contain tenant data; nothing here should be indexed.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#f1f5fb",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Browser extensions add attributes to <html> before React loads. This ignores
    // attribute differences on this element only, not on anything inside it.
    <html lang="en" className={`${jakarta.variable} ${poppins.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="min-h-svh">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
