import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Shell } from "@/components/layout/shell";

export const metadata: Metadata = {
  title: { default: "Respi Jidni: laboratorium interaktif kedokteran respirasi", template: "%s · Respi Jidni" },
  description: "Belajar sistem respirasi lewat anatomi 3D, simulator fisiologi dan ventilator, rekaman suara paru, radiologi, histopatologi, dan farmakologi. Berbahasa Indonesia.",
  applicationName: "Respi Jidni",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ color: "#07111f" }] };

// Terapkan tema tersimpan sebelum cat pertama agar tidak berkedip.
const boot = `try{var s=JSON.parse(localStorage.getItem("respira-v1")||"{}").state||{};var d=document.documentElement;d.dataset.theme=s.theme||"dark";d.dataset.motion=s.motion||"full"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: boot }} /></head>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
