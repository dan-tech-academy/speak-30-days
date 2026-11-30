"use client";

import Link from "next/link";
import { useSession } from "./components/app-providers";

/** A minimal page in the kit, with the existing copy, until a design for it is approved. */
export default function NotFound() {
  const { signedIn } = useSession();
  return (
    <div className="s30 phone phone-column">
      <main className="screen">
        <h1 className="display d-l">This page doesn&apos;t exist</h1>
        <Link className="btn btn-air btn-lg btn-block" href={signedIn ? "/dashboard" : "/"}>
          {signedIn ? "Back to my plan" : "Back to home"}
        </Link>
      </main>
    </div>
  );
}
