import type { Metadata } from "next";
import Link from "./components/ui/link";
import { getCurrentUser } from "@/lib/server";
import { AppBar, Brand } from "./components/ui/app-bar";
import { RevealText } from "./components/reveal-text";

const TITLE = "This page doesn’t exist.";

export const metadata: Metadata = { title: "Page not found" };

/**
 * NotFound below 900px and DeskNotFound from 900px: the black tile under a bar with only the brand, and
 * one way home, to Today when signed in and to the landing page otherwise. The large screen's title has
 * its own id, as both markups are on the page.
 */
export default async function NotFound() {
  const signedIn = (await getCurrentUser()) !== null;
  const home = signedIn ? "/today" : "/";
  const action = signedIn ? "Go to Today" : "Go to 30speaks.app";
  return (
    <>
      <div className="s30 phone only-phone">
        <AppBar brandHref={home} />

        <main className="screen" style={{ "--gap": "14px", paddingTop: "6px", paddingBottom: "16px" }}>
          <section className="slate is-studio stack m-lit" style={{ "--gap": "18px" }} aria-labelledby="nf-title">
            <h1 id="nf-title" className="display d-m"><RevealText text={TITLE} /></h1>
            <Link className="btn btn-air btn-lg btn-block m-sheen" href={home}>{action}</Link>
          </section>
        </main>
      </div>

      <div className="s30 only-desk">
        <div className="sys-page">
          <header className="a-top">
            <Brand href={home} />
          </header>

          <main className="a-main">
            <div className="sys-tiles">
              <section className="slate is-studio a-tile m-lit" aria-labelledby="dnf-title">
                <h1 id="dnf-title" className="display a-tile-title"><RevealText text={TITLE} /></h1>
                <Link className="btn btn-air btn-lg a-tile-go m-sheen" href={home}>{action}</Link>
              </section>
            </div>
          </main>
        </div>
      </div>
    </>
  );
}
