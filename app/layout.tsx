import type { Metadata } from "next";
import "./globals.css";
import { ConfirmProvider } from "./components/confirm-dialog";
import { SiteNav } from "./components/site-nav";

export const metadata: Metadata = {
  title: "Speak 30 Days — Luyện nói mỗi ngày",
  description: "Luyện nói trước camera 90 giây mỗi ngày trong 30 ngày.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body className="page-shell">
        <ConfirmProvider><SiteNav />{children}</ConfirmProvider>
      </body>
    </html>
  );
}
