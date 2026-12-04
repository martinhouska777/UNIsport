/*
  TRAINING CONFIG STORE — where a squad's training vocabulary is read/written.
  ---------------------------------------------------------------------------
  One row per team in `varsity_team_config` (db/varsity_training_config.sql),
  holding the whole TrainingConfig as JSON. Same shape of fallback as
  planStore.ts: with no Supabase env we keep it in localStorage so the builder
  still works offline and in plain dev.

  A team that has never opened Settings has NO ROW, and that is not an error —
  it means "the rowing default", which is exactly what the app shipped with.
  Every read therefore falls back to defaultConfig() rather than failing.
*/
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import { isDemoAccount } from "./demoSeason";
import { defaultConfig, type TrainingConfig } from "./trainingConfig";

const LOCAL_KEY = "varsityTrainingConfig";

/*
  THE OLD GREY. Until 2026-10-01 the colour picker's grey swatch saved
  var(--muted) — the colour of grey WORDS, which became black on 2026-09-30 —
  so a type or zone a coach made grey would paint black on every screen. It
  reads as the grey it was meant to be, and the next save stores that.
*/
const regrey = <T extends { color: string }>(items: T[]): T[] =>
  items.map((it) => (it.color === "var(--muted)" ? { ...it, color: "var(--faint)" } : it));

/*
  A stored config was written by an older build, or hand-edited, or half-empty.
  Fill in anything missing rather than trusting the JSON — a config with no
  `types` would leave the coach staring at an editor with no buttons.
*/
function normalise(raw: unknown): TrainingConfig {
  const base = defaultConfig();
  if (!raw || typeof raw !== "object") return base;
  const v = raw as Partial<TrainingConfig>;
  return {
    preset: typeof v.preset === "string" ? v.preset : base.preset,
    types: regrey(Array.isArray(v.types) && v.types.length ? v.types : base.types),
    zones: regrey(Array.isArray(v.zones) ? v.zones : base.zones),
    library: v.library && typeof v.library === "object" ? v.library : {},
    // Written before boats were a setting: the four the app shipped with.
    boats: Array.isArray(v.boats) ? v.boats : base.boats,
    times: { ...base.times, ...(v.times ?? {}) },
  };
}

function loadLocal(): TrainingConfig {
  if (typeof window === "undefined") return defaultConfig();
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    return raw ? normalise(JSON.parse(raw)) : defaultConfig();
  } catch {
    return defaultConfig();
  }
}

function saveLocal(cfg: TrainingConfig) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(cfg));
  } catch {
    /* a full or blocked localStorage must not break the editor */
  }
}

/* ── Read ──
  Two doors on the same read. Everything that only DISPLAYS the vocabulary uses
  fetchTrainingConfig and is happy with the default when the read fails — a
  screen naming a session "UT2" is no worse off.

  The Settings screen, which WRITES, must use fetchTrainingConfigResult: the
  default coming back from a failed read is indistinguishable from a squad that
  never customised anything, and saving it would replace a team's real
  vocabulary with the shipped one. Same trap as the plan (see planStore.ts),
  smaller blast radius.
*/
export async function fetchTrainingConfigResult(
  teamId: string | null,
): Promise<{ config: TrainingConfig; failed: boolean }> {
  if (!teamId || !hasSupabaseEnv()) return { config: loadLocal(), failed: false };
  const supabase = createClient();
  const { data, error } = await supabase
    .from("varsity_team_config")
    .select("config")
    .eq("team_id", teamId)
    .maybeSingle();
  if (error) {
    console.error("fetchTrainingConfig:", error.message);
    return { config: defaultConfig(), failed: true };
  }
  // No row is NOT a failure: it means the team never changed the defaults.
  return {
    config: data ? normalise((data as { config: unknown }).config) : defaultConfig(),
    failed: false,
  };
}

export async function fetchTrainingConfig(teamId: string | null): Promise<TrainingConfig> {
  return (await fetchTrainingConfigResult(teamId)).config;
}

/* ── Write (coach only; the database re-checks) ── */
export async function saveTrainingConfig(
  teamId: string | null,
  cfg: TrainingConfig,
): Promise<{ error?: string }> {
  // lib/varsity/demoSeason.ts: the demo account never changes the team's settings.
  if (await isDemoAccount()) return {};
  if (!teamId || !hasSupabaseEnv()) {
    saveLocal(cfg);
    return {};
  }
  const supabase = createClient();
  const { error } = await supabase.rpc("varsity_save_team_config", {
    p_team: teamId,
    p_config: cfg,
  });
  return error ? { error: error.message } : {};
}
