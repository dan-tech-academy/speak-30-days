import Link from "./ui/link";
import { Brand } from "./ui/app-bar";
import { Fold } from "./ui/fold";
import { CheckIcon } from "./ui/icons";

/*
 * The parts the Landing and Pricing artboards share: the top navigation, the footer, the plan
 * feature list and the list of questions. Server components; no state.
 */

/**
 * Where "Sign in" and the start actions lead. The artboards draw a visitor who is not signed
 * in, so they go to the sign-in form; a person who is already signed in goes to Today instead,
 * as the start actions of the earlier landing page did.
 */
export function startHref(signedIn: boolean): string {
  return signedIn ? "/today" : "/login";
}

/**
 * The top navigation of the marketing pages. On the landing page "How it works" and "The plan"
 * scroll to their sections; elsewhere they open those sections of the landing page.
 */
export function MarketingNav({ page, signInHref }: { page: "landing" | "pricing"; signInHref: string }) {
  const landing = page === "landing" ? "" : "/";
  return (
    <header className="w-nav">
      <Brand href="/" />
      <nav className="w-nav-links" aria-label="Main navigation">
        <a href={`${landing}#how`}>How it works</a>
        <a href={`${landing}#plan`}>The plan</a>
        <Link href="/pricing" aria-current={page === "pricing" ? "page" : undefined}>Pricing</Link>
      </nav>
      <div className="w-nav-actions">
        <Link className="btn btn-quiet btn-sm is-wide" href={signInHref}>Sign in</Link>
        <Link className="btn btn-air btn-sm" href={signInHref}>Start free</Link>
      </div>
    </header>
  );
}

export type FooterLink = { href: string; label: string };

export function MarketingFooter({ links }: { links: readonly FooterLink[] }) {
  return (
    <div className="w-wrap">
      <footer className="w-footer">
        <Link className="brand" href="/" style={{ fontSize: "15px" }}><span className="tally"></span>30speaks.app</Link>
        <nav aria-label="Footer links">
          {links.map((link) => <Link key={link.label} href={link.href}>{link.label}</Link>)}
        </nav>
        <span>© 2026 30speaks.app</span>
      </footer>
    </div>
  );
}

/** What a plan includes, one checked line each. */
export function PlanList({ items }: { items: readonly string[] }) {
  return (
    <ul className="w-list">
      {/* Each feature comes in with its check drawing itself, one after another (`--k`). */}
      {items.map((item, index) => <li key={item} style={{ "--k": index }}><CheckIcon />{item}</li>)}
    </ul>
  );
}

export type Question = { question: string; answer: string };

/** The questions of a marketing page, each a closed fold. */
export function QuestionList({ questions }: { questions: readonly Question[] }) {
  return (
    <div>
      {questions.map((item) => (
        <Fold key={item.question} summary={item.question}><p className="fold-body">{item.answer}</p></Fold>
      ))}
    </div>
  );
}
