/*
  ATHLETE HOME — derive the Home screen from the coach's PUBLISHED plan and the
  athlete's OWN log.
  ------------------------------------------------------------------------
  Given the shared plan (blocks + sessions) and the athlete's logs for the
  block, build the data the Home screen renders: the greeting (block + week-of),
  the race countdown, every week's strip, and the day's AM/PM sessions — each
  one knowing whether it has been LOGGED. Athletes only ever see the current
  week of a PUBLISHED block — never the whole block ahead (per the spec).

  Why the log is in here at all: Home used to paint every session "upcoming"
  forever, because it never looked at what the athlete had done. So this
  morning's erg still said UPCOMING at nine at night, and nothing on the screen
  led to the Log. Now a session card is a fact about the day — planned, done,
  or missed — and the Log is one tap from it.
*/
import {
  buildWeeks,
  categoryMeta,
  intensityMeta,
  ownKindOf,
  parseDate,
  parseSessionKey,
  sessionKey,
  sessionLabel,
  sessionPieces,
  toISO,
  periods,
  type Category,
  type Intensity,
  type Period,
  type Session,
  type SessionMap,
  type Block,
} from "./coachPlan";
import type {
  HomeData,
  SessionKind,
  SessionStatus,
  LoggedSummary,
  WeekView,
  DaySession,
  TodaySession,
  Lineup,
} from "./home";
import type { Plan } from "./planStore";
import type { LogEntry } from "./logStore";
import { loggedLine } from "./loggedLine";

// Plan category/intensity → the Home screen's color "kind". Exported because the
// Calendar tab colours a LOGGED session by the plan session it came from, so
// that the same practice is the same colour on both screens.
export function kindOf(s: Session): SessionKind {
  switch (s.category) {
    case "off":
      return "off";
    case "weights":
      return "weights";
    case "flex":
      // A flex day the coach's sheet colours by zone ("75' erg, 90' bike,
      // 60' run" in green) keeps that colour; one without a zone stays grey.
      if (!s.intensity) return "flex";
      return s.intensity === "hard" ? "hard" : s.intensity === "UT1" ? "ut1" : "ut2";
    default: // water / erg
      // All three of the coach's intensities are their own colour. UT1 used to
      // be painted as UT2, which made a month of rate work look like a month of
      // steady state.
      if (s.intensity === "hard") return "hard";
      if (s.intensity === "UT1") return "ut1";
      return "ut2";
  }
}

/*
  A LOGGED SESSION'S COLOUR KIND (owner, 2026-12-05: "bike is grey it should be
  green if its ut 2"). The plan's session when it came from one; otherwise the
  zone it was logged at (UT2 green, UT1 yellow, Hard red); otherwise weights,
  flex and off by their category. Null when there is nothing to read: the
  caller falls back to the category's own colour.
*/
export function logKindOf(
  l: { category: string | null; intensity?: string | null; wpActivity?: string | null },
  planned?: Session,
): SessionKind | null {
  // Core and Stretching have colours of their own (coachPlan → logKindMeta).
  if (ownKindOf(l) && (!planned || planned.category === "flex")) return null;
  if (planned) return kindOf(planned);
  if (l.intensity === "hard") return "hard";
  if (l.intensity === "UT1") return "ut1";
  if (l.intensity === "UT2") return "ut2";
  if (l.category === "weights" || l.category === "flex" || l.category === "off") return l.category;
  return null;
}

// Category fallback label, used when the coach didn't type a description.
function categoryLabel(s: Session): string {
  if (s.category === "off") return "OFF";
  if (s.category === "weights") return "Weights";
  if (s.category === "flex") return "Flex";
  const cat = s.category === "water" ? "water" : "erg";
  return s.intensity ? `${s.intensity} ${cat}` : cat;
}

/*
  THE SHORT OF A SESSION, for a week-strip cell under its name (owner,
  2026-09-16). The colour already says the intensity, so the words say the
  work:
    UT2      → just the kilometres ("14k"); with none written, "UT2".
    UT1/Hard → the pieces, as the coach wrote them ("8×500m", "30' r20") — up
               to the first comma, so "8×500m, 1:30 rest" prints "8×500m".
  With nothing written, the intensity word stands in. A session with no
  intensity prints its minutes ("45 min"); Weights and Off print nothing —
  "Weights" alone is the whole story.
*/
export function shortTag(s: Session): string {
  const d = s.description;
  // Only a distance that LEADS ("14k steady"): "3×5' at r30, 2k+2" is a piece, not the outing.
  const km = d.match(/^\s*(\d+(?:[.,]\d+)?)\s*km?\b/i);
  const min = d.match(/(\d+)\s*(?:'|min)/i);
  if (s.intensity) {
    const word = intensityMeta[s.intensity as Intensity]?.label ?? s.intensity;
    // "3×25'" is not 25 minutes, so a UT2 with no distance just says UT2.
    if (s.intensity === "UT2") return km ? `${km[1]}k` : word;
    return sessionPieces(s) || word;
  }
  if (s.category === "weights" || s.category === "off") return "";
  if (km) return `${km[1]}k`;
  return min ? `${min[1]} min` : "";
}

// What shows in a calendar cell: the coach's actual workout ("3×25' UT2") when
// there is one, otherwise the category name. Exported so the Calendar tab
// prints a planned day the way the coach wrote it.
export function cellLabel(s: Session): string {
  return s.description.trim() || categoryLabel(s);
}

/*
  ONE MONTH OF THE PLAN, for the Calendar tab — every day of a PUBLISHED block
  that falls in the month, with its prescribed sessions. The same gate as Home
  and the Log tab (published blocks only), so the calendar never shows a draft
  the coach has not sent. Keyed by ISO date; a day with nothing prescribed is
  simply absent.
*/
export type PlannedSession = {
  period: Period;
  dayKey: string;
  session: Session;
  label: string; // the cell text (cellLabel)
  kind: SessionKind;
};
export function prescribedForMonth(plan: Plan, year: number, month: number): Record<string, PlannedSession[]> {
  const out: Record<string, PlannedSession[]> = {};
  const first = toISO(new Date(year, month, 1));
  const last = toISO(new Date(year, month + 1, 0));
  for (const block of plan.blocks) {
    if (block.status !== "published") continue;
    // A block's days, only the ones inside its own dates and this month —
    // buildWeeks pads to whole Mon–Sun weeks, and the padding is not the plan.
    if (block.end < first || block.start > last) continue;
    for (const wk of buildWeeks(block)) {
      for (const d of wk.days) {
        const iso = toISO(d.date);
        if (iso < first || iso > last || iso < block.start || iso > block.end) continue;
        const sessions = periods.flatMap((p) => {
          const dayKey = sessionKey(d.date, p);
          const s = plan.sessions[dayKey];
          return s ? [{ period: p, dayKey, session: s, label: cellLabel(s), kind: kindOf(s) }] : [];
        });
        if (sessions.length) out[iso] = sessions;
      }
    }
  }
  return out;
}

/*
  ONLY THE SESSIONS THE SQUAD HAS ACTUALLY BEEN TOLD ABOUT — every session that
  falls inside a PUBLISHED block, keyed exactly as plan.sessions is.

  A draft block is the coach thinking out loud: nobody can see it on Home, the
  Log tab or the calendar. Statistics counted it anyway, so a fortnight the
  coach was still sketching turned up on the athlete's own screen as sessions
  they had "missed" (audit, 2026-09-19).
*/
export function publishedSessions(plan: Plan): SessionMap {
  const out: SessionMap = {};
  for (const [key, session] of Object.entries(plan.sessions)) {
    const parsed = parseSessionKey(key);
    if (!parsed) continue;
    const iso = toISO(parsed.date);
    const told = plan.blocks.some(
      (b) => b.status === "published" && iso >= b.start && iso <= b.end,
    );
    if (told) out[key] = session;
  }
  return out;
}

/** The last day of the last published block — how far ahead a calendar can page. Null: nothing published. */
export function planEndIso(plan: Plan): string | null {
  let end: string | null = null;
  for (const b of plan.blocks) {
    if (b.status === "published" && (end === null || b.end > end)) end = b.end;
  }
  return end;
}

// Pick the published block to show today + which week within it is current.
function pickActive(blocks: Block[], today: Date) {
  const published = blocks
    .filter((b) => b.status === "published")
    .sort((a, b) => a.start.localeCompare(b.start));
  for (const block of published) {
    const weeks = buildWeeks(block, today);
    let weekIdx = weeks.findIndex((w) => w.days.some((d) => d.today));
    if (weekIdx === -1) {
      // Not in any week: if the block hasn't started yet, preview week 1;
      // if it's already finished, move on to the next published block.
      if (today < parseDate(block.start)) weekIdx = 0;
      else continue;
    }
    return { block, weeks, weekIdx };
  }
  return null;
}

/*
  THE DATES THE LOG IS NEEDED FOR: the active block's first day up to today.
  Home fetches the athlete's logs for this span in one go, so every card on
  every day of the block can say whether it was done. Null when there is no
  published block, in which case there is nothing to ask the log about.
*/
export function logSpanFor(plan: Plan, today = new Date()): { from: string; to: string } | null {
  const active = pickActive(plan.blocks, today);
  if (!active) return null;
  const first = active.weeks[0].days[0].date;
  const from = toISO(first < today ? first : today);
  return { from, to: toISO(today) };
}

// A day's PRESCRIBED sessions (for the Log tab) — the same published-block gate
// as Home, so athletes log exactly what they're shown. Works for any day (today
// or a recent one). Empty when the day isn't in a published block or has none.
export function prescribedForDay(
  plan: Plan,
  day = new Date(),
): { period: Period; dayKey: string; session: Session }[] {
  const active = pickActive(plan.blocks, day);
  if (!active) return [];
  const cell = active.weeks[active.weekIdx].days.find((d) => d.today);
  if (!cell) return [];
  return periods.flatMap((p) => {
    const dayKey = sessionKey(cell.date, p);
    const s = plan.sessions[dayKey];
    return s ? [{ period: p, dayKey, session: s }] : [];
  });
}

/*
  WHERE A SESSION STANDS. A plan log is stored against its slot (`dayKey`), so
  "done" is a lookup. "Missed" is only ever said about a day that has GONE —
  today's unlogged session is still ahead of you, or you simply haven't got to
  your phone yet, and neither deserves a red word.
*/
function statusOf(
  dayKey: string,
  iso: string,
  todayIso: string,
  logsByKey: Record<string, LogEntry>,
  category?: string,
): { status: SessionStatus; log?: LoggedSummary } {
  // A rest day is nothing to miss and nothing to log: it used to turn red
  // ("MISSED") the day after, and grow a Log button on the day.
  if (category === "off") return { status: "upcoming" };
  const entry = logsByKey[dayKey];
  if (entry) {
    // What was done, never how it felt: "72 min · 16,000 m" (loggedLine.ts).
    return { status: "done", log: { summary: loggedLine(entry) } };
  }
  return { status: iso < todayIso ? "missed" : "upcoming" };
}

/* The chip on a session card: its clock ("7:00 AM"), which already says the
   half of the day. The bare "AM" / "PM" only when there is no clock, or the
   clock doesn't say it. "AM 7:00 AM" said it twice (2026-10-18). */
function periodChip(period: string, clock: string | undefined): string {
  const c = clock?.trim();
  if (!c) return period;
  return /(AM|PM)$/i.test(c) ? c : `${period} ${c}`;
}

/*
  A day-strip session, drawn as a full session card.

  The Home screen shows ANY day in the place today's sessions sit, and it must
  look the same whichever day that is — a second, smaller design for "some
  other Wednesday" is how the screen used to feel wrong. The week strip already
  carries every day's workout AND its status, so this is a rename of fields
  rather than a second trip to the plan or the log.
*/
export function daySessionToCard(s: DaySession, iso: string): TodaySession {
  return {
    period: periodChip(s.time, s.clock),
    // "ALL" is a whole-day entry and belongs to neither half; it can't own a
    // boat, so it falls to AM rather than inventing a third period.
    periodKey: s.time === "PM" ? "PM" : "AM",
    dayKey: s.dayKey,
    iso,
    location: s.location ?? "",
    status: s.status,
    log: s.log,
    kind: s.kind,
    title: s.label,
    detail: s.type ?? "",
    coachNote: s.note ? { coach: "COACH", text: s.note } : undefined,
    info: s.info,
  };
}

/*
  NO PLAN PUBLISHED: the same Home with nothing in it, one empty Mon-Sun week
  around today, instead of a "No plan published yet" message (owner,
  2026-12-05: "instead of no plan published do everything there should be just
  empty").
*/
export function emptyAthleteHome(today = new Date()): HomeData {
  const todayIso = toISO(today);
  const mon = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const days: WeekView["days"] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    const iso = toISO(d);
    return {
      letter: d.toLocaleDateString("en-US", { weekday: "short" })[0],
      num: d.getDate(),
      iso,
      dateLabel: `${d.toLocaleDateString("en-US", { weekday: "short" })}, ${d.toLocaleDateString("en-US", { month: "short" })} ${d.getDate()}`,
      today: iso === todayIso || undefined,
      sessions: [],
    };
  });
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const m = (d: Date) => d.toLocaleDateString("en-US", { month: "short" });
  const label =
    mon.getMonth() === sun.getMonth()
      ? `${m(mon)} ${mon.getDate()} – ${sun.getDate()}`
      : `${m(mon)} ${mon.getDate()} – ${m(sun)} ${sun.getDate()}`;
  return {
    greeting: { date: "", name: "", block: "", week: "" },
    race: null,
    weeks: [{ label, days }],
    weekIndex: 0,
    today: [],
    lineups: [],
  };
}

export function buildAthleteHome(
  plan: Plan,
  firstName: string,
  lineups: Lineup[],
  today = new Date(),
  logs: LogEntry[] = [],
): HomeData | null {
  const active = pickActive(plan.blocks, today);
  if (!active) return null;
  const { block, weeks, weekIdx } = active;
  const weekRow = weeks[weekIdx];
  const todayIso = toISO(today);

  // The athlete's plan logs, by the slot they were logged against. Extra
  // training has no slot and is the Log tab's business, not a card's.
  const logsByKey: Record<string, LogEntry> = {};
  for (const l of logs) if (l.source === "plan" && l.dayKey) logsByKey[l.dayKey] = l;

  const dateLabel =
    today.toLocaleDateString("en-US", { weekday: "long" }) +
    ", " +
    today.toLocaleDateString("en-US", { month: "long", day: "numeric" });

  /*
    Every week of EVERY published block, in order, so the strip and the month
    can page from one block into the next. It used to be the weeks of the block
    holding today only, so on the fall block's last day the winter weeks after
    it were not on Home at all (owner, 2026-12-06: "i dont see it").
    shownIdx (0-based) is the week containing today.
  */
  const seen = new Set<string>();
  const allWeeks = plan.blocks
    .filter((b) => b.status === "published")
    .sort((a, b) => a.start.localeCompare(b.start))
    .flatMap((b) => buildWeeks(b, today))
    .filter((wk) => {
      const k = toISO(wk.days[0].date);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  const shownIdx = Math.max(
    0,
    allWeeks.findIndex((wk) => toISO(wk.days[0].date) === toISO(weekRow.days[0].date)),
  );
  const weekViews: WeekView[] = allWeeks.map((wk) => ({
    label: wk.rangeLabel,
    days: wk.days.map((d) => {
      const iso = toISO(d.date);
      return {
        letter: d.weekday[0],
        num: d.dayNum,
        iso,
        dateLabel: `${d.weekday}, ${d.month} ${d.dayNum}`,
        today: d.today || undefined,
        sessions: periods.flatMap((p) => {
          const dayKey = sessionKey(d.date, p);
          const s = plan.sessions[dayKey];
          if (!s) return [];
          return [
            {
              time: p,
              clock: s.time,
              location: s.location,
              label: cellLabel(s),
              // A sport's own type ("Pool") has no entry and is its own name.
              name: categoryMeta[s.category as Category]?.label ?? s.category,
              detail: s.description.trim() || undefined,
              short: shortTag(s),
              type: sessionLabel(s),
              kind: kindOf(s),
              note: s.note || undefined,
              info: s.info || undefined,
              dayKey,
              ...statusOf(dayKey, iso, todayIso, logsByKey, s.category),
            },
          ];
        }),
      };
    }),
  }));

  // Today's AM/PM sessions (empty if today isn't inside this week — e.g. a block
  // that hasn't started yet, where we preview week 1).
  const todayCell = weekRow.days.find((d) => d.today);
  const todaySessions: TodaySession[] = todayCell
    ? periods.flatMap((p) => {
        const dayKey = sessionKey(todayCell.date, p);
        const s = plan.sessions[dayKey];
        if (!s) return [];
        const label = sessionLabel(s);
        const desc = s.description.trim();
        return [
          {
            period: periodChip(p, s.time),
            periodKey: p,
            dayKey,
            iso: todayIso,
            location: s.location ?? "",
            ...statusOf(dayKey, todayIso, todayIso, logsByKey, s.category),
            kind: kindOf(s),
            // Just the workout when the coach wrote one — no "Water · UT1" line
            // under it; the card's colour already says the kind (owner,
            // 2026-09-16).
            title: desc || label,
            detail: "",
            coachNote: s.note ? { coach: "COACH", text: s.note } : undefined,
            info: s.info || undefined,
          },
        ];
      })
    : [];

  // Signed days until the race: negative once it's in the past. We use the raw
  // sign here (not daysToRace, which clamps at 0) so a finished race can vanish.
  const raceDaysLeft =
    block.raceName && block.raceDate
      ? Math.round(
          (parseDate(block.raceDate).getTime() -
            new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) /
            864e5,
        )
      : null;

  // Race over (yesterday or earlier) → no countdown at all.
  const race =
    raceDaysLeft !== null && raceDaysLeft >= 0
      ? {
          name: block.raceName!,
          location: block.raceDate
            ? parseDate(block.raceDate).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
              })
            : "",
          big: raceDaysLeft === 0 ? "Today" : raceDaysLeft === 1 ? "Tomorrow" : String(raceDaysLeft),
          small: raceDaysLeft > 1 ? "Days" : undefined,
        }
      : null;

  return {
    greeting: {
      date: dateLabel,
      name: firstName,
      block: block.name.toUpperCase(),
      week: `Week ${weekRow.index} of ${weeks.length}`,
    },
    race,
    weeks: weekViews,
    weekIndex: shownIdx,
    today: todaySessions,
    lineups, // today's published boats (empty if none posted)
  };
}
