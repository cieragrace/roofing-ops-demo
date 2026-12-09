import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell/Shell";
import { DemoDbProvider } from "@/lib/db/DemoDbProvider";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Roofing Operations Demo | Ciera Grace Consulting",
    template: "%s | Roofing Operations Demo",
  },
  description:
    "A portfolio demo of a roofing operations portal by Ciera Grace Consulting. All data is fictional.",
};

export const viewport: Viewport = { themeColor: "#883c4e" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${cormorant.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {/* Chrome renders at once; page content waits for the in-browser database. */}
        <Shell>
          <DemoDbProvider>{children}</DemoDbProvider>
        </Shell>
      </body>
    </html>
  );
}
