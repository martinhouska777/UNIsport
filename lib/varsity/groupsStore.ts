/*
  GROUPS: the team's groups, set up by a coach or a captain in the console's
  Settings (owner, 2026-12-04: "we will make teams so leaderboards for
  individuals and for groups"). One row per team in varsity_groups
  (db/varsity_groups_2026-12-04.sql), the groups as a list. A person is in one
  group. The others in your group get a push when you save a session.

  With no Supabase env the list lives in localStorage, like winter points.
*/
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";

export type VGroup = { id: string; name: string; color: string; members: string[] };

/* The group colours: content colours in data, applied inline (rule 1's exception). */
export const groupColors = [
  "#2563eb", "#7c3aed", "#16a34a", "#f59e0b", "#0891b2", "#db2777", "#ea580c", "#475569",
  "#0d9488", "#9333ea", "#65a30d", "#e11d48",
];

const LOCAL_KEY = "varsityGroups";

function normalise(raw: unknown): VGroup[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((g): g is Record<string, unknown> => !!g && typeof g === "object")
    .map((g) => ({
      id: String(g.id ?? ""),
      name: String(g.name ?? ""),
      color: typeof g.color === "string" ? g.color : groupColors[0],
      members: Array.isArray(g.members) ? g.members.map(String) : [],
    }))
    .filter((g) => g.id && g.name);
}

export type GroupsRow = { groups: VGroup[]; failed: boolean };

export async function fetchGroups(teamId: string | null): Promise<GroupsRow> {
  if (!teamId || !hasSupabaseEnv()) {
    if (typeof window === "undefined") return { groups: [], failed: false };
    try {
      return { groups: normalise(JSON.parse(window.localStorage.getItem(LOCAL_KEY) ?? "[]")), failed: false };
    } catch {
      return { groups: [], failed: false };
    }
  }
  const supabase = createClient();
  const { data, error } = await supabase.from("varsity_groups").select("groups").eq("team_id", teamId).maybeSingle();
  if (error) {
    // Not applied yet, or no signal: no groups rather than a crash.
    console.error("fetchGroups:", error.message);
    return { groups: [], failed: true };
  }
  return { groups: normalise((data as { groups: unknown } | null)?.groups), failed: false };
}

export async function saveGroups(teamId: string | null, groups: VGroup[]): Promise<{ error?: string }> {
  if (!teamId || !hasSupabaseEnv()) {
    if (typeof window !== "undefined") window.localStorage.setItem(LOCAL_KEY, JSON.stringify(groups));
    return {};
  }
  const supabase = createClient();
  const { error } = await supabase.rpc("varsity_save_groups", { p_team: teamId, p_groups: groups });
  if (error) {
    console.error("saveGroups:", error.message);
    return { error: error.message };
  }
  return {};
}

export const groupOf = (groups: VGroup[], userId: string | null | undefined) =>
  userId ? groups.find((g) => g.members.includes(userId)) : undefined;
