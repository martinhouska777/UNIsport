/*
  THE FULL READING OF A TRAINING WINDOW — everything the big statistics screen
  puts under the graph.
  ---------------------------------------------------------------------------
  The graph answers ONE question at a time (metres, or hours, or consistency).
  This answers the rest of them, over the very same window, from the very same
  logs — so nothing on the screen can disagree with anything else on it.

  Four groups, IN THIS ORDER — how far, how long, how steady, and how you
  arrived at all of it:

    Distance    — the total, then the water and the erg it is made of, then
                  the average row
    Time        — how long you trained in total, in an average week, and per
                  day, then how long went on each thing: the water, the erg,
                  weights, a run, a bike
    Consistency — how steady, how many days, and, when a plan is up, what the
                  coach put up, what got done, what got missed and what was
                  done on top. It used to be called "Against the plan", which
                  made thirty sessions with two missed read like a charge sheet.
                  The days OUT (sick, injured, away) end this group: they are
                  the reason a thin window was thin, so they belong beside it.
    Recovery    — the daily check-in read back over the window (owner,
                  2026-09-19): how much you slept, how many nights were short,
                  how you felt, and what was sore most often. It goes LAST
                  because it is the only group that isn't made of training —
                  and it is absent entirely until there is a check-in in the
                  window, rather than printing four dashes at someone who has
                  never used it. NO single "readiness score": see checkIn.ts.

  CUT as useless to a rower, and not to be brought back: the longest streak,
  the average split, the best split (statistics about how FAST, when the
  question is how much), the session COUNT and the average session ("it doesn't
  tell us anything much"), and the best week.

  Everything comes back as DATA (a title and rows of label/value/caption), so
  the screen renders whatever this file decides to say and adding a number here
  adds it to the screen (rule 7). Distances and times are formatted on the way
  out, honouring the athlete's km/mi setting.
*/
import type { LogEntry } from "@/lib/varsity/logStore";
import { logKindKey, ownKindOf, type SessionMap } from "@/lib/varsity/coachPlan";
import { plannedMetres } from "@/lib/varsity/plannedDistance";
import { formatDistance, formatDuration, type Units } from "@/lib/varsity/units";
import { rowingCategories, logCategoryColor, logCategoryLabel } from "@/lib/varsity/athleteProfile";
import { consistencyOf, expectedDays, planSlots, trainedDays, type Span } from "@/lib/varsity/athleteStats";
import { dayOutReasons, dayOutName, countDaysOut, type DaysOut } from "@/lib/varsity/daysOut";
import { recoverySummary, scoreQuestions, type CheckIns } from "@/lib/varsity/checkIn";
import { GAP } from "@/lib/gap";

/* A number on the screen. `tone` is the only styling this file decides, and it
   decides it as a word — the screen maps it to a theme token (rule 1). */
export type StatTone = "text" | "success" | "warn" | "muted";
export type StatCell = { key: string; label: string; value: string; tone?: StatTone };
export type StatGroup = { key: string; title: string; cells: StatCell[] };

const asDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
const dash = "—";

/* A rest day is a note that nothing happened, so it is never a session. */
const isTraining = (l: LogEntry) => l.category !== "off";
const isRowed = (l: LogEntry) => rowingCategories.has(l.category ?? "");

/**
 * WHAT THE COACH PUT UP INSIDE THE WINDOW, and what became of it.
 *
 * A planned session is one slot on the coach's plan (day + AM/PM). It counts as
 * done when the athlete logged against that slot — which is exactly what the
 * calendar's tick means, so the two screens can never disagree. Rest slots are
 * not sessions and are left out of all four numbers.
 *
 * NOTHING THAT HASN'T HAPPENED YET IS COUNTED. A window nearly always runs to
 * the end of the current fortnight, so the sessions still to come sat in
 * "planned" and, not being logged, in "missed" — an athlete on a perfect
 * fortnight opened Statistics on Monday and was told they had missed nine
 * (audit, 2026-09-19). A slot only counts once it is behind us: any day before
 * today, plus today's own slots the moment they are logged, so training this
 * morning still shows up immediately.
 */
function planCounts(logs: LogEntry[], plan: SessionMap, span: Span) {
  /* The slots themselves come from planSlots (athleteStats.ts) — the same
     count the Consistency percentage is made of, so "Missed 0" and anything
     under 100% can never sit side by side again (audit, 2026-09-27). */
  const slots = planSlots(logs, plan, span);
  const planned = slots.keys;
  /* Only the slots that ASKED FOR A DISTANCE, and how far each asked for. */
  const asked: Record<string, number> = {};
  for (const key of planned) {
    const want = plannedMetres(plan[key]);
    if (want) asked[key] = want;
  }

  const done = slots.done;
  const extra = logs.filter((l) => isTraining(l) && !l.dayKey).length;

  /*
    HOW FAR WAS ASKED FOR, AND HOW FAR WAS ROWED AGAINST IT (owner,
    2026-09-22: "you prescribed 100 km and some person actually rode 110").
    ONLY the slots that named a distance are in either number, on both
    sides of the comparison: an erg session written in minutes asks for no
    kilometres, so the kilometres logged against it would inflate what was
    done over a total that never included it. A session missed altogether
    still counts everything it asked for, against nothing — which is what
    makes the difference read true.
  */
  const rowedBy: Record<string, number> = {};
  for (const l of logs) {
    if (!l.dayKey || !isTraining(l) || !isRowed(l)) continue;
    rowedBy[l.dayKey] = (rowedBy[l.dayKey] ?? 0) + (l.metres ?? 0);
  }
  const askedKeys = Object.keys(asked);

  return {
    planned: planned.length,
    done,
    missed: Math.max(0, planned.length - done),
    extra,
    plannedMetres: sum(askedKeys.map((k) => asked[k])),
    doneMetres: sum(askedKeys.map((k) => rowedBy[k] ?? 0)),
  };
}

/**
 * THE WINDOW CUT INTO WEEKS, from its first day, as minutes trained in each
 * and how many days each one actually has.
 *
 * The LAST chunk is short whenever the window ends mid-week — a week-by-week
 * window ends TODAY, so on a Tuesday its last week is two days long. It is
 * kept with its real length so an average can divide by the days that have
 * happened, not by seven (audit, 2026-09-27: "per-week averages read about
 * 20% low early in the week").
 */
function weekMinutes(logs: LogEntry[], span: Span): { minutes: number; days: number }[] {
  const end = asDate(span.endIso);
  const out: { minutes: number; days: number }[] = [];
  for (const d = asDate(span.startIso); d <= end; d.setDate(d.getDate() + 7)) {
    const from = toIso(d);
    const stop = new Date(d);
    stop.setDate(stop.getDate() + 6);
    const last = stop > end ? end : stop;
    const to = toIso(last);
    out.push({
      minutes: sum(logs.filter((l) => l.logDate >= from && l.logDate <= to).map((l) => l.minutes ?? 0)),
      days: Math.round((last.getTime() - d.getTime()) / 86_400_000) + 1,
    });
  }
  return out;
}

/* The kinds of training that get their own "time on" cell, boat first. */
// Core, Stretching and Physical therapy are kinds of their own, never Weights.
const TIME_CATEGORIES = ["water", "erg", "weights", "core", "stretch", "run", "bike", "other", "pt"] as const;
const TIME_LABEL: Record<(typeof TIME_CATEGORIES)[number], string> = {
  water: "Time on water",
  erg: "Time on erg",
  weights: "Weights",
  core: "Core",
  stretch: "Stretching",
  run: "Run",
  bike: "Bike",
  other: "Other",
  pt: "Physical therapy",
};

/**
 * Everything the big screen shows under the graph, for one window.
 * `plan` may be empty — a squad with no plan up simply loses that one group
 * rather than showing four zeroes and calling them missed sessions.
 */
export function rowingReport(
  logs: LogEntry[],
  plan: SessionMap,
  span: Span,
  units: Units,
  /** The days marked out, so a missed session can say why. */
  daysOut: DaysOut = {},
  /** The daily check-ins, which become the Recovery group. Empty = no group. */
  checkIns: CheckIns = {},
): StatGroup[] {
  const training = logs.filter(isTraining);
  const rowed = training.filter(isRowed);

  const metres = sum(rowed.map((l) => l.metres ?? 0));
  const water = sum(rowed.filter((l) => l.category === "water").map((l) => l.metres ?? 0));
  const erg = sum(rowed.filter((l) => l.category === "erg").map((l) => l.metres ?? 0));
  // The average row: over the rowing sessions that logged a distance.
  const measured = rowed.filter((l) => (l.metres ?? 0) > 0);

  const minutes = sum(training.map((l) => l.minutes ?? 0));

  const expected = expectedDays(span);
  const trained = trainedDays(training);
  const days = Math.min(trained, expected);
  /* The plan's own count when there is a plan over the window — the same one
     Planned / Done / Missed below are made of (athleteStats → consistencyOf). */
  const consistency = consistencyOf(training, span, plan);

  const counts = planCounts(logs, plan, span);
  const hasPlan = counts.planned > 0 || counts.extra > 0;

  /*
    HOW MUCH IN A WEEK. The total says how much the window held; this says what
    a week of it actually looks like. It starts at the first week with anything
    in it — the empty weeks before someone joined the squad would only halve a
    number they earned. A window that IS one week has nothing to average, so it
    doesn't say it.

    "Best week" was here too and was cut the same day: the biggest number you
    ever put up is a trophy, not a reading, and it doesn't change with the
    window you are looking at the way everything beside it does.
  */
  const spanDays =
    Math.round((asDate(span.endIso).getTime() - asDate(span.startIso).getTime()) / 86_400_000) + 1;
  const weeks = spanDays > 7 ? weekMinutes(training, span) : [];
  const firstWeek = weeks.findIndex((w) => w.minutes > 0);
  const countedWeeks = firstWeek < 0 ? [] : weeks.slice(firstWeek);
  /* Divided by the WEEKS THAT HAVE HAPPENED — the days counted, over seven —
     so an unfinished last week counts for the part of it that is behind us.
     Never less than one week: two days are not stretched into a week. */
  const countedDays = sum(countedWeeks.map((w) => w.days));
  const weekCells: StatCell[] = countedWeeks.length
    ? [
        {
          key: "avgWeek",
          label: "Avg week",
          value: formatDuration(
            Math.round(sum(countedWeeks.map((w) => w.minutes)) / Math.max(1, countedDays / 7)),
          ),
        },
      ]
    : [];

  /*
    THE DAYS THAT WEREN'T TRAINING AT ALL — sick, injured, away, or missed for
    a reason not given — sit with the consistency they explain (owner,
    2026-09-13), next to the missed and extra sessions, rather than at the
    bottom of the training mix. They are counted in DAYS, and say so, because
    everything else in that group is counted in sessions.
  */
  const outCounts = countDaysOut(daysOut, span.startIso, span.endIso);
  const outCells: StatCell[] = dayOutReasons
    .filter((r) => outCounts[r.key] > 0)
    .map((r) => ({
      key: `out-${r.key}`,
      label: dayOutName(r.key),
      value: `${outCounts[r.key]} day${outCounts[r.key] === 1 ? "" : "s"}`,
      tone: "muted" as StatTone,
    }));

  /*
    TIME ON EACH THING — one cell per kind of training that actually has time
    logged in the window, in a fixed order (the boat first), so a squad that
    never bikes never sees an empty "Bike" cell.
  */
  const timeOn = TIME_CATEGORIES.map((cat) => ({
    cat,
    // Weights without Core and Stretching, which are kinds of their own.
    minutes: sum(training.filter((l) => logKindKey(l) === cat).map((l) => l.minutes ?? 0)),
  })).filter((c) => c.minutes > 0);

  /*
    THE PLAN'S NUMBERS ONLY WHEN THERE IS A PLAN in this window. With none up,
    "0 planned · 0 missed" is not a fact about the athlete, and "missed" is far
    too heavy a word to print by accident.
  */
  const planCells: StatCell[] = hasPlan
    ? [
        { key: "planned", label: "Planned", value: `${counts.planned}` },
        {
          key: "done",
          label: "Done",
          value: `${counts.done}`,
          tone: counts.planned && counts.done === counts.planned ? "success" : "text",
        },
        { key: "missed", label: "Missed", value: `${counts.missed}`, tone: counts.missed ? "warn" : "muted" },
        { key: "extra", label: "Extra", value: `${counts.extra}`, tone: counts.extra ? "success" : "muted" },
      ]
    : [];

  /*
    AND THE SAME THING IN KILOMETRES: what the plan asked for over this
    window, and what was actually rowed against it. Only when the plan
    named a distance at all — a fortnight of erg minutes says nothing about
    kilometres, and two zeroes would read as a failing.
  */
  if (counts.plannedMetres > 0) {
    planCells.push(
      {
        key: "plannedDistance",
        label: "Distance planned",
        value: formatDistance(counts.plannedMetres, units.distance),
      },
      {
        key: "doneDistance",
        label: "Distance done",
        value: formatDistance(counts.doneMetres, units.distance),
        tone: counts.doneMetres >= counts.plannedMetres ? "success" : "warn",
      },
    );
  }

  /*
    DISTANCE FIRST, then TIME, then CONSISTENCY (owner, 2026-09-13). The big
    three tiles that used to sit above these are gone, so the first group is
    now the top of the screen's reading and it should be the one a rower looks
    for: how far. Consistency is the judgement, and a judgement goes last.

    The cells are ordered to be READ IN A TWO-WIDE GRID: distance is
    "total rowed | on the water" over "on the erg | avg row", so the two that
    add up to the total sit next to each other.
  */
  /*
    RECOVERY — the check-ins in this window, counted plainly.

    "Avg sleep" is over the days that answered it, not over the window: eight
    hours on the three nights you answered is not seven hours a night across
    the month, and saying so would be a lie the graph can't see. "Answered"
    says how many days are behind the numbers, so a window with two check-ins
    in it cannot read like a habit.
  */
  const rec = recoverySummary(checkIns, span.startIso, span.endIso);
  const recoveryGroup: StatGroup[] = rec.days
    ? [
        {
          key: "recovery",
          title: "Recovery",
          cells: [
            {
              key: "sleep",
              label: "Avg sleep",
              value: rec.avgSleep === null ? dash : `${rec.avgSleep.toFixed(1)}h`,
            },
            {
              key: "short",
              label: "Nights under 7h",
              value: `${rec.shortNights}`,
              tone: rec.shortNights ? "warn" : "muted",
            },
            /*
              OUT OF TEN, AND SAID SO. "6.2" on its own is a number with no
              scale attached; "6.2 / 10" is the answer the athlete gave, in the
              units they gave it in. Seven and over is the end of the scale
              worth noticing, so it is the one that changes colour.
            */
            ...scoreQuestions.map((q) => {
              const v = q.key === "tired" ? rec.avgTired : rec.avgSore;
              return {
                key: q.key,
                label: `Avg ${q.label.toLowerCase()}`,
                value: v === null ? dash : `${v.toFixed(1)} / 10`,
                tone: (v !== null && v >= 7 ? "warn" : "text") as StatTone,
              };
            }),
            {
              key: "days",
              label: "Days answered",
              value: `${rec.days}`,
              tone: "muted",
            },
          ],
        },
      ]
    : [];

  return [
    {
      key: "distance",
      title: "Distance",
      cells: [
        {
          key: "total",
          label: "Total rowed",
          value: metres ? formatDistance(metres, units.distance) : dash,
        },
        {
          key: "water",
          label: "On the water",
          value: water ? formatDistance(water, units.distance) : dash,
        },
        {
          key: "erg",
          label: "On the erg",
          value: erg ? formatDistance(erg, units.distance) : dash,
        },
        {
          key: "avg",
          label: "Avg row",
          value: measured.length ? formatDistance(metres / measured.length, units.distance) : dash,
        },
      ],
    },
    {
      key: "time",
      title: "Time",
      cells: [
        {
          key: "total",
          label: "Time trained",
          value: minutes ? formatDuration(Math.round(minutes)) : dash,
        },
        ...weekCells,
        {
          // Per day actually trained, so a sick week does not shrink it.
          key: "perDay",
          label: "Avg per day",
          value: minutes && trained ? formatDuration(Math.round(minutes / trained)) : dash,
        },
        ...timeOn.map((c) => ({
          key: `on-${c.cat}`,
          label: TIME_LABEL[c.cat],
          value: formatDuration(Math.round(c.minutes)),
        })),
      ],
    },
    {
      key: "consistency",
      title: "Consistency",
      cells: [
        {
          key: "consistency",
          label: "Consistency",
          value: consistency == null ? dash : `${consistency}%`,
          tone:
            consistency == null
              ? "muted"
              : consistency >= 80
                ? "success"
                : consistency >= 50
                  ? "text"
                  : "warn",
        },
        { key: "days", label: "Days trained", value: `${days}` },
        ...planCells,
        ...outCells,
      ],
    },
    ...recoveryGroup,
  ];
}

/*
  THE GROUP THE GRAPH IS ABOUT COMES FIRST (owner, 2026-09-22).

    "When I click Recovery, it didn't show me - the Recovery showed me what I
     did that day, like training. When there is Recovery on top, I want the
     Recovery part to be on top, so the screen changes based on what you are
     on, like metres, time, trained."

  The groups below the graph were in one fixed order - Distance, Time,
  Consistency, then Recovery last - whatever the graph was drawing. So picking
  Recovery drew three curves and then, underneath them, four cells of
  kilometres: you had to scroll past everything you had NOT asked about to
  reach the averages for the thing you had. Now the chosen measure's own group
  is lifted to the top and the rest keep their order behind it, so the answer
  is always the first thing under the picture of it.

  IT WORKS BECAUSE THE KEYS MATCH: every measure in `statMetrics` is named for
  the group it belongs to (distance, time, consistency, recovery). Keep it that
  way - a new measure whose key is a new group's key needs no code here.
*/
export function groupsForMeasure(groups: StatGroup[], measure: string): StatGroup[] {
  const i = groups.findIndex((g) => g.key === measure);
  if (i <= 0) return groups;
  return [groups[i], ...groups.slice(0, i), ...groups.slice(i + 1)];
}

/** Whether a window has anything in it at all — the screen's empty state. */
export const reportIsEmpty = (logs: LogEntry[]) => logs.filter(isTraining).length === 0;

/* ── One bucket, read out loud ──────────────────────────────────────────────
   What the big screen prints under the graph when a column is tapped: what
   that day (or that week) actually was. */

export type BucketDetail = {
  sessions: number;
  metres: number;
  minutes: number;
  /*
    One line per logged session, in the order they were done: its colour, its
    name, and how long + how far (owner, 2026-09-13). No split, no AM/PM and no
    "extra" — on a day you tapped you want how long you were on the erg and how
    much you rowed, not the pace.
  */
  rows: { key: string; title: string; sub: string; color: string }[];
  /*
    THE SAME SESSIONS ADDED UP BY WHAT THEY WERE — water, erg, weights, run…
    For a stretch longer than a day (a week column, a dragged selection) a list
    of every session is noise (owner, 2026-09-13: "it doesn't make sense to put
    all the sessions under it"); what you want is how much you rowed and how
    long you were in the gym. One line per category, biggest first.
  */
  byCategory: { key: string; label: string; color: string; sessions: number; metres: number; minutes: number }[];
};

export function bucketDetail(logs: LogEntry[], units: Units): BucketDetail {
  const training = logs.filter(isTraining);
  const rows = training.map((l) => {
    const bits: string[] = [];
    if ((l.minutes ?? 0) > 0) bits.push(formatDuration(Math.round(l.minutes!)));
    if ((l.metres ?? 0) > 0) bits.push(formatDistance(l.metres!, units.distance));
    return {
      key: l.id,
      title: l.title || (l.category ?? "Session"),
      sub: bits.join(GAP),
      color: ownKindOf(l)?.color ?? logCategoryColor[l.category && logCategoryColor[l.category] ? l.category : "other"],
    };
  });
  // Core and Stretching are kinds of their own, never part of Weights.
  const cats = new Map<string, LogEntry[]>();
  for (const l of training) {
    const own = logKindKey(l);
    const key = own === "core" || own === "stretch" || (l.category && logCategoryLabel[l.category]) ? own : "other";
    cats.set(key, [...(cats.get(key) ?? []), l]);
  }
  const byCategory = [...cats.entries()]
    .map(([key, ls]) => ({
      key,
      label: ownKindOf(ls[0])?.label ?? logCategoryLabel[key],
      color: ownKindOf(ls[0])?.color ?? logCategoryColor[key],
      sessions: ls.length,
      metres: sum(ls.map((l) => l.metres ?? 0)),
      minutes: sum(ls.map((l) => l.minutes ?? 0)),
    }))
    // Most time first (count when nothing was timed); Other always last.
    .sort((a, b) =>
      a.key === "other" ? 1 : b.key === "other" ? -1 : b.minutes - a.minutes || b.sessions - a.sessions,
    );
  return {
    sessions: training.length,
    metres: sum(training.filter(isRowed).map((l) => l.metres ?? 0)),
    minutes: sum(training.map((l) => l.minutes ?? 0)),
    rows,
    byCategory,
  };
}
