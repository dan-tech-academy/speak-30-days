"use client";

import Link from "next/link";
import { useSession, useT } from "./app-providers";

export function NotFoundView() {
  const t = useT();
  const { signedIn } = useSession();
  return (
    <main className="content content-narrow state-page">
      <span className="state-code" aria-hidden="true">404</span>
      <h1 className="section-title">{t("Không tìm thấy trang này", "This page doesn't exist")}</h1>
      <p className="muted">{t("Đường dẫn có thể đã thay đổi. Quay lại lộ trình để tiếp tục luyện tập.", "The link may have changed. Head back to your plan to keep practising.")}</p>
      <Link className="button button-primary" href={signedIn ? "/dashboard" : "/"}>
        {signedIn ? t("Về lộ trình", "Back to my plan") : t("Về trang chủ", "Back to home")}
      </Link>
    </main>
  );
}
