import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { Toaster } from "sonner";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { VisitorTracker } from "@/components/analytics/VisitorTracker";
import { BackendStatusOverlay } from "@/components/system/BackendStatusOverlay";

export const metadata: Metadata = {
  title: "Bashiri Elite",
  description: "Football predictions and sports insights.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black",
    title: "Bashiri",
  },
  icons: {
    apple: "/apple-touch-icon.png",
    icon: "/favicon.ico",
  },
  other: {
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "black",
    "google": "notranslate",
  },
};

export const viewport: Viewport = {
  themeColor: "#F0F2EE",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  console.log('[TRACE] RootLayout called');
  return (
    <html lang="sw">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body className="safe-area-shell min-h-screen bg-[var(--background)] text-[var(--text-primary)] antialiased">
        <QueryProvider>
          {children}
          <VisitorTracker />
          <BackendStatusOverlay />
          <ServiceWorkerRegister />
          <Toaster
            theme="light"
            position="top-center"
            richColors
            toastOptions={{
              style: {
                background: "#FBF7EB",
                border: "1px solid #DFE2DA",
                color: "#151713",
                fontSize: "13px",
              },
            }}
          />
        </QueryProvider>
      </body>
    </html>
  );
}
