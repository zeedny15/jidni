import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { LANG_COOKIE, parseLang } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "JARVIS", template: "%s · JARVIS" },
  description: "Sistem operasi kecerdasan pribadi Anda.",
  applicationName: "JARVIS",
  appleWebApp: { capable: true, title: "JARVIS", statusBarStyle: "black-translucent" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1eee8" },
    { media: "(prefers-color-scheme: dark)", color: "#131518" },
  ],
};

/** Sets the theme before the first paint: the saved choice, otherwise the device setting. */
const THEME = `(()=>{const m=document.cookie.match(/jarvis_theme=(light|dark)/);const d=document.documentElement;d.dataset.theme=m?m[1]:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";if(navigator.userAgentData&&navigator.userAgentData.brands.some(b=>b.brand==="Chromium"))d.classList.add("refract")})()`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = parseLang((await cookies()).get(LANG_COOKIE)?.value);
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
