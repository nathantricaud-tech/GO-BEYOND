import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./arcade.css";
import "./connected.css";
import { LangProvider } from "@/lib/i18n";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  title: "GO BEYOND · The Connected Update",
  description:
    "Programmes de sport (salle & maison), recettes, plans de repas et suivi de progression personnalisés.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "GO BEYOND",
  },
  icons: {
    icon: "/icons/arcade-192.png",
    apple: "/icons/arcade-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // handles iPhone notch / home-indicator safe areas
  themeColor: "#21153b",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="bg-[#0d1210] text-white antialiased min-h-screen">
        <LangProvider>{children}</LangProvider>
        {process.env.VERCEL&&<Analytics />}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('/sw.js').then((reg) => {
                    reg.update();
                  }).catch(() => {});
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
