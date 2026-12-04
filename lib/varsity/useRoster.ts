"use client";

/*
  The team's squad (lib/varsity/coachLineup roster), loaded once per team and
  kept live. Returns a number that changes when the squad arrives or changes:
  a screen that reads `roster` or `rosterById` calls this so it re-renders,
  and puts the number in its memo deps.
*/
import { useEffect, useSyncExternalStore } from "react";
import { useMembership } from "@/components/varsity/useMembership";
import { rosterVersion, subscribeRoster } from "./coachLineup";
import { loadRoster } from "./teamCards";

export function useRoster(): number {
  const { membership } = useMembership();
  const teamId = membership?.status === "approved" ? membership.teamId : null;
  const version = useSyncExternalStore(subscribeRoster, rosterVersion, () => 0);
  useEffect(() => {
    if (teamId) loadRoster(teamId);
  }, [teamId]);
  return version;
}
