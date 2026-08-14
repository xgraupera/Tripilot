import "./globals.css";
import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import AnalyticsEngagementTracker from "@/components/AnalyticsEngagementTracker";
import AnalyticsPageView from "@/components/AnalyticsPageView";
import AnalyticsConsentBanner from "@/components/AnalyticsConsentBanner";

export const metadata: Metadata = {
  metadataBase: new URL("https://tripilot.app"),
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon_blue.png", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/icon_blue.png", type: "image/png" }],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html>
      <head />
      <body>
        <Suspense fallback={null}>
          <AnalyticsPageView />
          <AnalyticsEngagementTracker />
        </Suspense>
        {children}
        <AnalyticsConsentBanner />
      </body>
    </html>
  );
}

