/*
  THE COACHES' DEMO SEASON, on the demo account only.
  ---------------------------------------------------------------------------
  Owner, 2026-12-04: "make it ready to show it to coaches like examples
  training lineups old ones etc", "just put it there into the app", "for
  martinhouska701".

  The real fall block (HUBC Fall 2026, 7 Sep to the Head of the Charles) is in
  the database. After it the real plan is empty, so a coach shown the app in
  December saw "No training block covers this day" and no boats. This fills
  the weeks after the Head for ONE account, martinhouska701@gmail.com:

    • HUBC Winter 2026, published, Mon 19 Oct to Sun 20 Dec: a recovery week
      after the Head, the usual water weeks, Thanksgiving at home, the 6k test
      on Sat 12 Dec, exams on the erg.
    • HUBC Training Trip, a draft for 4 to 17 Jan 2027.
    • Boats for every water session from 19 Oct up to tomorrow, published, the
      finished ones with the distance each crew rowed; Monday's next practice
      is left a draft.

  NOTHING IS STORED AND NOBODY ELSE SEES IT. planStore and lineupStore add
  this on top of what they read, only when the demo account is signed in. On
  that account a save never reaches the database: edits are kept in this tab
  (sessionStorage) so the walk-through stays consistent from screen to screen,
  and closing the tab puts the season back. A publish on that account sends no
  push to the team (lib/push/client.ts). From 19 Oct on, the demo account sees
  this season and not the real rows, so a real block added later never sits on
  top of it; before 19 Oct it sees the real fall block like everyone else.

  The same goes for the team's logs (the weekly figures, Full statistics, a
  rower's calendar and profile), the "Not in a boat" list, and the card of a
  rower with no account, which opens their training page instead of "No
  profile yet".

  Turn it off: DEMO_SEASON_ON = false.

  The crews start from the real fall sheet's (db/seed_hubc_fall_2026.sql), and
  a seat or two moves between the eights week to week, the way seat racing
  does. No "Example" on any of it (NO-SLOP 8).
*/
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import {
  addDays,
  parseDate,
  presetTime,
  sessionKey,
  toISO,
  parseSessionKey,
  type Block,
  type Period,
  type Session,
  type SessionMap,
} from "./coachPlan";
import { makeSeats, roster, type Boat, type OutReason } from "./coachLineup";
import { demoTeamPlan } from "./demoWorkouts";
import { rngFor } from "./teamProfiles";
import type { LogEntry } from "./logStore";

export const DEMO_SEASON_ON = true;
export const DEMO_EMAIL = "martinhouska701@gmail.com";

/** On the demo account a rower with no account opens as this + roster id. */
export const DEMO_ROSTER_PREFIX = "roster-";

/** The first day the demo season replaces the real rows, ISO. */
export const DEMO_FROM = "2026-10-19";

/* ── Is the demo account signed in? ── */
let cached: Promise<boolean> | null = null;
let listening = false;
export function isDemoAccount(): Promise<boolean> {
  if (!DEMO_SEASON_ON || typeof window === "undefined" || !hasSupabaseEnv()) {
    return Promise.resolve(false);
  }
  if (!cached) {
    const supabase = createClient();
    if (!listening) {
      listening = true;
      // A sign-out or a switch of account asks again.
      supabase.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") cached = null;
      });
    }
    cached = supabase.auth
      .getSession()
      .then(({ data }) => (data.session?.user.email ?? "").toLowerCase() === DEMO_EMAIL)
      .catch(() => false);
  }
  return cached;
}

/** True for a practice key on or after DEMO_FROM. */
export function inDemoSeason(dayKey: string): boolean {
  const p = parseSessionKey(dayKey);
  return !!p && toISO(p.date) >= DEMO_FROM;
}
const isoInSeason = (iso: string) => iso >= DEMO_FROM;

/* ── The weeks ───────────────────────────────────────────────────────────── */
type Crews = "eights" | "small";
type Slot = Omit<Session, "time"> & {
  crews?: Crews; // a water session with boats
  metres?: number; // what a crew of it rows, for the finished ones
  minutes?: number;
  time?: string;
};
type Day = [Slot | null, Slot | null]; // [AM, PM]
type Week = Day[]; // Monday first

const W = (
  intensity: "UT2" | "UT1" | "hard",
  description: string,
  crews: Crews,
  metres: number,
  minutes: number,
): Slot => ({ category: "water", intensity, description, crews, metres, minutes });
const E = (intensity: "UT2" | "UT1" | "hard", description: string): Slot => ({
  category: "erg",
  intensity,
  description,
});
const LIFT: Slot = { category: "weights", description: "Weights at Palmer Dixon" };
const FLEX: Slot = {
  category: "flex",
  description: "Recovery/Flex: 45' volume OR Full roll out + core circuit",
};
const OFF = (description = ""): Slot => ({ category: "off", description });

const REGULAR: Week = [
  [W("UT2", "12-14k UT2 small boats", "small", 13000, 58), E("UT2", "3x20' UT2 erg")],
  [W("UT2", "16k UT2 Mixed Eights", "eights", 16000, 70), LIFT],
  [OFF(), { ...W("UT1", "3x10' @ 24", "eights", 12000, 55), time: "4:30 PM" }],
  [W("hard", "2x2k open in small boats", "small", 12000, 55), LIFT],
  [W("UT2", "16k UT2", "eights", 16000, 70), E("UT2", "60' UT2 erg")],
  [W("UT1", "4x2500m @ 26 w/switches", "eights", 13000, 60), FLEX],
  [OFF(), OFF()],
];

const RECOVERY: Week = [
  [OFF("Day off after the Head"), OFF("Day off after the Head")],
  [W("UT2", "12k UT2 easy", "eights", 12000, 54), null],
  [E("UT2", "45' UT2 erg"), LIFT],
  [W("UT2", "12k UT2 small boats", "small", 12000, 54), null],
  [W("UT2", "14k UT2", "eights", 14000, 62), LIFT],
  [W("UT1", "3x8' @ 22", "eights", 11000, 50), FLEX],
  [OFF(), OFF()],
];

const THANKSGIVING: Week = [
  REGULAR[0],
  REGULAR[1],
  [E("UT2", "70' UT2 erg"), null],
  [OFF("Thanksgiving"), OFF("Thanksgiving")],
  [E("UT2", "60' UT2 at home"), null],
  [E("UT1", "3x20' UT1 at home"), null],
  [OFF(), OFF()],
];

const READING: Week = [
  REGULAR[0],
  REGULAR[1],
  REGULAR[2],
  REGULAR[3],
  [W("UT2", "12k UT2", "eights", 12000, 54), null],
  [{ ...E("hard", "6k test"), teamWorkout: true, board: "ranked" }, FLEX],
  [OFF(), OFF()],
];

const EXAMS: Week = [
  [E("UT2", "70' UT2 erg on your own"), null],
  [LIFT, null],
  [E("UT2", "70' UT2 erg on your own"), null],
  [LIFT, null],
  [E("UT1", "3x20' UT1 erg on your own"), null],
  [E("UT2", "60' UT2 erg on your own"), null],
  [OFF(), OFF()],
];

const TRIP: Week = [
  [W("UT2", "18k UT2 Mixed Eights", "eights", 18000, 80), W("UT1", "3x12' @ 24", "eights", 14000, 60)],
  [W("UT2", "18k UT2 Mixed Eights", "eights", 18000, 80), W("UT2", "12k UT2 small boats", "small", 12000, 54)],
  [W("hard", "3x2k @ 30, 5' rest", "eights", 14000, 62), OFF()],
  [W("UT2", "18k UT2 Mixed Eights", "eights", 18000, 80), W("UT1", "4x2500m @ 26 w/switches", "eights", 13000, 60)],
  [W("UT2", "16k UT2 small boats", "small", 16000, 70), LIFT],
  [W("hard", "2x2k @ race pace", "eights", 13000, 58), W("UT2", "12k UT2 easy", "eights", 12000, 54)],
  [W("UT2", "14k UT2", "eights", 14000, 62), OFF()],
];

/* Monday of each week, and which week it is. */
const WINTER_WEEKS: [string, Week][] = [
  ["2026-10-19", RECOVERY],
  ["2026-10-26", REGULAR],
  ["2026-11-02", REGULAR],
  ["2026-11-09", REGULAR],
  ["2026-11-16", REGULAR],
  ["2026-11-23", THANKSGIVING],
  ["2026-11-30", REGULAR],
  ["2026-12-07", READING],
  ["2026-12-14", EXAMS],
];
const TRIP_WEEKS: [string, Week][] = [
  ["2027-01-04", TRIP],
  ["2027-01-11", TRIP],
];

export const DEMO_BLOCKS: Block[] = [
  {
    id: "demo-hubc-winter-2026",
    name: "HUBC Winter 2026",
    start: "2026-10-19",
    end: "2026-12-20",
    status: "published",
    raceName: "6k erg test",
    raceDate: "2026-12-12",
    announced: null,
  },
  {
    id: "demo-hubc-trip-2027",
    name: "HUBC Training Trip",
    start: "2027-01-04",
    end: "2027-01-17",
    status: "draft",
    announced: null,
  },
];
const DEMO_BLOCK_IDS = new Set(DEMO_BLOCKS.map((b) => b.id));
export const isDemoBlockId = (id: string) => DEMO_BLOCK_IDS.has(id);

type Built = { sessions: SessionMap; slots: Record<string, Slot> };
function buildWeeks(weeks: [string, Week][], out: Built) {
  for (const [monday, week] of weeks) {
    week.forEach((day, di) => {
      const date = parseDate(addDays(monday, di));
      (["AM", "PM"] as Period[]).forEach((p, pi) => {
        const slot = day[pi];
        if (!slot) return;
        const key = sessionKey(date, p);
        const { crews: _c, metres: _m, minutes: _n, time, ...session } = slot;
        void _c;
        void _m;
        void _n;
        out.sessions[key] = { ...session, time: time ?? presetTime[p] };
        out.slots[key] = slot;
      });
    });
  }
}

/* The season, built around today: the erg tests the Workouts tab already
   shows (demoWorkouts.ts, so many days ago) sit on the plan on their own days,
   so the plan and the boards agree. */
function season(today: Date): Built {
  const out: Built = { sessions: {}, slots: {} };
  buildWeeks(WINTER_WEEKS, out);
  buildWeeks(TRIP_WEEKS, out);
  for (const [key, s] of Object.entries(demoTeamPlan(today).sessions)) {
    if (!inDemoSeason(key)) continue;
    out.sessions[key] = s;
    delete out.slots[key]; // an erg test has no boats
  }
  return out;
}

/* ── The plan the demo account reads ── */
const PLAN_EDITS = "demoSeasonPlan";
const LINEUP_EDITS = "demoSeasonLineup:";

export function readEdit<T>(key: string): T | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
export function writeEdit(key: string, value: unknown) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* a full or blocked storage only loses the demo edit */
  }
}

/** The real plan with the demo season over it from 19 Oct on. */
export function withDemoSeason(real: { blocks: Block[]; sessions: SessionMap }): {
  blocks: Block[];
  sessions: SessionMap;
} {
  const edited = readEdit<{ blocks: Block[]; sessions: SessionMap }>(PLAN_EDITS);
  if (edited) return edited;
  const { sessions: demo } = season(new Date());
  const blocks = [
    ...real.blocks.filter((b) => !isoInSeason(b.end) && !isDemoBlockId(b.id)),
    ...DEMO_BLOCKS,
  ];
  const sessions: SessionMap = {};
  for (const [k, s] of Object.entries(real.sessions)) if (!inDemoSeason(k)) sessions[k] = s;
  Object.assign(sessions, demo);
  return { blocks, sessions };
}

/** A save on the demo account: kept in this tab, never in the database. */
export function saveDemoPlan(plan: { blocks: Block[]; sessions: SessionMap }) {
  writeEdit(PLAN_EDITS, { blocks: plan.blocks, sessions: plan.sessions });
}

/* ── The boats ───────────────────────────────────────────────────────────── */
type Crew = { id: string; badge: string; name: string; oars: string; cox: string | null; seats: string[] };

/* The real fall sheet's crews, bow to stroke. */
const EIGHTS: Crew[] = [
  { id: "boat-1v", badge: "8+", name: "Engstrom", oars: "Yellow", cox: "miller",
    seats: ["cleugh", "elam-hughes", "jack-sulger", "pierce-lapham", "sam-woodgate", "jack-hansen-knarhoi", "marco-gandola", "sam-gallaudet"] },
  { id: "boat-2v", badge: "8+", name: "Hamlin", oars: "Blue", cox: "cate-frerichs",
    seats: ["bob-rawlinson", "joseph-baker", "elias", "marcus-chung", "kynan-tallec-botos", "obyrne", "owen-finnerty", "alex-sanchez-fretz"] },
  { id: "boat-3v", badge: "8+", name: "92", oars: "2xblue", cox: "branco",
    seats: ["wu", "rabinovitz", "teddy-plimpton", "wolskel", "martin-houska", "adam-cech", "ryan-cornelius", "george-farkas"] },
];
const FOUR: Crew = { id: "boat-4", badge: "4+", name: "", oars: "2xyellow", cox: "nick-yoo",
  seats: ["asante-kiio", "julian-paul", "hazen", "kevin-weldon"] };
const PAIR: Crew = { id: "boat-pair", badge: "2-", name: "", oars: "2xyellow", cox: null,
  seats: ["o-cruz-abrams", "mason-cruz-abrams"] };
const SMALL_COXES = ["miller", "cate-frerichs", "branco", "micah-john", "iris-hennin", "nick-yoo"];

/* Seat racing: each week a seat or two changes boat between the eights. */
function eightsForWeek(weekIndex: number): Crew[] {
  const crews = EIGHTS.map((c) => ({ ...c, seats: [...c.seats] }));
  const r = rngFor("demo-season-seats", String(weekIndex));
  for (let n = 0; n < 2; n++) {
    const a = Math.floor(r() * 2); // 1V↔2V or 2V↔3V
    const seat = Math.floor(r() * 8);
    const x = crews[a].seats[seat];
    crews[a].seats[seat] = crews[a + 1].seats[seat];
    crews[a + 1].seats[seat] = x;
  }
  return crews;
}

function boat(c: Crew, dock: string, work?: { metres: number; minutes: number }): Boat {
  const seats = makeSeats(c.seats.length);
  c.seats.forEach((id, i) => (seats[i].athleteId = id));
  return {
    id: c.id,
    badge: c.badge,
    name: c.name,
    dock,
    oars: c.oars,
    note: "",
    seats,
    hasCox: !!c.cox,
    coxId: c.cox,
    ...(work ? { metres: work.metres, minutes: work.minutes } : {}),
  };
}

function boatsFor(key: string, slot: Slot, done: boolean): Boat[] {
  const p = parseSessionKey(key)!;
  const weekIndex = Math.floor((p.date.getTime() - parseDate(DEMO_FROM).getTime()) / (7 * 864e5));
  const pm = p.period === "PM";
  const dockEights = pm ? "4:45pm" : "7:15am";
  const dockSmall = pm ? "5:00pm" : "7:30am";
  const r = rngFor("demo-season-work", key);
  const work = (extra = 0) =>
    done && slot.metres && slot.minutes
      ? {
          metres: Math.round((slot.metres + extra + (r() - 0.5) * 1000) / 100) * 100,
          minutes: Math.round(slot.minutes + (r() - 0.5) * 6),
        }
      : undefined;

  const eights = eightsForWeek(weekIndex);
  if (slot.crews === "eights") {
    return [
      ...eights.map((c) => boat(c, dockEights, work())),
      boat(PAIR, dockSmall, work(-1000)),
      boat(FOUR, dockSmall, work(-500)),
    ];
  }
  /* Small boats: each eight goes out as two fours, a coxed one and a straight
     one, with the pair and the extra four as on the eights days. */
  const out: Boat[] = [];
  eights.forEach((c, i) => {
    out.push(
      boat({ id: `${c.id}-4a`, badge: "4+", name: "", oars: c.oars, cox: SMALL_COXES[i], seats: c.seats.slice(4) }, dockSmall, work()),
      boat({ id: `${c.id}-4b`, badge: "4-", name: "", oars: c.oars, cox: null, seats: c.seats.slice(0, 4) }, dockSmall, work()),
    );
  });
  out.push(boat(PAIR, dockSmall, work(-1000)), boat({ ...FOUR, cox: SMALL_COXES[3] }, dockSmall, work()));
  return out;
}

export type DemoLineup = { boats: Boat[]; status: "draft" | "published"; announced: string | null };

/* Which practices have boats, and how far ahead they are published: up to
   tomorrow; the next one after that is a draft. */
function lineupsAround(today: Date): Record<string, DemoLineup> {
  const { slots } = season(today);
  const todayIso = toISO(today);
  const tomorrow = addDays(todayIso, 1);
  const out: Record<string, DemoLineup> = {};
  let draftGiven = false;
  const keys = Object.keys(slots)
    .filter((k) => slots[k].crews)
    .sort((a, b) => {
      const pa = parseSessionKey(a)!;
      const pb = parseSessionKey(b)!;
      return pa.date.getTime() - pb.date.getTime() || (pa.period === "AM" ? -1 : 1);
    });
  for (const k of keys) {
    const p = parseSessionKey(k)!;
    const iso = toISO(p.date);
    if (iso > tomorrow) {
      if (!draftGiven && iso < "2027-01-01") {
        out[k] = { boats: boatsFor(k, slots[k], false), status: "draft", announced: null };
        draftGiven = true;
      }
      continue;
    }
    // Finished: an earlier day, or today's morning after 10 and afternoon after 7.
    const done =
      iso < todayIso || (iso === todayIso && today.getHours() >= (p.period === "AM" ? 10 : 19));
    const boats = boatsFor(k, slots[k], done);
    out[k] = { boats, status: "published", announced: JSON.stringify(boats) };
  }
  return out;
}

/** The demo boats for one practice, an edit made in this tab first. */
export function demoLineup(dayKey: string): DemoLineup | null {
  const edited = readEdit<DemoLineup>(LINEUP_EDITS + dayKey);
  if (edited) return edited;
  return lineupsAround(new Date())[dayKey] ?? null;
}

/** Every practice in the season that has boats, with its status. */
export function demoLineupStatuses(): Record<string, "draft" | "published"> {
  const out: Record<string, "draft" | "published"> = {};
  for (const [k, v] of Object.entries(lineupsAround(new Date()))) out[k] = v.status;
  for (let i = 0; i < window.sessionStorage.length; i++) {
    const k = window.sessionStorage.key(i);
    if (!k?.startsWith(LINEUP_EDITS)) continue;
    const v = readEdit<DemoLineup>(k);
    if (v) out[k.slice(LINEUP_EDITS.length)] = v.status;
  }
  return out;
}

/** A lineup saved on the demo account: kept in this tab, never in the database. */
export function saveDemoLineup(
  dayKey: string,
  boats: Boat[],
  status: "draft" | "published",
  announced?: string | null,
) {
  const prev = demoLineup(dayKey);
  writeEdit(LINEUP_EDITS + dayKey, {
    boats,
    status,
    announced: announced === undefined ? (prev?.announced ?? null) : announced,
  });
}

/* ── What the rowers logged ──────────────────────────────────────────────
   The team's weekly figures and Full statistics are made of the rowers' own
   logs, and nobody logged these weeks for real. On the demo account each
   rower on the team has logged most of the season's sessions so far, the way
   a real team does (a few missed, distances a little different person to
   person). logStore adds them to what it reads, for every session a rower
   has no real log for; a demo log can't be changed or deleted. */
function minutesOf(text: string): number | null {
  const reps = text.match(/(\d+)\s*[x×]\s*(\d+)'/);
  if (reps) return Number(reps[1]) * Number(reps[2]);
  const one = text.match(/(\d+)'/);
  return one ? Number(one[1]) : null;
}
function metresOf(text: string): number | null {
  const reps = text.match(/(\d+)\s*[x×]\s*(\d+)\s*m\b/);
  if (reps) return Number(reps[1]) * Number(reps[2]);
  const k = text.match(/(\d+)k\b/);
  return k ? Number(k[1]) * 1000 : null;
}

export const DEMO_LOG_PREFIX = "demo-log-";

export function demoSquadLogs(athleteId: string, fromIso: string, toIso: string): LogEntry[] {
  const today = new Date();
  const todayIso = toISO(today);
  const { sessions, slots } = season(today);
  const out: LogEntry[] = [];
  for (const [key, s] of Object.entries(sessions)) {
    const p = parseSessionKey(key)!;
    const iso = toISO(p.date);
    if (iso < fromIso || iso > toIso || !isoInSeason(iso)) continue;
    const finished = iso < todayIso || (iso === todayIso && today.getHours() >= (p.period === "AM" ? 10 : 19));
    if (!finished || s.category === "off") continue;
    const r = rngFor(athleteId, key);
    if (r() > 0.86) continue; // not everybody logs everything
    const slot = slots[key];
    let minutes: number | null;
    let metres: number | null = null;
    if (s.category === "water") {
      minutes = Math.round((slot?.minutes ?? 60) + (r() - 0.5) * 6);
      metres = Math.round(((slot?.metres ?? 14000) + (r() - 0.5) * 1500) / 100) * 100;
    } else if (s.category === "erg") {
      const m = metresOf(s.description);
      const t = minutesOf(s.description);
      const split = 115 + r() * 12; // seconds per 500 m
      // A distance in the name is the piece ("4×2000m, 5' rest"); the minutes are rest.
      if (m != null) {
        metres = m;
        minutes = Math.round(((m / 500) * (split - 8)) / 60);
      } else {
        minutes = t ?? 60;
        metres = Math.round(((minutes * 60) / split) * 5) * 100;
      }
    } else {
      minutes = s.category === "weights" ? 50 + Math.round(r() * 15) : 45;
    }
    out.push({
      id: `${DEMO_LOG_PREFIX}${athleteId}-${key}`,
      logDate: iso,
      period: p.period,
      dayKey: key,
      source: "plan",
      title: s.description,
      category: s.category,
      minutes,
      metres,
      split: null,
      effort: s.intensity === "hard" ? 4 : s.intensity === "UT1" ? 3 : 2,
      note: "",
    });
  }
  return out.sort((a, b) => a.logDate.localeCompare(b.logDate) || (a.period === "AM" ? -1 : 1));
}

/* ── Who is not in a boat ────────────────────────────────────────────────
   The real days-out marks are for the real boats, so on the demo season's
   days the demo account reads its own: the sheet's usual ten or so names
   (Rx, the ergs, on their own, one injured, a cox in the launch), taken from
   the people that day's boats leave out. Marking someone out or back in on
   that account stays in the tab (availabilityStore). */
const OUT_EDITS = "demoSeasonOut:";
const OUT_REASONS: OutReason[] = ["RX", "ERG", "ERG", "RX", "OYO", "ERG", "INJ", "RX", "ERG", "OYO"];

export function demoOutOn(iso: string): Record<string, OutReason> {
  const out: Record<string, OutReason> = {};
  const date = parseDate(iso);
  const day = demoLineup(sessionKey(date, "AM")) ?? demoLineup(sessionKey(date, "PM"));
  if (day) {
    const seated = new Set<string>();
    for (const b of day.boats) {
      for (const s of b.seats) if (s.athleteId) seated.add(s.athleteId);
      if (b.coxId) seated.add(b.coxId);
    }
    const order = (id: string) => rngFor(id, `out-${iso}`)();
    const free = roster.filter((a) => !seated.has(a.id));
    const rowers = free.filter((a) => !a.cox).sort((a, b) => order(a.id) - order(b.id));
    rowers.slice(0, OUT_REASONS.length).forEach((a, i) => (out[a.id] = OUT_REASONS[i]));
    const cox = free.filter((a) => a.cox).sort((a, b) => order(a.id) - order(b.id))[0];
    if (cox) out[cox.id] = "LAUNCH";
  }
  const edits = readEdit<Record<string, OutReason | null>>(OUT_EDITS + iso) ?? {};
  for (const [id, reason] of Object.entries(edits)) {
    if (reason) out[id] = reason;
    else delete out[id];
  }
  return out;
}

/** Out (a reason) or back in (null) on the demo account: kept in this tab. */
export function saveDemoOut(athleteId: string, iso: string, reason: OutReason | null) {
  const edits = readEdit<Record<string, OutReason | null>>(OUT_EDITS + iso) ?? {};
  edits[athleteId] = reason;
  writeEdit(OUT_EDITS + iso, edits);
}
