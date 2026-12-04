/*
  FAKE "current user" — the logged-in person's own profile (Profile tab).
  Shape intentionally mirrors what onboarding produces (see OnboardingProfile),
  plus a few profile-only fields, so the two line up when Supabase is wired later.
  This is DATA: the screen reads/loops from here and never hardcodes values.
*/
import type { OnboardingProfile } from "./onboarding";
import { emptyProfile } from "./onboarding";

export type PersonalRecord = { lift: string; value: string };

// A logged training session (used by the calendar + detail overlay).
export type Session = {
  day: number; // day-of-month in the currently shown month
  activity: string;
  gym: string;
  partner: string;
  exercises: string[];
  photos: string[];
};

export type CurrentUser = OnboardingProfile & {
  badges: { varsity: boolean; mentor: boolean };
  stats: { sessions: number; partners: number; following: number };
  // Human-readable, editable Training rows shown on the profile. These mirror the
  // matching fields above (experienceLevel, gymSplit, topGyms…) and will be unified
  // with them once the database is wired up.
  trainingDisplay: { level: string; type: string; split: string; schedule: string; gym: string };
  personalRecords: PersonalRecord[];
  photos: string[];
  sessions: Session[];
  // Whether these sections are shown on the PUBLIC profile others see. The owner
  // always sees their own; these only gate what other people get (enforced in
  // the get_public_profile DB function, not just here).
  showPhotos: boolean;
  showPersonalRecords: boolean;
  // Which push notifications this user wants to receive (apply across all their
  // devices). Default on; enforced server-side in db/push_notify.sql.
  notifyMessages: boolean;
  notifyPlans: boolean;
  // Someone tapped Follow on your profile.
  notifyFollows: boolean;
  // Someone named you as their training partner — "Did you train with Sam today?"
  notifyPartnerTags: boolean;
  // One push at your usual training time: "Train today? Log it".
  notifyLogReminders: boolean;
  // Everything the coach publishes to the squad: the week, the boats, and a
  // technical note written to you. It WAS one switch; it is three now (owner,
  // 2026-09-30), and this old key is only what the three fall back to for
  // anyone who switched it off before they existed.
  notifyTeam: boolean;
  notifyTeamPlan: boolean; // the week is published
  notifyTeamLineup: boolean; // the boats are published
  notifyTeamNotes: boolean; // a technical note written to you
  notifyGroupLogs: boolean; // someone in your group saved a session
};

export const currentUser: CurrentUser = {
  // --- onboarding-shaped fields ---
  name: "Jake Morrison",
  classYear: "'27",
  sex: "Male",
  residence: "Adams",
  primaryActivity: "gym",
  activityOther: "",
  experienceLevel: "advanced",
  gymStyle: "Strength",
  gymSplit: "Push-Pull-Legs",
  runningUnit: "km",
  runningDistance: "",
  runningPace: "",
  runningExperience: "",
  cardioType: "",
  // Lifts first, but runs a couple of times a week — the exact case the
  // "anything else you do?" screen exists for, so the demo account shows it.
  otherActivities: [{ key: "running", perWeek: "2×", note: "" }],
  topGyms: ["Malkin Athletic Center", "Murr Center"],
  trainingSchedule: { mon: ["PM"], wed: ["PM"], fri: ["AM"] },
  concentration: "Economics",
  hometownCity: "New York",
  hometownCountry: "United States",
  languages: ["English"],
  interests: ["Powerlifting", "Chess", "Jazz"],
  trainingType: "partner",
  partnerPreference: "any",
  mentorFreshmen: true,
  beMentored: false,
  helpOthers: true,
  getHelp: false,
  bio: "Rowing team, powerlifting nerd. Chess, jazz, terrible movies.",
  photo: null,

  // --- profile-only fields ---
  badges: { varsity: true, mentor: true },
  stats: { sessions: 142, partners: 18, following: 24 },
  trainingDisplay: {
    level: "Advanced",
    type: "Powerlifting",
    split: "Push-Pull-Legs",
    schedule: "Mon, Wed, Fri",
    gym: "Malkin Athletic Center",
  },
  personalRecords: [
    { lift: "Squat", value: "180 kg × 1" },
    { lift: "Bench", value: "120 kg × 3" },
    { lift: "Deadlift", value: "220 kg × 1" },
  ],
  photos: [],
  showPhotos: true,
  showPersonalRecords: true,
  notifyMessages: true,
  notifyPlans: true,
  notifyFollows: true,
  notifyPartnerTags: true,
  notifyLogReminders: true,
  notifyTeam: true,
  notifyTeamPlan: true,
  notifyTeamLineup: true,
  notifyTeamNotes: true,
  notifyGroupLogs: true,
  sessions: [
    { day: 3, activity: "Push day", gym: "Malkin Athletic Center", partner: "Alex Chen", exercises: ["Bench 5×5", "OHP 4×8", "Triceps"], photos: [] },
    { day: 6, activity: "Pull day", gym: "Malkin Athletic Center", partner: "Solo", exercises: ["Deadlift 5×3", "Rows 4×10", "Curls"], photos: [] },
    { day: 9, activity: "Leg day", gym: "Murr Center", partner: "Sam Patel", exercises: ["Squat 5×5", "RDL 4×8", "Calves"], photos: [] },
    { day: 13, activity: "Push day", gym: "Malkin Athletic Center", partner: "Alex Chen", exercises: ["Incline 4×8", "Dips", "Laterals"], photos: [] },
    { day: 16, activity: "Pull day", gym: "Malkin Athletic Center", partner: "Solo", exercises: ["Pull-ups", "Rows", "Face pulls"], photos: [] },
    { day: 20, activity: "Leg day", gym: "Murr Center", partner: "Sam Patel", exercises: ["Front squat", "Lunges", "Leg curls"], photos: [] },
  ],
};

// "'27" -> "Class of 2027"; leaves non-year values (e.g. "Grad") as-is.
export function classOfLabel(classYear: string): string {
  return classYear.startsWith("'") ? `Class of 20${classYear.slice(1)}` : classYear;
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

const DAY_LABELS: Record<string, string> = {
  mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun",
};
function scheduleSummary(sched: Record<string, string[]>): string {
  const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
    .filter((d) => sched?.[d]?.length)
    .map((d) => DAY_LABELS[d]);
  return days.length ? days.join(", ") : "—";
}

// The human-readable Training rows, derived from a user's onboarding answers.
// Exported so the profile can re-derive them after the user edits preferences.
export function deriveTrainingDisplay(p: OnboardingProfile): CurrentUser["trainingDisplay"] {
  return {
    level: cap(p.experienceLevel) || "—",
    type: cap(p.primaryActivity) || "—",
    split: p.gymSplit || "—",
    schedule: scheduleSummary(p.trainingSchedule),
    gym: p.topGyms[0] || "—",
  };
}

/*
  Builds the profile-display object from a user's SAVED onboarding answers
  (the `data` JSON in the profiles table). Training rows derive from onboarding,
  unless the user has edited them (stored back under `trainingDisplay`). Fields
  onboarding doesn't capture (stats, PRs, photos, sessions, varsity) start empty.
*/
export function profileFromOnboarding(raw: Record<string, unknown>): CurrentUser {
  const p = { ...emptyProfile, ...(raw as Partial<OnboardingProfile>) } as OnboardingProfile;
  const extra = raw as {
    trainingDisplay?: CurrentUser["trainingDisplay"];
    personalRecords?: PersonalRecord[];
    photos?: string[];
    showPhotos?: boolean;
    showPersonalRecords?: boolean;
    notifyMessages?: boolean;
    notifyPlans?: boolean;
    notifyFollows?: boolean;
    notifyPartnerTags?: boolean;
    notifyLogReminders?: boolean;
    notifyTeam?: boolean;
    notifyTeamPlan?: boolean;
    notifyTeamLineup?: boolean;
    notifyTeamNotes?: boolean;
    notifyGroupLogs?: boolean;
    // Set by get_public_profile when viewing SOMEONE ELSE: true if they're an
    // approved member of a squad. Absent when reading your own profiles.data
    // (membership lives in its own table), so your own page passes it in.
    // NB deliberately not called `varsity` — that key already holds the athlete
    // record (height, weight, erg PRs) under profiles.data.
    varsityMember?: boolean;
  };
  const savedTraining = extra.trainingDisplay;
  return {
    ...p,
    badges: { varsity: !!extra.varsityMember, mentor: !!(p.mentorFreshmen || p.helpOthers) },
    stats: { sessions: 0, partners: 0, following: 0 },
    trainingDisplay: savedTraining ?? deriveTrainingDisplay(p),
    personalRecords: extra.personalRecords ?? [],
    photos: extra.photos ?? [],
    showPhotos: extra.showPhotos ?? true,
    showPersonalRecords: extra.showPersonalRecords ?? true,
    notifyMessages: extra.notifyMessages ?? true,
    notifyPlans: extra.notifyPlans ?? true,
    notifyFollows: extra.notifyFollows ?? true,
    notifyPartnerTags: extra.notifyPartnerTags ?? true,
    notifyLogReminders: extra.notifyLogReminders ?? true,
    notifyTeam: extra.notifyTeam ?? true,
    // Each falls back to the old single switch, exactly as the database does
    // (db/varsity_push_kinds.sql), so the screen and the sender agree.
    notifyTeamPlan: extra.notifyTeamPlan ?? extra.notifyTeam ?? true,
    notifyTeamLineup: extra.notifyTeamLineup ?? extra.notifyTeam ?? true,
    notifyTeamNotes: extra.notifyTeamNotes ?? extra.notifyTeam ?? true,
    notifyGroupLogs: extra.notifyGroupLogs ?? true,
    sessions: [],
  };
}
