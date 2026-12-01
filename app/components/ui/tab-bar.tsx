import Link from "./link";
import { ActivePill } from "./active-pill";
import { NAV_TABS, type NavCurrent, type NavTab } from "./nav-tabs";

/** The floating phone tab bar: Today, Journeys, Me. */
export function TabBar({ active, current = "page" }: { active: NavTab; current?: NavCurrent }) {
  return (
    <nav className="tabbar" aria-label="Main navigation">
      <ActivePill name="tabbar" />
      {NAV_TABS.map(({ tab, href, label, Icon }) => {
        const isActive = tab === active;
        return (
          <Link
            key={tab}
            className={isActive ? "tab is-active" : "tab"}
            href={href}
            aria-current={isActive ? current : undefined}
          >
            <Icon />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
