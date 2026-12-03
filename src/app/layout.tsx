import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { InstallationPWA } from "@/components/marque/InstallationPWA";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Nima Délices · Commandez depuis votre table",
    template: "%s · Nima Délices",
  },
  description:
    "Nima Délices à Djougou : scannez le QR code de votre table, voyez le menu et commandez. La cuisine reçoit votre commande en direct.",
  applicationName: "Nima Délices",
  // Manifeste PWA : installable pour le personnel (patron, cuisine, serveur).
  // Il est retiré dans l'espace client (voir src/app/restaurant/[slug]/layout.tsx).
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Nima Délices",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    other: [{ url: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", rel: "maskable" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2a2521",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-dvh antialiased">
        {children}
        <InstallationPWA />
      </body>
    </html>
  );
}
