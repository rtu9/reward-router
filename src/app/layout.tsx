import type { Metadata } from "next";
import "./globals.css";
import { Nav } from "@/components/nav";

export const metadata: Metadata = {
  title: "RewardRouter",
  description: "Affiliate rewards based on settled commission",
};

const themeInitScript = `
try {
  var t = localStorage.getItem('reward_router_theme');
  if (t) document.documentElement.setAttribute('data-theme', t);
} catch (e) {}
`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static theme script prevents FOUC */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="bg-base-200 text-base-content">
        <Nav />
        <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl p-4 md:p-8">{children}</main>
      </body>
    </html>
  );
}
