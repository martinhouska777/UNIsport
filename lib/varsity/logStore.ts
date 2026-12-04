/*
  LOG STORE — the athlete's own workout logs.
  ------------------------------------------------------------------------
  Private per-athlete data (db/varsity_logs.sql, RLS = own rows only). Two
  sources: a 'plan' log ties to a prescribed slot via day_key (one per slot,
  upsert); an 'extra' log is free training the athlete added (day_key null).
  Falls back to localStorage when Supabase env isn't configured.
*/
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import { isDemoAccount, demoSquadLogs, DEMO_LOG_PREFIX } from "./demoSeason";
import { deleteLogPhoto, uploadLogPhoto } from "@/lib/varsity/ergPhotos";

export type LogSource = "plan" | "extra";

/*
  HOW FAR BACK A SESSION CAN STILL BE LOGGED: today and the six days before it.
  The Log tab's day strip is built from this, and so is the Log button on a
  Home session card — a card older than this says "missed" and offers nothing,
  because the Log tab could not open that day anyway.
*/
export const LOG_DAYS_BACK = 7;

export type LogEntry = {
  id: string;
  logDate: string; // ISO yyyy-mm-dd
  period: string | null; // 'AM' | 'PM' | null
  dayKey: string | null; // plan slot key, or null for extra
  source: LogSource;
  title: string;
  category: string | null;
  minutes: number | null; // total time done
  metres: number | null; // total distance done
  split: string | null; // e.g. "1:52" (mainly erg)
  effort: number | null; // how hard it felt, 1–5 (effortOptions); null = not answered
  note: string;
  /* WINTER POINTS (lib/varsity/winterPoints.ts): the activity this session
     counts as, and whether it has heart rate data. Absent outside the event,
     and on a table that predates db/varsity_winter_points.sql. */
  wpActivity?: string | null;
  heartRate?: boolean | null;
  // The monitor photo it was scanned from (log-photos bucket), or null. Never
  // part of a draft: only a fresh scan sets it (attachLogPhoto), so editing the
  // numbers by hand keeps the picture they came off.
  photoPath?: string | null;
};

// What you pass in to create/update a log (id + created server-side).
export type LogDraft = Omit<LogEntry, "id" | "photoPath">;

/*
  HOW HARD IT FELT — five taps, no typing. The plan says what was prescribed
  and the figures say what was done; this is what it cost, which is the one
  thing the athlete knows and the coach doesn't. Five steps because a rower
  with wet hands will not place a finger on a ten-point scale, and because
  "hard" and "very hard" are the words a boathouse already uses.

  Data, not component code (rule 7): the editor draws whatever is here, and
  the words are not tied to any sport.
*/
export const effortOptions: { value: number; label: string; hint: string }[] = [
  { value: 1, label: "Easy", hint: "Could have talked the whole way" },
  { value: 2, label: "Steady", hint: "Working, comfortable" },
  { value: 3, label: "Hard", hint: "Focused, breathing hard" },
  { value: 4, label: "Very hard", hint: "Close to the limit" },
  { value: 5, label: "Flat out", hint: "Nothing left" },
];

/** "Hard" for 3; null when unanswered or out of range. */
export const effortLabel = (effort: number | null | undefined): string | null =>
  effortOptions.find((o) => o.value === effort)?.label ?? null;

type Row = {
  id: string;
  log_date: string;
  period: string | null;
  day_key: string | null;
  source: LogSource;
  title: string;
  category: string | null;
  minutes: number | null;
  metres: number | null;
  split: string | null;
  effort?: number | null; // absent on a table that predates the column
  note: string;
  photo_path?: string | null; // absent until db/varsity_log_photos.sql has run
  wp_activity?: string | null; // absent until db/varsity_winter_points.sql has run
  heart_rate?: boolean | null;
};

const rowToEntry = (r: Row): LogEntry => ({
  id: r.id,
  logDate: r.log_date,
  period: r.period,
  dayKey: r.day_key,
  source: r.source,
  title: r.title,
  category: r.category,
  minutes: r.minutes,
  metres: r.metres,
  split: r.split,
  effort: r.effort ?? null,
  note: r.note ?? "",
  photoPath: r.photo_path ?? null,
  wpActivity: r.wp_activity ?? null,
  heartRate: r.heart_rate ?? null,
});

const draftToRow = (athleteId: string, d: LogDraft) => ({
  athlete_id: athleteId,
  log_date: d.logDate,
  period: d.period,
  day_key: d.dayKey,
  source: d.source,
  title: d.title,
  category: d.category,
  minutes: d.minutes,
  metres: d.metres,
  split: d.split,
  effort: d.effort ?? null,
  note: d.note,
  // Sent only when the Log screen showed winter points, so a save never names
  // a column the database doesn't have yet.
  ...(d.wpActivity !== undefined ? { wp_activity: d.wpActivity, heart_rate: d.heartRate ?? null } : {}),
});

/* ── localStorage fallback (no Supabase env) ── */
const keyFor = (athleteId: string) => `varsityLogs:${athleteId}`;
function loadLocal(athleteId: string): LogEntry[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(keyFor(athleteId)) ?? "[]") as LogEntry[];
  } catch {
    return [];
  }
}
function saveLocal(athleteId: string, all: LogEntry[]) {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(keyFor(athleteId), JSON.stringify(all));
  }
}

/*
  ── An unsaved draft, kept on the phone after a FAILED save ──
  A boathouse has bad signal. When Save fails the editor shows the red line
  and keeps the form full; but backing out used to throw the numbers away.
  Now the failed draft is parked here, keyed by the slot it was for, and the
  editor for that slot picks it back up — until a save lands (or the athlete
  discards it), which clears it. Only ever this phone; nothing leaves it.

  Slot keys: a plan session is its dayKey; an existing extra log is
  "extra:<id>"; a brand-new extra session is "extra:new:<date>".
*/
const pendingKeyFor = (athleteId: string, slot: string) => `varsityLogDraft:${athleteId}:${slot}`;
export function loadPendingDraft(athleteId: string, slot: string): LogDraft | null {
  if (typeof window === "undefined" || !athleteId) return null;
  try {
    const raw = window.localStorage.getItem(pendingKeyFor(athleteId, slot));
    return raw ? (JSON.parse(raw) as LogDraft) : null;
  } catch {
    return null;
  }
}
export function keepPendingDraft(athleteId: string, slot: string, draft: LogDraft) {
  if (typeof window === "undefined" || !athleteId) return;
  try {
    window.localStorage.setItem(pendingKeyFor(athleteId, slot), JSON.stringify(draft));
  } catch {
    // Storage full or blocked: the form is still on screen, nothing else to do.
  }
}
export function clearPendingDraft(athleteId: string, slot: string) {
  if (typeof window === "undefined" || !athleteId) return;
  try {
    window.localStorage.removeItem(pendingKeyFor(athleteId, slot));
  } catch {
    // Same as above.
  }
}

/* ── Read one day's logs ── */
export async function fetchLogsForDate(athleteId: string, dateIso: string): Promise<LogEntry[]> {
  if (!athleteId) return [];
  if (!hasSupabaseEnv()) return loadLocal(athleteId).filter((l) => l.logDate === dateIso);
  const supabase = createClient();
  const { data, error } = await supabase
    .from("varsity_logs")
    .select("*")
    .eq("athlete_id", athleteId)
    .eq("log_date", dateIso)
    .order("created_at", { ascending: true });
  if (error || !data) return [];
  return (data as Row[]).map(rowToEntry);
}

/* ── Read a date range of logs (powers the day-picker's "needs logging" dots) ── */
export async function fetchLogsInRange(
  athleteId: string,
  fromIso: string,
  toIso: string,
): Promise<LogEntry[]> {
  if (!athleteId) return [];
  const real = await fetchRealLogsInRange(athleteId, fromIso, toIso);
  return (await isDemoAccount()) ? withDemoLogs(real, athleteId, fromIso, toIso) : real;
}

async function fetchRealLogsInRange(
  athleteId: string,
  fromIso: string,
  toIso: string,
): Promise<LogEntry[]> {
  if (!hasSupabaseEnv()) {
    return loadLocal(athleteId).filter((l) => l.logDate >= fromIso && l.logDate <= toIso);
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from("varsity_logs")
    .select("*")
    .eq("athlete_id", athleteId)
    .gte("log_date", fromIso)
    .lte("log_date", toIso)
    .order("created_at", { ascending: true });
  if (error || !data) return [];
  return (data as Row[]).map(rowToEntry);
}

/**
 * EVERY SQUAD MEMBER'S LOGS OVER A WINDOW, in ONE read — what the coach's team
 * statistics are made of. Keyed by athlete id, and an athlete who logged
 * nothing simply has no key, which is exactly what the averages need: somebody
 * with no training in the window is an unknown, not a zero.
 *
 * Coaches are allowed this by "Squad logs readable by their coach"
 * (db/varsity_coach_reads.sql) — a rower asking for it gets their own logs
 * back and nothing else, which is why the squad statistics are console-only.
 */
export async function fetchSquadLogsInRange(
  athleteIds: string[],
  fromIso: string,
  toIso: string,
): Promise<Record<string, LogEntry[]>> {
  const real = await fetchRealSquadLogsInRange(athleteIds, fromIso, toIso);
  if (!(await isDemoAccount())) return real;
  /* On the demo account the coach screens also read the demo season's logs
     (lib/varsity/demoSeason.ts). */
  const out: Record<string, LogEntry[]> = {};
  for (const id of athleteIds.filter(Boolean)) {
    const mine = withDemoLogs(real[id] ?? [], id, fromIso, toIso);
    if (mine.length) out[id] = mine;
  }
  return out;
}

/* A rower's real logs, plus the demo season's for every session they have no
   real log for (lib/varsity/demoSeason.ts). Demo account only. */
function withDemoLogs(real: LogEntry[], athleteId: string, fromIso: string, toIso: string): LogEntry[] {
  const logged = new Set(real.map((l) => l.dayKey).filter(Boolean));
  return [...real, ...demoSquadLogs(athleteId, fromIso, toIso).filter((l) => !logged.has(l.dayKey))].sort(
    (a, b) => a.logDate.localeCompare(b.logDate),
  );
}

/* A demo season log has no row: changing or deleting one changes nothing. */
const isDemoLog = (id: string) => id.startsWith(DEMO_LOG_PREFIX);

async function fetchRealSquadLogsInRange(
  athleteIds: string[],
  fromIso: string,
  toIso: string,
): Promise<Record<string, LogEntry[]>> {
  const out: Record<string, LogEntry[]> = {};
  const ids = athleteIds.filter(Boolean);
  if (ids.length === 0) return out;
  if (!hasSupabaseEnv()) {
    for (const id of ids) {
      const mine = loadLocal(id).filter((l) => l.logDate >= fromIso && l.logDate <= toIso);
      if (mine.length) out[id] = mine;
    }
    return out;
  }
  /*
    PAGED, NEWEST FIRST (audit, 2026-09-27). The database hands back at most a
    thousand rows per request, and this read was one request, oldest first: a
    squad of forty over a semester is several thousand sessions, so the cut
    fell on the NEWEST ones — this week, the one a coach opens the screen for.
    Now it asks page after page, newest first, until a page comes back short.
    If the page limit below is ever reached, what is left out is the oldest.
  */
  const supabase = createClient();
  const PAGE = 1000;
  const MAX_PAGES = 30;
  const rows: (Row & { athlete_id: string })[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase
      .from("varsity_logs")
      .select("*")
      .in("athlete_id", ids)
      .gte("log_date", fromIso)
      .lte("log_date", toIso)
      .order("log_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error || !data) break;
    rows.push(...(data as (Row & { athlete_id: string })[]));
    if (data.length < PAGE) break;
  }
  // Handed back oldest first per athlete, the order this read always had.
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    (out[r.athlete_id] ??= []).push(rowToEntry(r));
  }
  return out;
}

/* ── Read all logs of one category, newest first (powers "Compare") ── */
export async function fetchLogsByCategory(
  athleteId: string,
  category: string,
): Promise<LogEntry[]> {
  if (!athleteId) return [];
  if (!hasSupabaseEnv()) {
    return loadLocal(athleteId)
      .filter((l) => l.category === category)
      .sort((a, b) => b.logDate.localeCompare(a.logDate));
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from("varsity_logs")
    .select("*")
    .eq("athlete_id", athleteId)
    .eq("category", category)
    .order("log_date", { ascending: false });
  if (error || !data) return [];
  return (data as Row[]).map(rowToEntry);
}

/* What a save hands back: the saved log's id, so a photo can be attached to it. */
export type SaveResult = { error?: string; id?: string };

/* ── Save a PLAN log (one per slot → update if it exists, else insert) ── */
export async function savePlanLog(athleteId: string, draft: LogDraft): Promise<SaveResult> {
  if (!hasSupabaseEnv()) {
    const all = loadLocal(athleteId);
    const idx = all.findIndex((l) => l.dayKey && l.dayKey === draft.dayKey);
    if (idx >= 0) all[idx] = { ...all[idx], ...draft };
    else all.push({ ...draft, id: `local-${Date.now()}` });
    saveLocal(athleteId, all);
    return {};
  }
  const supabase = createClient();
  const { data: existing } = await supabase
    .from("varsity_logs")
    .select("id")
    .eq("athlete_id", athleteId)
    .eq("day_key", draft.dayKey)
    .maybeSingle();
  const row = draftToRow(athleteId, draft);
  if (existing) {
    const id = (existing as { id: string }).id;
    const { error } = await supabase.from("varsity_logs").update(row).eq("id", id);
    return error ? { error: error.message } : { id };
  }
  const { data, error } = await supabase.from("varsity_logs").insert(row).select("id").single();
  return error ? { error: error.message } : { id: (data as { id: string }).id };
}

/* ── Save an EXTRA log (always a new row) ── */
export async function saveExtraLog(athleteId: string, draft: LogDraft): Promise<SaveResult> {
  if (!hasSupabaseEnv()) {
    const all = loadLocal(athleteId);
    all.push({ ...draft, id: `local-${Date.now()}` });
    saveLocal(athleteId, all);
    return {};
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from("varsity_logs")
    .insert(draftToRow(athleteId, draft))
    .select("id")
    .single();
  return error ? { error: error.message } : { id: (data as { id: string }).id };
}

/* ── Update an existing log by id (used to edit an extra session) ── */
export async function updateLog(
  athleteId: string,
  id: string,
  draft: LogDraft,
): Promise<SaveResult> {
  if (isDemoLog(id)) return { id };
  if (!hasSupabaseEnv()) {
    const all = loadLocal(athleteId);
    const idx = all.findIndex((l) => l.id === id);
    if (idx >= 0) all[idx] = { ...draft, id };
    saveLocal(athleteId, all);
    return {};
  }
  const supabase = createClient();
  const { error } = await supabase.from("varsity_logs").update(draftToRow(athleteId, draft)).eq("id", id);
  return error ? { error: error.message } : { id };
}

/*
  ── Keep the monitor photo with a saved log ──
  Called after the log itself has saved, with the photo the editor scanned.
  A photo that fails to upload (bad signal, or the database step not run yet)
  leaves the log saved without it — a missing picture is never a failed save.
*/
export async function attachLogPhoto(athleteId: string, logId: string, dataUrl: string): Promise<void> {
  if (isDemoLog(logId)) return;
  const path = await uploadLogPhoto(athleteId, logId, dataUrl);
  if (!path) return;
  const supabase = createClient();
  const { error } = await supabase.from("varsity_logs").update({ photo_path: path }).eq("id", logId);
  if (error) console.error("attachLogPhoto:", error.message);
}

/* Take a log's photo off: the file, and the row's pointer to it. */
export async function detachLogPhoto(athleteId: string, logId: string): Promise<void> {
  if (!hasSupabaseEnv() || isDemoLog(logId)) return;
  await deleteLogPhoto(athleteId, logId);
  const supabase = createClient();
  const { error } = await supabase.from("varsity_logs").update({ photo_path: null }).eq("id", logId);
  if (error) console.error("detachLogPhoto:", error.message);
}

/* ── Delete a log ── */
export async function deleteLog(athleteId: string, id: string): Promise<{ error?: string }> {
  if (isDemoLog(id)) return {};
  if (!hasSupabaseEnv()) {
    saveLocal(athleteId, loadLocal(athleteId).filter((l) => l.id !== id));
    return {};
  }
  const supabase = createClient();
  const { error } = await supabase.from("varsity_logs").delete().eq("id", id);
  // Its photo goes with it (a no-op when it never had one).
  if (!error) await deleteLogPhoto(athleteId, id);
  return error ? { error: error.message } : {};
}
