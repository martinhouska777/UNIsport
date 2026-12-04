/*
  RACE PIECES — reading and writing (Supabase table `varsity_race_results`,
  db/varsity_race_results.sql; localStorage when Supabase isn't configured).

  One row per SESSION, keyed by the plan's day_key like a lineup, holding the
  pieces as one JSON blob (lib/varsity/racePieces.ts). The squad reads; the
  coach writes — the screen only shows the pencil in the Coach Console, and
  the table's policies say the same thing in SQL.
*/
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import { saveFailureOf, type SaveFailure } from "@/lib/saveFailure";
import type { RaceDay, RacePiece } from "./racePieces";
import { isDemoAccount, inDemoSeason, readEdit, writeEdit } from "./demoSeason";

const LOCAL = "varsityRaces";

function loadLocal(): RaceDay[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL);
    return raw ? (JSON.parse(raw) as RaceDay[]) : [];
  } catch {
    return [];
  }
}
function saveLocal(days: RaceDay[]) {
  try {
    window.localStorage.setItem(LOCAL, JSON.stringify(days));
  } catch {
    /* full or blocked — nothing to do */
  }
}

/** Every session that has race pieces, newest first. */
/* The demo account's race days on the demo season's practices stay in the tab
   (lib/varsity/demoSeason.ts): the real team never sees a race on a day it
   has no boats. */
const DEMO_RACES = "demoSeasonRaces";
const demoRaces = () => readEdit<RaceDay[]>(DEMO_RACES) ?? [];

export async function fetchRaceDays(): Promise<RaceDay[]> {
  const real = await fetchRealRaceDays();
  if (!(await isDemoAccount())) return real;
  return [...demoRaces(), ...real.filter((d) => !inDemoSeason(d.dayKey))];
}

async function fetchRealRaceDays(): Promise<RaceDay[]> {
  if (!hasSupabaseEnv()) return loadLocal();
  const supabase = createClient();
  const { data, error } = await supabase
    .from("varsity_race_results")
    .select("day_key,pieces,updated_at")
    .order("updated_at", { ascending: false });
  if (error || !data) return [];
  return (data as { day_key: string; pieces: RacePiece[] | null; updated_at: string }[]).map((r) => ({
    dayKey: r.day_key,
    pieces: r.pieces ?? [],
    updatedAt: r.updated_at,
  }));
}

/** Write the whole day — its pieces are one blob, so a change to one crew's
    time is the row rewritten. Null when it saved; otherwise WHY it did not
    (lib/saveFailure.ts), so the screen can say what actually happened. */
export async function writeRaceDay(day: RaceDay): Promise<SaveFailure | null> {
  if (inDemoSeason(day.dayKey) && (await isDemoAccount())) {
    writeEdit(DEMO_RACES, [
      { ...day, updatedAt: new Date().toISOString() },
      ...demoRaces().filter((d) => d.dayKey !== day.dayKey),
    ]);
    return null;
  }
  if (!hasSupabaseEnv()) {
    const rest = loadLocal().filter((d) => d.dayKey !== day.dayKey);
    saveLocal([{ ...day, updatedAt: new Date().toISOString() }, ...rest]);
    return null;
  }
  const supabase = createClient();
  const { error, status } = await supabase
    .from("varsity_race_results")
    .upsert({ day_key: day.dayKey, pieces: day.pieces, updated_at: new Date().toISOString() }, { onConflict: "day_key" });
  return error ? saveFailureOf(error, status) : null;
}

/** The same write, as yes / no. */
export async function saveRaceDay(day: RaceDay): Promise<boolean> {
  return (await writeRaceDay(day)) === null;
}

export async function removeRaceDay(dayKey: string): Promise<SaveFailure | null> {
  if (inDemoSeason(dayKey) && (await isDemoAccount())) {
    writeEdit(DEMO_RACES, demoRaces().filter((d) => d.dayKey !== dayKey));
    return null;
  }
  if (!hasSupabaseEnv()) {
    saveLocal(loadLocal().filter((d) => d.dayKey !== dayKey));
    return null;
  }
  const supabase = createClient();
  const { error, status } = await supabase.from("varsity_race_results").delete().eq("day_key", dayKey);
  return error ? saveFailureOf(error, status) : null;
}

export async function deleteRaceDay(dayKey: string): Promise<boolean> {
  return (await removeRaceDay(dayKey)) === null;
}
