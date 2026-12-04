"use client";

/*
  TEAM WORKOUTS — the Workouts half of the Team tab.
  ---------------------------------------------------------------------------
  Everything the squad measured, newest first, behind TWO TABS:

    ERG    — a session the coach flagged as a TEAM WORKOUT. Tap → its board
             (WorkoutBoard.tsx).
    WATER  — the coach's TIMING SHEET: a session split into pieces, with the
             crews' times off the running watch. Tap → its board
             (RaceBoard.tsx). This is where the water work goes, races most
             of all. A flagged team workout that was ON THE WATER ("16k UT2")
             is listed here too, not under Erg (audit, 2026-09-27): it opens
             the same everyone's-result board, read without watts
             (teamBoard.ts → onTheWater).
  A timing sheet is never ranked as individuals; a piece is a CREW result.

  AND, IN THE COACH CONSOLE ONLY, A THIRD: RANKING (owner, 2026-09-27: "for
  coaches we want to do some athletes ranking"). Who has been on top over a
  month, a semester or two dates — made of the same boards as Erg, so the two
  can never disagree (TeamRanking.tsx, lib/varsity/ranking.ts). A rower's Team
  tab never offers it.

  NO TELEMETRY HERE YET (owner, 2026-09-22: "we don't want the telemetry
  there now — something else takes care of it"). The water side also listed
  Peach PowerLine / SpeedCoach outings, and with nothing imported that meant
  one transcribed example sitting among the real pieces. The importer, the
  store and the outing screen are all still in the repo (telemetryStore.ts,
  TelemetryOuting.tsx); nothing reads them on this screen.

  THE SWITCH IS BACK (owner, 2026-09-20). These two were merged into one list
  in date order, on the argument that a week is read as one week and a row's
  Erg/Water tag was enough to tell them apart. It isn't: the two are not the
  same question — an erg board is every individual ranked, a water row is one
  crew's piece — and with races going on the water side, looking down the
  season's races meant scrolling past every erg test in between. So: two tabs,
  each its own list, and no tag on the rows (the tab overhead already says
  which you are reading). The search belongs to the tab you are on.

  Which tab opens is DERIVED, not remembered: Erg unless there is nothing on
  it, so a squad whose coach has flagged no boards yet doesn't land on a blank
  screen while its outings sit one tap away. The moment anyone taps, their
  choice wins.

  NO TURNOUT COUNT ON A ROW (owner, 2026-10-02: "we don't care how many
  logged"). It was "N of M logged" on a ranked board and "N logged" on an
  averages one; a row now says what and when, nothing else (see ROW below).

  This is the screen that replaces the spreadsheet: nobody types results into a
  shared sheet and hunts for their own name — everyone logs their own session
  (scanning the monitor photo if they like) and the board assembles itself.

  Data: the plan comes from planStore (which is where the coach's switch lives),
  the results from resultsStore, the outings from telemetryStore. EVERY ROW
  WEARS ITS INTENSITY (owner, 2026-09-21): green UT2, yellow UT1, red hard —
  the squad's own spreadsheet colours, on the water side as well as the erg
  side — and those words are searchable even when the coach never typed them.
  Until a real
  export has been imported the water side shows ONE example outing transcribed
  from the owner's own PowerLine screen (lib/varsity/demoTelemetry.ts) — real
  numbers, gone the moment a real one exists. Colors are theme tokens; the
  category dot is a content color from data, applied via inline style (rule-1
  exception).

  A ROW WEARS ONE TAG, and it is the only one that changes what you are about
  to read: ERG or WATER. The EXAMPLE pill used to ride here too, and so did
  RANKED and the telemetry source (PEACH / SPEEDCOACH); all three came off on
  the owner's call — four pills down one line is a row you have to decode.

  THE EXAMPLE SAYS SO AGAIN (audit, 2026-09-27). The owner took its tag off on
  2026-09-13; since then the roster became the squad's REAL names, so an
  example board was invented times under real people with nothing saying so.
  It wears one small EXAMPLE tag — on its row here and on the board's top card —
  and nothing more. What it must still never do is write the VIEWER'S name onto
  a made-up result: seeing yourself ranked 22nd at a split you never pulled is
  not a lesson about the board, it is a lie about you.
*/
import { useEffect, useMemo, useState } from "react";
import { useAppState } from "@/components/AppState";
import { useMembership } from "@/components/varsity/useMembership";
import WorkoutBoard from "@/components/varsity/team/WorkoutBoard";
import { fetchPlan } from "@/lib/varsity/planStore";
import { isDemoAccount, inDemoSeason } from "@/lib/varsity/demoSeason";
import { demoTeamPlan } from "@/lib/varsity/demoWorkouts";
import { fetchResults, type TeamResult } from "@/lib/varsity/resultsStore";
import { onTheWater, teamWorkouts, type TeamWorkout } from "@/lib/varsity/teamBoard";
import { sessionLabel, dayKeyLabel, parseSessionKey, type Session } from "@/lib/varsity/coachPlan";
import { kindOf } from "@/lib/varsity/athleteHome";
import { kindColor, kindLegend } from "@/lib/varsity/home";
import { fetchTrainingConfig } from "@/lib/varsity/configStore";
import RaceBoard from "@/components/varsity/team/RaceBoard";
import TeamRanking from "@/components/varsity/team/TeamRanking";
import Sheet from "@/components/varsity/Sheet";
import { fetchRaceDays, saveRaceDay } from "@/lib/varsity/raceStore";
import { crewTime, pieceCountFromText, piecesFromSession, type RaceDay } from "@/lib/varsity/racePieces";
import { fetchLineupsFor } from "@/lib/varsity/lineupStore";
import type { Boat } from "@/lib/varsity/coachLineup";
import type { SessionMap } from "@/lib/varsity/coachPlan";
import { IconChevronRight, IconPlus, IconSearch } from "@/components/icons";
import { markColor } from "@/lib/colorMarks";
import { useTourRunning } from "@/lib/tour";
import { coachTourExampleRace } from "@/lib/varsity/coachTourExample";

/*
  THE WORKED EXAMPLE BESIDE THE SQUAD'S OWN RESULTS, for the coaches' demo
  (owner, 2026-10-04: "když to ukazuju coachům příští týden, chci, aby to bylo
  plné, abych mohl ukázat vše"). The example's tests used to go the moment the
  first real result came in — the squad's real 5k of 28 Sep — and the Erg list
  shrank to one row. With this on, the example's past tests stay listed next
  to the real ones (the EXAMPLE tag on the board, not the row), on boards of their own
  (a real board is never compared with an invented one: the example's people
  are roster seats, the sheet's are their own ids). Nothing is stored.
  Set it to false after the demo and only real boards show once one exists.
  Kept ON (owner, 2026-11-10: "i need the made up names that is good"), with
  no Example tag on them any more.
*/
const EXAMPLE_BESIDE_REAL = true;

/*
  WHAT A ROW WAS, AS A COLOUR AND A WORD (owner, 2026-09-21).
  ---------------------------------------------------------------------------
  Every row on this screen is a session the coach planned, so every row can
  wear the intensity the calendar already paints it: UT2 green, UT1 yellow,
  hard red — the squad's own spreadsheet colours (lib/varsity/home → kindColor).
  It was the plain varsity accent on the water side and a config colour on the
  erg side, which meant the one screen where you scan a season for the hard
  pieces was the one screen that didn't show them.

  The WORD goes into what you can search, so typing "hard" finds the 2×2k even
  though the coach wrote "2x2k open in small boats" and never typed "hard".
*/
function intensityOf(session: Session | undefined): { color: string; word: string } | null {
  if (!session || session.category === "off") return null;
  const kind = kindOf(session);
  const legend = kindLegend.find((k) => k.kind === kind);
  if (!legend) return null;
  return { color: kindColor[kind], word: legend.label };
}

/** "Fri 15 May AM" for an outing's session key. */
function outingDateLabel(dayKey: string): string {
  const parsed = parseSessionKey(dayKey);
  return `${dayKeyLabel(dayKey)}${parsed ? ` ${parsed.period}` : ""}`;
}

/*
  A LIST ROW: the workout on the left, WHEN on the right (owner, 2026-10-02:
  "put the date and time and AM/PM on the right of it, we don't care how many
  logged — we have a lot of space there"). The small grey line under the name
  (date · AM · "12 of 24 logged", or on water "3 pieces · 4 crews") is gone:
  the name stands alone and may take two lines, and the day and the session's
  start time ("Mon 28 Sep" / "4:30 PM") sit in their own column against the
  chevron, so a scan down the list reads the dates like a calendar. A session
  with its time cleared shows its AM / PM instead.
*/
const ROW =
  "flex w-full items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-3.5 text-left active:bg-surface-2";
const NAME = "line-clamp-2 min-w-0 text-[14px] font-semibold leading-snug text-text";

function When({ day, time }: { day: string; time: string }) {
  return (
    <span className="flex-shrink-0 whitespace-nowrap text-right tabular-nums leading-tight">
      <span className="block text-[13px] font-semibold text-text">{day}</span>
      {time && <span className="mt-1 block text-[12px] text-muted">{time}</span>}
    </span>
  );
}

/* A row is either a flagged team workout (everyone's own result, on either
   side) or a timing sheet of race pieces (water only). */
type Row = { key: string; date: Date; workout?: TeamWorkout; race?: RaceDay };

/* Newest first, and a flagged workout as a row. */
const byDate = (a: Row, b: Row) => b.date.getTime() - a.date.getTime();
const workoutRow = (w: TeamWorkout): Row => ({ key: `workout:${w.dayKey}`, date: w.date, workout: w });

/** The two halves of this screen, and the coach's rankings beside them. */
type Side = "erg" | "water" | "ranking";

/*
  SEARCH BY NAME OR DATE (owner 2026-09-14; first Coach Console only, then the
  Team tab too the same day). A row matches
  when every word typed is found in its name or in any of the ways its date is
  written: "Tue 22 Jun", "Tuesday", "June", "22/6", "6/22", "2026-06-22".
*/
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
function searchText(name: string, dateLabel: string, d: Date): string {
  const day = d.getDate();
  const month = d.getMonth() + 1;
  const iso = `${d.getFullYear()}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return [name, dateLabel, WEEKDAYS[d.getDay()], MONTHS[d.getMonth()], `${day}/${month}`, `${month}/${day}`, `${day}.${month}.`, iso]
    .join(" ")
    .toLowerCase();
}

export default function TeamWorkouts({ inConsole = false }: { inConsole?: boolean } = {}) {
  const { userId } = useAppState();
  const { membership } = useMembership();
  const teamId = membership?.teamId ?? null;

  const [workouts, setWorkouts] = useState<TeamWorkout[]>([]);
  const [results, setResults] = useState<TeamResult[]>([]);
  const [loading, setLoading] = useState(true);
  /* Which listed workouts are the worked example, by day key — the rest are
     the squad's own. Empty once a real result exists. */
  const [exampleKeys, setExampleKeys] = useState<Set<string>>(() => new Set());
  const [open, setOpen] = useState<string | null>(null);
  /*
    RACE PIECES (racePieces.ts) — the coach's timing sheet as a board, one
    per session, and the whole of the water side. The
    plan is kept so a race row can say what the session was ("2x2k open in
    small boats") and so the coach's picker can offer the water sessions.
  */
  const [races, setRaces] = useState<RaceDay[]>([]);
  const [racesLoaded, setRacesLoaded] = useState(false);
  const [raceBoats, setRaceBoats] = useState<Record<string, Boat[]>>({});
  const [planSessions, setPlanSessions] = useState<SessionMap>({});
  const [openRace, setOpenRace] = useState<string | null>(null);
  /* A board opened from the Ranking's seat races starts on its Switches tab,
     with the race that was tapped outlined (focus); one opened from the
     Water list starts on its first piece. */
  const [raceFrom, setRaceFrom] = useState<{ focus?: number } | null>(null);
  /*
    THE CONSOLE WALK TIMES A SESSION FOR PRACTICE (lib/varsity/coachTour.ts —
    owner, 2026-10-04: "jak logovat ty workouts na water, to je důležité").
    The finger picks a session, opens Enter times and a Start, the way a coach
    would; while a walk is on screen the race day that makes is kept HERE, in
    memory, and never saved — not added to the list, and its board writes
    nothing (RaceBoard `practice`). It is shown only while the walk is, so the
    walk ending takes it with it. A squad with no session to time gets the
    example race instead (coachTourExample.ts).

    BUT A RACE THE SQUAD HAS ALREADY TIMED COMES FIRST (owner, 2026-10-04:
    "koukni se na nějaký reálný piece, co jsme měli, třeba 2x2 miles, a ukaž
    to v reálu"). The walk opens it from the list instead — real crews, real
    times, a real switch — and its board is just as `practice` while the walk
    is on (`tourShow` below). The + and a new session are only the way in
    for a squad that has nothing timed yet.
  */
  const touring = useTourRunning();
  type TourRace = { day: RaceDay; title: string; time?: string; boats: Boat[]; example: boolean };
  const [tourRaceHeld, setTourRace] = useState<TourRace | null>(null);
  const tourRace = touring ? tourRaceHeld : null;
  const exampleRace = useMemo(() => (touring ? coachTourExampleRace() : null), [touring]);
  const openRaceBoard = (dayKey: string, from: { focus?: number } | null = null) => {
    setTourRace(null); // a board opened from the list is the real one
    setRaceFrom(from);
    setOpenRace(dayKey);
  };
  const [pickingRace, setPickingRace] = useState(false);
  /*
    WHICH WATER SESSIONS HAVE BOATS — practice key -> how many, for the
    sessions the race picker is about to offer. Null until the read lands.

    THE BUG THIS FIXES (owner, 2026-09-22: "let's start figuring out how to
    write the pieces there, because now it doesn't work — you can't really put
    the pieces there").

    A piece's crews ARE the session's published lineup boats, so a session
    with no lineup makes a piece with no crews, and the times editor opens with
    nothing in it and nothing to add. The editor says so, but by then the coach
    has already made an empty race day and the only way out is to delete it.
    The picker now simply does not offer a session it cannot time.
  */
  const [candidateBoats, setCandidateBoats] = useState<Record<string, number> | null>(null);
  const [query, setQuery] = useState("");
  /* null until someone taps: the tab is derived from what is here (see the
     note up top), and pinned to their choice from the first tap on. */
  const [picked, setPicked] = useState<Side | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      // Which types may carry a board is the coach's setting, so the plan is
      // read alongside the squad's config (the rowing default until it loads,
      // or for a squad that never opened Settings).
      const [plan, cfg, demoAccount] = await Promise.all([
        fetchPlan(),
        fetchTrainingConfig(teamId),
        isDemoAccount(),
      ]);
      /* On the demo account the plan from 19 Oct on is the coaches' demo
         season (lib/varsity/demoSeason.ts): its erg tests are the worked
         example's own, so they are drawn by the example below, with results. */
      const list = teamWorkouts(plan.sessions, cfg).filter(
        (w) => !(demoAccount && inDemoSeason(w.dayKey)),
      );
      if (!active) return;
      setPlanSessions(plan.sessions);

      const rows = list.length ? await fetchResults(list.map((w) => w.dayKey)) : [];
      if (!active) return;

      if (rows.length > 0 && !EXAMPLE_BESIDE_REAL) {
        // Somebody real has logged a board: the squad's own results, nothing else.
        setWorkouts(list);
        setResults(rows);
      } else {
        /*
          NOBODY HAS LOGGED A RESULT YET → the worked example (demoWorkouts.ts),
          next to whatever the coach has flagged. The rule used to be "no
          flagged session at all": the day the squad's real plan went in
          (2026-09-21) it carried one flagged session, the example vanished,
          and the Erg tab was a blank list — "before, I liked it" (owner, same
          day). So the example now stays until the first REAL result exists,
          and the real flagged sessions are listed with it (each saying
          nobody has logged it yet), never hidden by it. An example piece
          that falls on a session the coach flagged gives way to the real one.
        */
        const demo = demoTeamPlan(new Date());
        const real = new Set(list.map((w) => w.dayKey));
        const examples = teamWorkouts(demo.sessions, cfg).filter((w) => !real.has(w.dayKey));
        const exampleDays = new Set(examples.map((w) => w.dayKey));
        setWorkouts([...list, ...examples]);
        // The squad's real results (none, or the boards they have logged) and
        // the example's, each on its own boards.
        setResults([...rows, ...demo.results.filter((r) => exampleDays.has(r.dayKey))]);
        setExampleKeys(exampleDays);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [userId, teamId]);

  useEffect(() => {
    let active = true;
    fetchRaceDays().then(async (days) => {
      if (!active) return;
      setRaces(days);
      setRacesLoaded(true);
      // The crews' boats, so the coach can add one to a piece later.
      const boats = await fetchLineupsFor(days.map((d) => d.dayKey));
      if (active) setRaceBoats(boats);
    });
    return () => {
      active = false;
    };
  }, []);

  /*
    THE COACH STARTS A RACE DAY from a water session that has boats.

    HOW MANY PIECES COMES FROM THE PLAN (owner, 2026-09-22: "pieces will be in
    the plan — when it's 4 x 5 minutes, then it will be 4 pieces, or 2 x 2
    miles"). The session's own description is read for a count
    (piecesFromSession), and each piece starts holding every crew of that
    session's lineup, so the board opens with the sheet already laid out and
    the times can be typed straight away. A session with no such wording is
    one piece, and the plus adds more.
  */
  const startRace = async (dayKey: string) => {
    const lineups = await fetchLineupsFor([dayKey]);
    const boats = lineups[dayKey] ?? [];
    const day: RaceDay = {
      dayKey,
      pieces: piecesFromSession(planSessions[dayKey]?.description, boats),
    };
    if (touring) {
      // The walk's practice run: on screen, never saved (see THE CONSOLE WALK).
      setPickingRace(false);
      openRaceBoard(dayKey);
      setTourRace({ day, title: raceTitle(dayKey), time: planSessions[dayKey]?.time, boats, example: false });
      return;
    }
    setRaceBoats((b) => ({ ...b, [dayKey]: boats }));
    setRaces((r) => [day, ...r.filter((d) => d.dayKey !== dayKey)]);
    setPickingRace(false);
    openRaceBoard(dayKey);
    await saveRaceDay(day);
  };

  /*
    THE RACE THE WALK OPENS: one of two pieces or more with every crew timed,
    and of those the one with the fewest crews in a piece, so the board fits
    a phone — the newest on a tie. The squad's "2x2 miles at race pace" (four
    eights, a switch between the pieces) is that one. Null: nothing timed,
    and the walk goes in by the + (see the + below).
  */
  const tourShow = useMemo(() => {
    if (!touring) return null;
    const crewsIn = (r: RaceDay) => Math.max(...r.pieces.map((p) => p.crews.length));
    const when = (r: RaceDay) => parseSessionKey(r.dayKey)?.date.getTime() ?? 0;
    const timed = races.filter(
      (r) =>
        r.pieces.length >= 2 &&
        r.pieces.every((p) => p.crews.length > 0 && p.crews.every((c) => crewTime(c) != null)),
    );
    return [...timed].sort((a, b) => crewsIn(a) - crewsIn(b) || when(b) - when(a))[0]?.dayKey ?? null;
  }, [touring, races]);

  /* Water sessions of the last three weeks, today included, that have no
     race pieces yet — what the picker offers. Newest first. */
  const raceCandidates = useMemo(() => {
    const today = new Date();
    const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);
    const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 21);
    const taken = new Set(races.map((r) => r.dayKey));
    return Object.entries(planSessions)
      .filter(([k, sess]) => sess.category === "water" && !taken.has(k))
      .map(([k, sess]) => ({ dayKey: k, session: sess, date: parseSessionKey(k)?.date ?? new Date(0) }))
      .filter((c) => c.date >= from && c.date <= endOfToday)
      .sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [planSessions, races]);

  /*
    Read only while the picker is actually open, and only the days it is about
    to show: this is a question nobody asks until they tap the plus.
  */
  const candidateKeys = useMemo(
    () => raceCandidates.map((c) => c.dayKey).join(","),
    [raceCandidates],
  );
  useEffect(() => {
    if (!pickingRace) return;
    let active = true;
    const keys = candidateKeys ? candidateKeys.split(",") : [];
    /* Always through a promise, even with nothing to ask for: a setState run
       synchronously inside an effect is the cascading render the hook lint
       rule exists to stop. */
    Promise.resolve<Record<string, Boat[]>>(keys.length > 0 ? fetchLineupsFor(keys) : {})
      .then((byKey) => {
        if (!active) return;
        const counts: Record<string, number> = {};
        for (const k of keys) counts[k] = (byKey[k] ?? []).length;
        setCandidateBoats(counts);
      })
      .catch(() => active && setCandidateBoats({}));
    return () => {
      active = false;
    };
  }, [pickingRace, candidateKeys]);

  /*
    WHAT THE PICKER OFFERS: the candidates that have a lineup to time. While
    the lineups are still being read it offers nothing rather than offering
    everything — a row that disappears from under a finger is worse than a
    list that arrives a moment later.
  */
  const timeable = useMemo(
    () => (candidateBoats ? raceCandidates.filter((c) => (candidateBoats[c.dayKey] ?? 0) > 0) : []),
    [raceCandidates, candidateBoats],
  );
  /* The one the console walk picks: the newest of more than one piece, so
     the second piece has a Switch to show — else simply the newest. */
  const tourPick = (timeable.find((c) => pieceCountFromText(c.session.description) > 1) ?? timeable[0])?.dayKey;

  /* A list per side, each newest first. A flagged workout goes to the side
     its session was rowed on — the water ones sit with the timing sheets. */
  const ergRows = useMemo<Row[]>(
    () => workouts.filter((w) => !onTheWater(w.session)).map(workoutRow).sort(byDate),
    [workouts],
  );
  const waterRows = useMemo<Row[]>(
    () =>
      [
        ...workouts.filter((w) => onTheWater(w.session)).map(workoutRow),
        ...races.map((r) => ({
          key: `race:${r.dayKey}`,
          date: parseSessionKey(r.dayKey)?.date ?? new Date(0),
          race: r,
        })),
      ].sort(byDate),
    [workouts, races],
  );

  /** The plan's words for a session, for a race row and its board. */
  const raceTitle = (dayKey: string) => {
    const sess = planSessions[dayKey];
    return sess ? sess.description.trim() || sessionLabel(sess) : "Race pieces";
  };
  /* The coach's session behind a row: a flagged workout carries its own, a
     timing sheet's is found by day key. */
  const rowSession = (row: Row): Session | undefined =>
    row.workout?.session ?? planSessions[row.race?.dayKey ?? ""];

  /* Erg, unless there is nothing on it and there IS something on the water. */
  const side: Side = picked ?? (ergRows.length === 0 && waterRows.length > 0 ? "water" : "erg");
  const rows = side === "erg" ? ergRows : side === "water" ? waterRows : [];

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shownRows = words.length
    ? rows.filter((row) => {
        /* Whatever the coach typed, PLUS what the session is — "Water · UT1",
           and the one word "UT1" — so an intensity is searchable even on a
           row whose description never mentions it. */
        const session = rowSession(row);
        const kindWords = session
          ? `${sessionLabel(session)} ${intensityOf(session)?.word ?? ""}`
          : "";
        const text = row.workout
          ? searchText(`${row.workout.session.description.trim()} ${kindWords}`, row.workout.dateLabel, row.date)
          : searchText(
              `${raceTitle(row.race!.dayKey)} race pieces ${kindWords}`,
              outingDateLabel(row.race!.dayKey),
              row.date,
            );
        return words.every((w) => text.includes(w));
      })
    : rows;

  const opened = workouts.find((w) => w.dayKey === open) ?? null;
  /* Earlier goes at the same piece are looked for on the SAME side only: a
     16k on the water and a 16k on the erg are not one piece. */
  const sameSide = useMemo(
    () => (opened ? workouts.filter((w) => onTheWater(w.session) === onTheWater(opened.session)) : workouts),
    [workouts, opened],
  );
  const openedResults = useMemo(
    () => (open ? results.filter((r) => r.dayKey === open) : []),
    [results, open],
  );

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading" className="mt-4 flex flex-col gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="skeleton block h-[66px] rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-4">
      {/* No erg board to light: the console walk does not wait for one. */}
      {inConsole && ergRows.length === 0 && <span hidden data-tour-absent="coach-workouts-first" />}
      {/* ERG | WATER — the same full-width switch the Team tab uses above the
          roster: the two halves ARE the box, no inset pill, and overflow-hidden
          is what lets the selected fill take the rounded corners with it. */}
      {/* Varsity Mode's tour lights this switch and presses Water. */}
      <div data-tour="varsity-workouts-switch" className="mb-3 flex overflow-hidden rounded-xl border border-border bg-surface">
        {((inConsole ? ["erg", "water", "ranking"] : ["erg", "water"]) as Side[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setPicked(t);
              setQuery(""); // a search belongs to the list it was typed into
            }}
            data-tour={`varsity-workouts-${t}`}
            className={`flex-1 py-2.5 text-[12px] font-semibold capitalize transition-colors ${
              side === t ? "bg-text text-background" : "text-muted"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      {(rows.length > 0 || (inConsole && side === "water")) && (
        // The same search bubble the Team roster uses — white since 2026-09-16 (owner: "it's gray, it should be white").
        <div className="mb-3 flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5">
            <span className="text-muted">
              <IconSearch size={16} />
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              /* Just "Search" (owner, 2026-09-14). What you can type into it is
                 something you find out by typing; the label was spending the
                 width of the field explaining itself. The spoken label still
                 says which search this is, for a screen reader. */
              placeholder="Search"
              aria-label="Search workouts"
              className="w-full bg-transparent text-base text-text outline-none placeholder:text-faint"
            />
          </div>
          {/* THE COACH'S NEW RACE DAY — water side only. It was a dashed bar
              the full width of the screen above the search; the owner cut it
              (2026-09-21: "leave it just the search button"). It is the only
              way in to timing a race, so it is still here — as a plus on the
              end of the search row, out of the way of the list — filled in the
              school's colour since 2026-10-01 ("make the + red"). */}
          {inConsole && side === "water" && (
            <button
              type="button"
              onClick={() => setPickingRace(true)}
              data-tour={
                touring && racesLoaded && !tourShow ? "coach-workouts-add-race coach-race-open" : "coach-workouts-add-race"
              }
              aria-label="Time race pieces"
              className="tap44 press-icon flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary text-primary-contrast"
            >
              <IconPlus size={16} />
            </button>
          )}
        </div>
      )}
      {side === "ranking" && (
        <TeamRanking
          workouts={workouts}
          results={results}
          exampleKeys={exampleKeys}
          races={races}
          raceBoats={raceBoats}
          raceTitle={raceTitle}
          onOpenRace={(dayKey, focus) => openRaceBoard(dayKey, { focus })}
          onOpenWorkout={(dayKey) => setOpen(dayKey)}
          onOpenRaceDay={(dayKey) => openRaceBoard(dayKey)}
        />
      )}
      <div className="flex flex-col gap-1.5">
        {side !== "ranking" && rows.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-surface px-4 py-8 text-center text-[12px] text-muted">
            {side === "erg" ? "No erg workouts yet." : "No water workouts yet."}
          </div>
        )}
        {rows.length > 0 && shownRows.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-surface px-4 py-8 text-center text-[12px] text-muted">
            No workouts match.
          </div>
        )}
        {shownRows.map((row, i) => {
          // The first row is lit with the switch by Varsity Mode's tour. The
          // console walk names it on the Erg side only: its caption is about
          // the shared sessions, and a Water row may be a timing sheet.
          const tour =
            i !== 0 ? undefined : !inConsole ? "varsity-workouts-first" : side === "erg" ? "coach-workouts-first" : undefined;
          if (row.workout) {
            const w = row.workout;
            return (
              <button
                key={row.key}
                type="button"
                onClick={() => setOpen(w.dayKey)}
                data-tour={tour}
                className={ROW}
              >
                <span
                  className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                  style={{ background: markColor(intensityOf(w.session)?.color) ?? "var(--faint)" }}
                />
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span className={NAME}>{w.session.description.trim() || sessionLabel(w.session)}</span>
                  {/* NO TAG AT ALL — the tab above says erg or water, and a
                      worked example's EXAMPLE tag is on its board, where the
                      invented times are, not on every row of the list
                      (owner, 2026-10-04: "nedávej všude example"). */}
                </div>
                <When day={w.dateLabel} time={w.session.time?.trim() || w.period} />
                <span className="text-muted">
                  <IconChevronRight size={15} />
                </span>
              </button>
            );
          }
          {
            /* Every other row is a timing sheet: a water session's race pieces. */
            const r = row.race!;
            return (
              <button
                key={row.key}
                type="button"
                onClick={() => openRaceBoard(r.dayKey)}
                data-tour={r.dayKey === tourShow ? "coach-race-open" : tour}
                className={ROW}
              >
                <span
                  className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                  style={{ background: markColor(intensityOf(planSessions[r.dayKey])?.color) ?? "var(--accent)" }}
                />
                <div className="flex min-w-0 flex-1 items-center">
                  <span className={NAME}>{raceTitle(r.dayKey)}</span>
                </div>
                <When
                  day={dayKeyLabel(r.dayKey)}
                  time={planSessions[r.dayKey]?.time?.trim() || parseSessionKey(r.dayKey)?.period || ""}
                />
                <span className="text-muted">
                  <IconChevronRight size={15} />
                </span>
              </button>
            );
          }
        })}
      </div>

      {openRace && tourRace?.day.dayKey === openRace && (
        // The walk's practice board (see THE CONSOLE WALK): it writes nothing.
        <RaceBoard
          key={`${openRace}|tour`}
          day={tourRace.day}
          dateLabel={outingDateLabel(openRace)}
          title={tourRace.title}
          sessionTime={tourRace.time}
          boats={tourRace.boats}
          inConsole={inConsole}
          practice
          onChange={(next) => setTourRace((t) => (t ? { ...t, day: next } : t))}
          onDeleted={() => setOpenRace(null)}
          onClose={() => setOpenRace(null)}
        />
      )}
      {openRace && tourRace?.day.dayKey !== openRace && (() => {
        const day = races.find((r) => r.dayKey === openRace);
        if (!day) return null;
        return (
          <RaceBoard
            key={openRace}
            day={day}
            dateLabel={outingDateLabel(openRace)}
            title={raceTitle(openRace)}
            sessionTime={planSessions[openRace]?.time}
            boats={raceBoats[openRace] ?? []}
            inConsole={inConsole}
            openOnSwitches={!!raceFrom}
            focus={raceFrom?.focus}
            /* Opened by the walk: shown as it is, and nothing typed is kept. */
            practice={touring}
            onChange={(next) => {
              if (!touring) setRaces((rs) => rs.map((r) => (r.dayKey === next.dayKey ? next : r)));
            }}
            onDeleted={() => {
              setRaces((rs) => rs.filter((r) => r.dayKey !== openRace));
              setOpenRace(null);
            }}
            onClose={() => setOpenRace(null)}
          />
        );
      })()}

      {pickingRace && (
        <Sheet title="Which session?" onClose={() => setPickingRace(false)} backTour="coach-race-picker-close">
          {candidateBoats === null && raceCandidates.length > 0 ? (
            <p className="py-6 text-center text-[13px] text-muted">Finding the sessions…</p>
          ) : timeable.length === 0 && exampleRace ? (
            /* Nothing the squad could time, and the walk is on: the example
               race stands in, so the walk can still show how it is done. */
            <button
              type="button"
              data-tour="coach-race-pick-first"
              onClick={() => {
                const { dayKey, session, boats } = exampleRace;
                setPickingRace(false);
                openRaceBoard(dayKey);
                setTourRace({
                  day: { dayKey, pieces: piecesFromSession(session.description, boats) },
                  title: session.description,
                  time: session.time,
                  boats,
                  example: true,
                });
              }}
              className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-3 text-left active:bg-surface-2"
            >
              <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: markColor(intensityOf(exampleRace.session)?.color) ?? "var(--faint)" }} />
              <div className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[13px] font-semibold text-text">{exampleRace.session.description}</span>
                </span>
                <span className="mt-0.5 block text-[11px] text-muted">{outingDateLabel(exampleRace.dayKey)}</span>
              </div>
              <span className="text-muted">
                <IconChevronRight size={15} />
              </span>
            </button>
          ) : timeable.length === 0 ? (
            /*
              The reason is in the EMPTY state only, never as a caption over a
              list that works: a piece is timed crew by crew, so a session
              needs its boats up first. Without this the picker was a blank
              sheet or, worse, a session that led to an editor with nothing in
              it.
            */
            <p className="py-6 text-center text-[13px] leading-relaxed text-muted">
              {raceCandidates.length === 0
                ? "No water session in the last three weeks is without race pieces."
                : "No water session in the last three weeks has a published lineup yet."}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {timeable.map((c) => (
                <button
                  key={c.dayKey}
                  type="button"
                  onClick={() => startRace(c.dayKey)}
                  data-tour={c.dayKey === tourPick ? "coach-race-pick-first" : undefined}
                  className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-3 text-left active:bg-surface-2"
                >
                  <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: markColor(intensityOf(c.session)?.color) ?? "var(--faint)" }} />
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-text">
                      {c.session.description.trim() || sessionLabel(c.session)}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-muted">{outingDateLabel(c.dayKey)}</span>
                  </div>
                  <span className="text-muted">
                    <IconChevronRight size={15} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </Sheet>
      )}

      {opened && (
        <WorkoutBoard
          key={opened.dayKey} // a fresh board when another workout is opened from inside this one
          workout={opened}
          results={openedResults}
          workouts={sameSide}
          allResults={results}
          example={exampleKeys.has(opened.dayKey)}
          inConsole={inConsole}
          myId={userId}
          onClose={() => setOpen(null)}
          onOpenWorkout={(dayKey) => setOpen(dayKey)}
        />
      )}
    </div>
  );
}
