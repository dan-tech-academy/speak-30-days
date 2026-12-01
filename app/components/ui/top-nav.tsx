import Link from "./link";
import type { ReactNode } from "react";
import { ActivePill } from "./active-pill";
import { Brand } from "./app-bar";
import { NAV_TABS, type NavCurrent, type NavTab } from "./nav-tabs";

/**
 * The top bar of the large-screen app pages: the brand, Today, Journeys and Me, and a right
 * side, which the artboards fill with the Pro chip (`<ProChip />`).
 */
export function TopNav({ active, current = "page", children }: { active: NavTab; current?: NavCurrent; children?: ReactNode }) {
  return (
    <header className="a-top">
      <Brand href="/today" />
      <nav className="a-tabs" aria-label="Main navigation">
        <ActivePill name="topnav" />
        {NAV_TABS.map(({ tab, href, label, Icon }) => {
          const isActive = tab === active;
          return (
            <Link
              key={tab}
              className={isActive ? "is-active" : undefined}
              href={href}
              aria-current={isActive ? current : undefined}
            >
              <Icon />
              {label}
            </Link>
          );
        })}
      </nav>
      {children}
    </header>
  );
}
