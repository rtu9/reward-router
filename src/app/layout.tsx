import type { Metadata } from "next";
import "./globals.css";
import { Nav } from "@/components/nav";

export const metadata: Metadata = { title: "RewardRouter", description: "Transparent affiliate rewards" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="bg-base-200 text-base-content">
        <Nav />
        <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl p-4 md:p-8">{children}</main>
      </body>
    </html>
  );
}
