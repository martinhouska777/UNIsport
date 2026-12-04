/*
  THE EXAMPLE WEEK — the training plan the console walk shows a coach who has
  not made one yet.
  ---------------------------------------------------------------------------
  The walk's Plan part opens a session and goes through how one is written:
  the type, how hard, the usual workouts, sharing the results, repeating it
  every week (lib/varsity/coachTour.ts — owner, 2026-10-03: "think what a
  60-year-old coach who sees the app for the first time would need"). All of
  that lives inside a training block, and a new coach's console has none — so
  without this, the one person the walk is for would see nothing of it.

  It is on screen only while the walk is, and only on a console with no block
  of its own: TrainingPlanScreen draws it in place of the empty "No training
  blocks yet" card, wearing an Example tag, and writes none of it. When the
  walk ends the screen is empty again. A coach WITH a plan is walked through
  their own week instead.

  A believable rowing week in the rowing preset's own words
  (lib/varsity/coachPlan.ts), starting this Monday and running six weeks to a
  race, with gaps left where a real week has them — the walk opens the first
  empty one (Monday afternoon) to write a session into.
*/
import {
  addDays,
  presetTime,
  sessionKey,
  toISO,
  parseDate,
  type Block,
  type Period,
  type Session,
  type SessionMap,
} from "@/lib/varsity/coachPlan";
import { DEFAULT_DOCK, makeSeats, type Boat } from "@/lib/varsity/coachLineup";

export const TOUR_EXAMPLE_BLOCK_ID = "tour-example-block";

/* Each day of the week, Monday first, as [morning, afternoon]. null = nothing
   planned. */
const WEEK: [Omit<Session, "time"> | null, Omit<Session, "time"> | null][] = [
  [{ category: "water", intensity: "UT2", description: "16k UT2" }, null],
  [
    { category: "erg", intensity: "UT1", description: "4×12' UT1" },
    { category: "weights", description: "Full body" },
  ],
  [{ category: "water", intensity: "UT2", description: "18k UT2" }, null],
  [
    { category: "water", intensity: "hard", description: "3×2k", teamWorkout: true, board: "ranked" },
    null,
  ],
  [
    { category: "erg", intensity: "UT2", description: "70' steady state" },
    { category: "weights", description: "Full body" },
  ],
  [{ category: "water", intensity: "UT1", description: "3×12' @ 28" }, null],
  [{ category: "off", description: "" }, null],
];

export type CoachTourExample = { blocks: Block[]; sessions: SessionMap };

/** The example plan, built around today. */
export function coachTourExample(today = new Date()): CoachTourExample {
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const start = toISO(monday);
  const end = addDays(start, 6 * 7 - 1);

  const sessions: SessionMap = {};
  WEEK.forEach((day, di) => {
    const date = parseDate(addDays(start, di));
    (["AM", "PM"] as Period[]).forEach((p, pi) => {
      const s = day[pi];
      if (s) sessions[sessionKey(date, p)] = { ...s, time: presetTime[p] };
    });
  });

  return {
    blocks: [
      {
        id: TOUR_EXAMPLE_BLOCK_ID,
        name: "Fall block",
        start,
        end,
        status: "draft",
        raceName: "Head race",
        raceDate: addDays(start, 6 * 7 - 2),
      },
    ],
    sessions,
  };
}

/*
  THE EXAMPLE RACE — the session the walk times on the Water side when the
  squad has none it could (owner, 2026-10-04: "jak logovat ty workouts na
  water, to je důležité").

  A piece is timed crew by crew, so only a water session with a published
  lineup can be timed, and a new coach has none. While the walk is on, the
  picker offers this one instead, wearing an Example tag: two coxed fours on
  this morning's "3×5' at 24" — three pieces, so the second has a Switch to
  point at. It is never saved (TeamWorkouts keeps the walk's race day apart
  from the real ones), and it is gone when the walk ends.

  The crews are made-up names, written as their own ids so the boards print
  them (the squad itself is the team's real members, lib/varsity/coachLineup).
*/
export type CoachTourExampleRace = { dayKey: string; session: Session; boats: Boat[] };

function exampleFour(id: string, name: string, cox: string, rowers: string[]): Boat {
  const seats = makeSeats(4);
  rowers.forEach((r, i) => (seats[i].athleteId = r));
  return { id, badge: "4+", name, dock: DEFAULT_DOCK, note: "", seats, hasCox: true, coxId: cox };
}

export function coachTourExampleRace(today = new Date()): CoachTourExampleRace {
  return {
    dayKey: sessionKey(today, "AM"),
    session: { category: "water", intensity: "UT1", description: "3×5' at 24", time: presetTime.AM },
    boats: [
      exampleFour("tour-example-four-1", "Example four 1", "Noah Pierce", [
        "Lucas Bennett",
        "Ethan Hale",
        "Oliver Grant",
        "Henry Walsh",
      ]),
      exampleFour("tour-example-four-2", "Example four 2", "Ava Monroe", [
        "Leo Carter",
        "Owen Brooks",
        "Felix Hart",
        "Jack Ellison",
      ]),
    ],
  };
}
