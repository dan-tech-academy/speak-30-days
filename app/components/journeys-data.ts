/* Server only: the data of the journey screens. Never import this file from a "use client" file. */
import {
  listJourneys,
  loadJourney,
  loadProgress,
  loadTakes,
  type JourneysView,
  type JourneyView,
  type ProgressView,
  type TakesView,
} from "@/lib/journeys";
import type { AppUser } from "@/lib/server";

/**
 * Everything one journey's routes draw. Each route renders its phone view (Plan, Progress or Takes)
 * and the large-screen Journeys page, which shows the list of journeys and all three views at once.
 */
export type JourneyScreens = {
  list: JourneysView;
  plan: JourneyView;
  progress: ProgressView;
  takes: TakesView;
};

/** The journey's screens, or null when the journey is not the user's. */
export async function loadJourneyScreens(user: AppUser, journeyId: string): Promise<JourneyScreens | null> {
  const [list, plan, progress, takes] = await Promise.all([
    listJourneys(user),
    loadJourney(user, journeyId),
    loadProgress(user, journeyId),
    loadTakes(user, journeyId),
  ]);
  if (!plan || !progress || !takes) return null;
  return { list, plan, progress, takes };
}
