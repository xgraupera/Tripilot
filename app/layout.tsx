import "./globals.css";
import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import AnalyticsPageView from "@/components/AnalyticsPageView";
import AnalyticsConsentBanner from "@/components/AnalyticsConsentBanner";

export const metadata: Metadata = {
  metadataBase: new URL("https://tripilot.app"),
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html>
      <head />
      <body>
        <Suspense fallback={null}>
          <AnalyticsPageView />
        </Suspense>
        {children}
        <AnalyticsConsentBanner />
      </body>
    </html>
  );
}

