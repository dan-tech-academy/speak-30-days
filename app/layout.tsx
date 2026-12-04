import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { AppProviders } from "./components/app-providers";
import { ConfirmProvider } from "./components/confirm-dialog";
import { MotionRuntime } from "./components/motion-runtime";
import { PageTransition } from "./components/page-transition";
import { isPro } from "@/lib/entitlements";
import { getCurrentUser } from "@/lib/server";

const title = "30speaks.app";
const description = "Get confident on camera. A script a day, a voice-following teleprompter and AI feedback.";

/* The icons and the link preview image are files beside this layout: favicon.ico, icon.svg, apple-icon.png and
   opengraph-image.png with its alt text. Link previews need the image's full address, hence metadataBase. */
export const metadata: Metadata = {
  metadataBase: new URL("https://30speaks.app"),
  title,
  description,
  applicationName: title,
  openGraph: { title, description, type: "website", siteName: title, locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F5F5F7",
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const user = await getCurrentUser();
  const session = user
    ? { signedIn: true, email: user.email, isPro: isPro(user) }
    : { signedIn: false, email: null, isPro: false };
  return (
    <html lang="en">
      <head>
        {/* The one typeface of the design, loaded as the canvas artboards load it. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AppProviders session={session}>
          {/* Each screen renders its own app bar, tab bar or top navigation, as its artboard shows. */}
          <ConfirmProvider>
            <PageTransition>{children}</PageTransition>
          </ConfirmProvider>
          <MotionRuntime />
        </AppProviders>
      </body>
    </html>
  );
}
