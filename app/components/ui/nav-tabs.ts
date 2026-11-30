import type { ComponentType } from "react";
import { JourneysIcon, MeIcon, TodayIcon, type IconProps } from "./icons";

export type NavTab = "today" | "journeys" | "me";

/**
 * How the active tab marks itself: "page" on the tab's own screen, "true" on a screen inside
 * that section (a journey's Plan, Progress and Takes keep Journeys active).
 */
export type NavCurrent = "page" | "true";

/** The three sections of the app, shared by the phone tab bar and the large-screen top bar. */
export const NAV_TABS: ReadonlyArray<{ tab: NavTab; href: string; label: string; Icon: ComponentType<IconProps> }> = [
  { tab: "today", href: "/today", label: "Today", Icon: TodayIcon },
  { tab: "journeys", href: "/journeys", label: "Journeys", Icon: JourneysIcon },
  { tab: "me", href: "/me", label: "Me", Icon: MeIcon },
];
