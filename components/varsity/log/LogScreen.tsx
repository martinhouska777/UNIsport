"use client";

/*
  Varsity LOG screen — where the athlete logs training.
  Connected to the coach's plan: today's PRESCRIBED sessions are listed first,
  each loggable in one tap (result + how it felt + note). Below that, "extra
  training" the athlete adds themselves, logged the normal manual way. The
  monitor scan lives INSIDE a session: tap the workout you did (or Add extra
  session), and an erg or bike session has its Scan button there (owner,
  2026-10-11).

  Logs belong to the athlete (lib/varsity/logStore.ts); teammates read them
  in the calendar while "Teammates see my calendar" is on. The editor is a
  full-screen sheet portalled to <body> (same pattern as the plan/notes editors,
  so its Save bar stays pinned). Colors are theme tokens; the per-category dot is
  a content color applied via inline style (rule-1 exception).
*/
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Button, { buttonClass } from "@/components/ui/Button";
import { notifyGroupLog } from "@/lib/push/client";
import Sheet from "@/components/varsity/Sheet";
import { createPortal } from "react-dom";
import ThemeProvider from "@/components/ThemeProvider";
import { useVarsityTheme } from "@/components/varsity/useVarsityTheme";
import { useAppState } from "@/components/AppState";
import { fetchPlan, type Plan } from "@/lib/varsity/planStore";
import { sessionColor } from "@/lib/varsity/coachPlan";
import { logKindOf, prescribedForDay } from "@/lib/varsity/athleteHome";
import { kindColor } from "@/lib/varsity/home";
import {
  sessionLabel,
  logCategoryMeta,
  logKindMeta,
  ownKindOf,
  logFieldsFor,
  flexOptions,
  extraOptions,
  ptOption,
  subOptions,
  sheetKeyOf,
  intensities,
  intensityMeta,
  categoryMeta,
  type Category,
  toISO,
  type FlexOption,
  type Session,
  type Period,
} from "@/lib/varsity/coachPlan";
import { estimateForSession, flexMinutes } from "@/lib/varsity/logParse";
import { loggedLine } from "@/lib/varsity/loggedLine";
import { scanErgPhoto, minutesToClock, fileToDataUrl } from "@/lib/varsity/ergScan";
import { deriveSplitSec, deriveTotalSec } from "@/lib/varsity/ergMath";
import { fetchAthleteProfile, fetchCheckIns, saveCheckIn } from "@/lib/varsity/athleteProfile";
import {
  SCALE,
  checkInIsDone,
  checkInSummary,
  emptyCheckIn,
  scoreQuestions,
  sleepLabel,
  sleepOptions,
  type CheckIn,
} from "@/lib/varsity/checkIn";
import { shareResult, unshareResult, intervalsFromScan } from "@/lib/varsity/resultsStore";
import { uploadErgPhoto, logPhotoUrl } from "@/lib/varsity/ergPhotos";
import type { ErgScanInterval, ScanResult } from "@/lib/varsity/ergScan";
import {
  fetchLogsInRange,
  savePlanLog,
  saveExtraLog,
  updateLog,
  deleteLog,
  attachLogPhoto,
  detachLogPhoto,
  loadPendingDraft,
  keepPendingDraft,
  clearPendingDraft,
  LOG_DAYS_BACK,
  effortOptions,
  type LogEntry,
  type LogDraft,
} from "@/lib/varsity/logStore";
import {
  IconTrophy,
  IconCamera,
  IconImage,
  IconSparkle,
  IconPlus,
  IconCheck,
  IconCheckCircle,
  IconArrowLeft,
  IconClock,
  IconX,
} from "@/components/icons";
import { markColor } from "@/lib/colorMarks";
import { teamZoneColor } from "@/lib/varsity/teamColors";
import KindTag from "@/components/varsity/KindTag";
import SessionInfo from "@/components/varsity/SessionInfo";
import DetailRow, { detailRowInput } from "@/components/ui/DetailRow";
import { Toggle } from "@/components/onboarding/controls";
import { useMembership } from "@/components/varsity/useMembership";
import { useWinterConfig } from "@/components/varsity/winter/useWinter";
import {
  activitiesOfType,
  addDays,
  canOneToOne,
  crossColor,
  crossLeft,
  fmtPoints,
  inEvent,
  isoToday,
  isRunning,
  sessionPoints,
  teamOf,
  weekOf,
  weekStart,
  type WpLog,
} from "@/lib/varsity/winterPoints";
import { logToWp } from "@/lib/varsity/winterPointsStore";

/* category → label + content color for the dot. Lives in the data layer
   (lib/varsity/coachPlan.ts) so no color literal sits in this component. */
const catMeta: Record<string, { label: string; color: string }> = logCategoryMeta;
const extraCategories = extraOptions;

/*
  AN EXTRA SESSION NAMES ITSELF (owner, 2026-12-05: "when i click erg i can put
  there ut 2 and the name i dont need to fill it will preset from what i will
  write like 50 mins 10k erg ut 2"). Erg and water pick a zone (UT2, UT1, Hard,
  the plan's own), and the name is built the way the coach writes a session:
  the distance, or the minutes when there is none, then the zone ("10k UT2",
  "50' UT1"). The kind is the tag beside it and the minutes the line under it,
  so neither is said twice. Typing in the field takes over the name.
*/
/* Erg, Water, Bike and Run ask the zone, and it is needed to save (owner,
   2026-12-05: "bike is grey it should be green if its ut 2", "make people so
   they need to put there zone to save it and mark it by star what is needed").
   It is kept on the log and colours it the way the plan's sessions are. */
const zoneCategories = new Set(["erg", "water", "bike", "run"]);
const hasZone = (category: string) => zoneCategories.has(category);
/* The red star on what has to be filled in before Save (NO-SLOP 8). */
const Req = () => (
  <span className="ml-1 text-danger" title="Required">
    *
  </span>
);
function autoTitle(category: string, minutes: string, metres: string, zone: string | null, sub: string | null): string {
  // Cross training is named by what you write, never built for you.
  if (isCross(category, sub)) return "";
  const m = Number(metres) || 0;
  const min = Number(minutes) || 0;
  const amount =
    logFieldsFor(category).metres && m > 0
      ? m >= 1000
        ? `${Math.round(m / 100) / 10}k`
        : `${m}m`
      : min > 0
        ? `${min}'`
        : "";
  const zoneLabel = zone && hasZone(category) ? (intensityMeta[zone as keyof typeof intensityMeta]?.label ?? zone) : "";
  const kind = catMeta[category]?.label ?? "Session";
  // The sheet's choice names it when there is no zone ("45' Road bike", "20' Core"),
  // and physical therapy its own name ("45' Physical therapy").
  const subLabel = sub ? (subLabelOf(category, sub) ?? "") : category === "pt" ? kind : "";
  if (amount) return [amount, zoneLabel || subLabel].filter(Boolean).join(" ");
  if (zoneLabel) return [kind, zoneLabel].join(" ");
  return subLabel || kind;
}
/* Other, Cross training (owner, 2026-12-07: "people need to write there what
   they did"): the name is required and typed by hand, on a flex day too. */
const isCross = (category: string, sub: string | null) => category === "other" && sub === "cross";
const subLabelOf = (category: string, sub: string) =>
  subOptions[category as keyof typeof subOptions]?.find((o) => o.key === sub)?.label ??
  [...extraOptions, ...flexOptions].find((o) => o.sub === sub && o.category === category && !subOptions[o.category])?.label;
/* What the session counts as in winter points, from Type and the choice under it. */
function sheetKey(category: string, zone: string | null, sub: string | null): string | null {
  if (category === "erg") return zone === "UT1" ? "ut1" : zone === "hard" ? "hard" : "erg";
  if (category === "run") return "run";
  if (category === "pt") return "pt";
  if (category === "weights") return sub ?? "weights";
  if (subOptions[category as keyof typeof subOptions]) return sub ?? subOptions[category as keyof typeof subOptions]![0].key;
  return null;
}
const keyOfActivity = sheetKeyOf;
/* A FLEX day is the coach saying "train how you like", so the plan itself cannot
   say what the session was — the athlete does, and that answer is what the
   calendar counts. Which is why a logged flex day never stays category "flex".
   Erg belongs there too: "train how you like" is very often answered with an
   easy paddle on the machine, and leaving it out meant that session had to be
   filed as "Other" and lost its name in the calendar. The list, with Small
   boats, is data (coachPlan → flexOptions). */
const flexCategories = flexOptions;
/* One line for a saved log: what was done, never how it felt (loggedLine.ts). */
const summaryOf = loggedLine;

function Dot({ color }: { color: string }) {
  return <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: markColor(color) }} />;
}

/* A plan colour taken dark enough to read as words on white — what Home's
   session cards hand their tag (KindTag). */
const kindMark = (color: string) => markColor(color) ?? color;

function SectionLabel({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-2 flex items-center justify-between px-0.5">
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{children}</span>
      {hint && <span className="text-[11px] text-muted">{hint}</span>}
    </div>
  );
}

/* ─────────────────────────  editor (portal)  ───────────────────────── */
export type EditorState =
  | { mode: "plan"; period: Period; dayKey: string; session: Session; existing?: LogEntry }
  | { mode: "extra"; existing?: LogEntry };

export function LogEditor({
  state,
  athleteId,
  logDate: openedOn,
  minDate,
  maxDate,
  onClose,
  onSaved,
}: {
  state: EditorState;
  athleteId: string;
  logDate: string;
  minDate: string;
  maxDate: string;
  onClose: () => void;
  onSaved: (savedOn: string) => void;
}) {
  const vTheme = useVarsityTheme();
  const existing = state.existing;
  // The day this workout is logged on: the day open on the tab, switchable to
  // an earlier one at the top right (owner, 2026-12-05).
  const [logDate, setLogDate] = useState(openedOn);
  // For a planned session with no log yet, pre-fill minutes/metres from the plan.
  // A flex day's words often list choices ("60' erg, 75' bike, 50' run"), and
  // adding them up opened the captain's pair row at 185 min and 48,250 m: there
  // only the minutes, and only when the words name one amount ("3x15' UT1" is 45),
  // so a plan session logged straight from the plan counts (owner, 2026-12-07).
  const isFlex = state.mode === "plan" && state.session.category === "flex";
  const est =
    state.mode === "plan" && !existing
      ? isFlex
        ? { minutes: flexMinutes(state.session.description), metres: null }
        : estimateForSession(state.session)
      : null;
  const numStr = (n: number | null | undefined) => (n != null ? String(n) : "");
  // What the form would open with from the plan / the saved log alone.
  const defaults = {
    title: existing?.title ?? (state.mode === "plan" ? sessionLabel(state.session) : ""),
    // A flex day opens with no Type picked: Run, the first chip, used to be
    // picked for you, and a plan UT1 done on the erg went in as a run.
    category:
      existing?.category ??
      (state.mode === "plan" ? (state.session.category === "flex" ? "" : state.session.category) : "erg"),
    minutes: numStr(existing?.minutes ?? est?.minutes),
    metres: numStr(existing?.metres ?? est?.metres),
    split: existing?.split ?? "",
    note: existing?.note ?? "",
    effort: existing?.effort ?? null,
  };
  // The same shape, filled from a draft that failed to save last time.
  const fieldsOf = (d: LogDraft) => ({
    title: d.title,
    category: d.category ?? defaults.category,
    minutes: numStr(d.minutes),
    metres: numStr(d.metres),
    split: d.split ?? "",
    note: d.note,
    effort: d.effort,
  });
  /*
    WHICH SLOT THIS EDITOR IS FOR, so a failed save can be parked on the phone
    and picked back up by the next editor for the same session (logStore →
    keepPendingDraft). A draft is restored ONCE, when the editor opens, and the
    form starts from it instead of the plan.
  */
  const slot =
    state.mode === "plan" ? state.dayKey : existing ? `extra:${existing.id}` : `extra:new:${openedOn}`;
  const [restored, setRestored] = useState<LogDraft | null>(() => loadPendingDraft(athleteId, slot));
  const start = restored ? fieldsOf(restored) : defaults;
  const [title, setTitle] = useState(start.title);
  const [category, setCategory] = useState<string>(start.category);
  // A new extra session names itself until the field is typed in (autoTitle).
  const [autoName, setAutoName] = useState(state.mode === "extra" && !existing && !start.title.trim());
  // On a flex day, what the Cross training was (Log workout uses its name field).
  const [did, setDid] = useState(
    isFlex && keyOfActivity((restored ?? existing)?.wpActivity) === "cross" ? start.title : "",
  );
  /* Zone and the sheet's choice under Type start from the saved log's activity
     (keyOfActivity), and from the first choice on a new one; undefined until
     tapped, so a tap that clears a zone stays cleared. */
  const [zonePick, setZone] = useState<string | null | undefined>(undefined);
  const [subPick, setSub] = useState<string | null | undefined>(undefined);
  /* WHAT THIS KIND OF SESSION ASKS, from data (coachPlan → logFields): water is
     Minutes and Metres, weights is Minutes, a bike's split is per 1000 m, a
     run's is a pace per km (owner, 2026-10-11). */
  const fields = logFieldsFor(category);
  const [minutes, setMinutes] = useState<string>(start.minutes);
  const [metres, setMetres] = useState<string>(start.metres);
  const [split, setSplit] = useState<string>(start.split);
  const [note, setNote] = useState(start.note);
  // One line until there's more to show, then as tall as the text — so a
  // scanned "18:42 · r24 · 250W" or a note opened to edit is never cut off.
  const noteRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = noteRef.current;
    if (!el) return;
    el.style.height = "auto";
    // + the border: the box is border-box, scrollHeight stops inside it.
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [note]);
  // How hard it felt, 1–5; null until tapped, and a second tap clears it.
  const [effort, setEffort] = useState<number | null>(start.effort);
  // Winter points (lib/varsity/winterPoints.ts): the published event, and this
  // session's activity and heart rate. Heart rate starts on, as in the preview.
  const { membership } = useMembership();
  const { config: wp } = useWinterConfig(membership ? membership.teamId : undefined);
  const [wpAct, setWpAct] = useState<string | null>(existing?.wpActivity ?? null);
  const savedKey = keyOfActivity(existing?.wpActivity, wp?.acts);
  const zone =
    zonePick !== undefined
      ? zonePick
      : (existing?.intensity ?? (savedKey === "ut1" ? "UT1" : savedKey === "hard" ? "hard" : null));
  const subList = subOptions[category as keyof typeof subOptions];
  const sub =
    subPick !== undefined
      ? subPick
      : category === "weights"
        ? savedKey === "core" || savedKey === "stretch"
          ? savedKey
          : null
        : subList
          ? subList.some((o) => o.key === savedKey)
            ? savedKey
            : isFlex && category === "water"
              ? "small"
              : subList[0].key
          : null;
  // Watt bike and Road bike have no monitor the scan reads: a plain photo instead.
  const photoMode = category === "bike" && sub !== "berg" ? "add" : fields.photo;
  const [heartRate, setHeartRate] = useState<boolean>(existing?.heartRate ?? true);
  /* LOGGED 1:1 (owner, 2026-12-09: "make each workout except rowing an option
     to be logged as 1:1 aswell like the bike or run there will be option to log
     1:1 and people will see how many from the 200 points per week they have
     left", look C: "build c but put the 155 on right next to the 1:1"). A run, a
     bike, a ski or miscellaneous cardio shows two tiles, itself and 1:1, each
     with what it scores, and the 1:1 tile the week's cross-training minutes
     still free. Nothing is picked for you: it opens on the activity itself. */
  const [oneToOne, setOneToOne] = useState<boolean>((restored ?? existing)?.wpOneToOne ?? false);
  // Your other sessions that week, for the minutes left (this one left out).
  const wpWeekToday = isoToday();
  const wpLive =
    !!wp && isRunning(wp, wpWeekToday) && inEvent(wp, logDate, wpWeekToday) && !!teamOf(wp, athleteId);
  const wpWeekFrom = wp && wpLive ? weekStart(wp, weekOf(wp, logDate)) : "";
  const [weekLogs, setWeekLogs] = useState<{ from: string; logs: WpLog[] } | null>(null);
  useEffect(() => {
    if (!wpWeekFrom) return;
    let active = true;
    fetchLogsInRange(athleteId, wpWeekFrom, addDays(wpWeekFrom, 6)).then((logs) => {
      if (active) setWeekLogs({ from: wpWeekFrom, logs: logs.map(logToWp) });
    });
    return () => {
      active = false;
    };
  }, [athleteId, wpWeekFrom]);
  const crossMinutesLeft =
    wp && wpWeekFrom && weekLogs?.from === wpWeekFrom
      ? crossLeft(
          wp,
          athleteId,
          weekLogs.logs.filter((l) => l.id !== existing?.id),
          logDate,
          wpWeekToday,
        )
      : null;
  /* PHYSICAL THERAPY IS A TYPE ONLY WHILE YOUR STATUS IS INJURED (owner,
     2026-12-07: "the status for the people must be injured so normal people
     wont have the option to log it"), or on a log already saved as it. It goes
     after Other, so the chips still fit three rows. */
  const [injured, setInjured] = useState(false);
  useEffect(() => {
    if (state.mode !== "extra") return;
    let active = true;
    fetchAthleteProfile(athleteId).then((b) => {
      if (active) setInjured(b.profile.status === "Injured");
    });
    return () => {
      active = false;
    };
  }, [state.mode, athleteId]);
  const typeChoices =
    injured || existing?.category === "pt" ? [...extraCategories, ptOption] : extraCategories;
  const [busy, setBusy] = useState(false);
  // A save that didn't land. Shown in red above the Save bar with the form
  // still full — it used to go to the console only, and the sheet just sat
  // there looking saved.
  const [saveError, setSaveError] = useState<string | null>(null);
  const fromPlan = !!est && (est.minutes != null || est.metres != null) && !restored;

  // "That's not what I meant to keep": drop the parked draft and start over
  // from the plan / the saved log, the way the editor would have opened.
  const discardRestored = () => {
    clearPendingDraft(athleteId, slot);
    setRestored(null);
    setTitle(defaults.title);
    setDid(isFlex && keyOfActivity(existing?.wpActivity) === "cross" ? defaults.title : "");
    setAutoName(state.mode === "extra" && !existing && !defaults.title.trim());
    setZone(null);
    setCategory(defaults.category);
    setMinutes(defaults.minutes);
    setMetres(defaults.metres);
    setSplit(defaults.split);
    setNote(defaults.note);
    setEffort(defaults.effort);
  };

  // Monitor photo scan (erg and bike, `fields.scan`) → fills the fields via Claude vision.
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  // A read that filled the form: the button becomes "Scan again", and a sure
  // read puts a green "Done" under it (an unsure one shows its warning instead).
  const [scanFilled, setScanFilled] = useState(false);
  /*
    What the scan produced beyond the three visible fields. Rate and watts have
    no field of their own (they go in the note); the per-interval rows have no
    field at all; and `image` is the photo itself, which is kept with the saved
    session (and with the result, on a team workout). None of it survives a manual edit with no
    fresh scan — which is honest: the row then says exactly what was last saved.
  */
  const [scanned, setScanned] = useState<{
    strokeRate: number | null;
    watts: number | null;
    monitor: string | null;
    intervals: ErgScanInterval[];
    image: string | null;
  }>({ strokeRate: null, watts: null, monitor: null, intervals: [], image: null });

  /*
    A PLAIN PHOTO, on every kind of session where one makes sense (owner,
    2026-10-11: "bike, erg, run — everywhere that it makes sense, not lift").
    The erg's photo is its monitor scan; the rest add one here. One per
    session: it is kept the way a scan's photo is (log-photos, attached on
    SAVE), so it opens from the session for the rower and their coach.
  */
  const photoRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(null); // a new one, not yet saved
  const [photoBusy, setPhotoBusy] = useState(false);
  const [dropPhoto, setDropPhoto] = useState(false); // the saved one, taken off
  // A scanned session's photo is the same saved photo, so it shows again when the log reopens.
  const savedPhotoPath = photoMode && !dropPhoto ? (existing?.photoPath ?? null) : null;
  const [savedPhoto, setSavedPhoto] = useState<{ path: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!savedPhotoPath) return;
    let active = true;
    logPhotoUrl(savedPhotoPath).then((url) => active && setSavedPhoto({ path: savedPhotoPath, url }));
    return () => {
      active = false;
    };
  }, [savedPhotoPath]);
  const savedUrl = savedPhotoPath && savedPhoto?.path === savedPhotoPath ? savedPhoto.url : null;
  const shownPhoto = photo ?? savedUrl;
  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    setPhotoBusy(true);
    fileToDataUrl(file)
      .then(setPhoto)
      .catch((e) => console.error("photo:", e))
      .finally(() => setPhotoBusy(false));
  };
  const removePhoto = () => {
    setPhoto(null);
    if (existing?.photoPath) setDropPhoto(true);
  };

  /*
    A SECOND ERG PICTURE (owner, 2026-12-07: "people can upload 2 pictures of
    erg normal way not the ai"): Add picture under the Scan fills the first
    place, then this one. The scan only ever reads the first.
  */
  const [photo2, setPhoto2] = useState<string | null>(null); // a new second one, not yet saved
  const [dropPhoto2, setDropPhoto2] = useState(false); // the saved second one, taken off
  const savedPhotoPath2 = photoMode === "scan" && !dropPhoto2 ? (existing?.photoPath2 ?? null) : null;
  const [savedPhoto2, setSavedPhoto2] = useState<{ path: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!savedPhotoPath2) return;
    let active = true;
    logPhotoUrl(savedPhotoPath2).then((url) => active && setSavedPhoto2({ path: savedPhotoPath2, url }));
    return () => {
      active = false;
    };
  }, [savedPhotoPath2]);
  const savedUrl2 = savedPhotoPath2 && savedPhoto2?.path === savedPhotoPath2 ? savedPhoto2.url : null;
  const removePhoto2 = () => {
    setPhoto2(null);
    if (existing?.photoPath2) setDropPhoto2(true);
  };

  /*
    TEAM WORKOUT: the coach flagged this session, so saving it also puts the
    result on the squad's board (lib/varsity/resultsStore.ts). The athlete's own
    log stays private either way — this is the one piece that is shared. The
    editor no longer spells that out (owner, 2026-10-11); the Log tab's
    "Team board" tag on the session is what says it.
  */
  const teamWorkout = state.mode === "plan" && !!state.session.teamWorkout;
  // Name and body weight for the board row, read once so Save stays instant.
  // The weight is a SNAPSHOT: watts-per-kilo should use the weight they pulled
  // this piece at, not whatever the profile says months later.
  const [me, setMe] = useState<{ name: string; weightKg: number | null }>({
    name: "",
    weightKg: null,
  });
  useEffect(() => {
    if (!teamWorkout) return;
    let active = true;
    fetchAthleteProfile(athleteId).then((b) => {
      if (active) setMe({ name: b.name, weightKg: b.profile.weightKg });
    });
    return () => {
      active = false;
    };
  }, [teamWorkout, athleteId]);

  const isExtra = state.mode === "extra";
  // What a finished scan does to the form. Always reached from a `.then`.
  const applyScan = useCallback(
    ({ result, error, image }: ScanResult) => {
      setScanning(false);
      if (error || !result) {
        // Keep the photo even when the read failed — an unreadable screen is
        // exactly the one a human needs to look at.
        setScanned({ strokeRate: null, watts: null, monitor: null, intervals: [], image: image ?? null });
        setScanFilled(false);
        setScanMsg(
          error === "unconfigured"
            ? "Photo scanning isn't switched on yet. Enter the numbers by hand."
            : error === "network"
              ? "No signal, couldn't send the photo. Enter the numbers by hand, or try again."
              : "Couldn't read that photo. Enter the numbers by hand.",
        );
        return;
      }
      setScanned({
        strokeRate: result.strokeRate,
        watts: result.avgWatts,
        monitor: result.monitor,
        intervals: result.intervals ?? [],
        image: image ?? null,
      });
      if (result.totalMinutes != null) setMinutes(String(Math.round(result.totalMinutes)));
      if (result.totalMetres != null) setMetres(String(result.totalMetres));
      if (result.splitPer500) setSplit(result.splitPer500);
      // The BikeErg paces per 1000 m and the reader returns no rowing split for
      // it (ergRead.ts), so the bike's split is worked out from time and metres.
      else if (category === "bike" && result.totalMinutes != null && result.totalMetres)
        setSplit(minutesToClock((result.totalMinutes * 1000) / result.totalMetres));
      // An extra session that came straight off a monitor photo has no title
      // yet; give it the honest one so Save isn't held up by an empty field.
      if (isExtra) setTitle((prev) => prev.trim() || (catMeta[category]?.label ?? "Erg"));
      // The minutes field is whole-number, so keep the exact time + rate + watts in the note.
      const bits: string[] = [];
      if (result.totalMinutes != null) bits.push(minutesToClock(result.totalMinutes));
      if (result.strokeRate != null) bits.push(`r${result.strokeRate}`);
      if (result.avgWatts != null) bits.push(`${result.avgWatts}W`);
      if (bits.length) setNote((prev) => [bits.join(" "), prev].filter(Boolean).join(", "));
      setScanFilled(true);
      // A sure read needs no words beyond "Done" (drawn below). An unsure one
      // keeps its warning instead: that is something the rower has to act on.
      setScanMsg(result.confident ? null : "Read it, but check the numbers.");
    },
    [isExtra, category],
  );
  // The in-editor camera button: mark the read as under way, then read.
  const handleScan = (file: File | undefined) => {
    if (!file) return;
    setScanning(true);
    setScanMsg(null);
    setScanFilled(false);
    void scanErgPhoto(file).then(applyScan);
  };
  /*
    THE MONITOR PHOTO WITHOUT THE READ (owner, 2026-12-05: "people can log
    manually and add picture so it doesnt use ai all the time"): the picture is
    kept as the session's photo, the numbers are typed by hand.
  */
  const plainRef = useRef<HTMLInputElement>(null);
  const firstIn = !!(scanned.image ?? savedPhotoPath);
  const secondIn = !!(photo2 ?? savedPhotoPath2);
  // Two can be picked at once from the gallery; each goes to a place still open.
  const addPlainPictures = (files: FileList | null) => {
    const open = [...(firstIn ? [] : [1]), ...(secondIn ? [] : [2])];
    const picks = Array.from(files ?? []).slice(0, open.length);
    if (!picks.length) return;
    setPhotoBusy(true);
    Promise.all(picks.map((file) => fileToDataUrl(file)))
      .then((images) => {
        images.forEach((image, i) => {
          if (open[i] === 1) setScanned((prev) => ({ ...prev, image }));
          else setPhoto2(image);
        });
        setScanMsg(null);
      })
      .catch((e) => console.error("photo:", e))
      .finally(() => setPhotoBusy(false));
  };

  /*
    THE SAME LOOK AS THE STUDENT "LOG SESSION" (owner, 2026-10-01: "make it
    similar the colors and consistent with the other part of the app"). Every
    field and group is white on the page, like a card — the grey boxes this
    editor had were the one place left where a block on the page was grey.
    The options INSIDE a white card are white too, with a hairline (owner,
    2026-10-11: the grey tiles were "the old colour palette"), and the one you
    picked is the school colour's pale tint.
  */
  const inputCls =
    "w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base text-text outline-none focus:border-primary placeholder:text-faint";
  const labelCls = "mb-2 mt-6 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted";
  const pick = (on: boolean) =>
    on ? "border-primary bg-primary-tint text-primary" : "border-border bg-surface text-text";

  // One photo tile: the picture with an × to take it off.
  const photoTile = (src: string, onRemove: () => void) => (
    <div className="relative aspect-square overflow-hidden rounded-xl border border-border bg-surface-2">
      {/* A data URL or a signed storage url — neither goes through next/image. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Session photo" className="h-full w-full object-cover" />
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove photo"
        className="tap44 press-icon absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-background/80 text-text backdrop-blur hover:text-danger"
      >
        <IconX size={11} />
      </button>
    </div>
  );

  // The type chips. An extra log picks from everything; a flex day picks from
  // what a flex day can be. The dot is the colour the calendar draws it in.
  /* THE CHIPS FIT THREE ROWS ON ANY PHONE (owner, 2026-12-07: "in type it will
     fit in 3 rows", then "surely you can make it adaptable"). Their sides follow
     the box's width: 14px from a 390px phone up, as they always were, and a
     little less on a narrower one, so Bike, Other and Physical therapy still
     share the last row down to a 340px-wide screen. */
  const chipSides = { paddingInline: "clamp(5px, calc(13cqw - 29.16px), 14px)" };
  const typeGrid = (options: readonly FlexOption[]) => (
    <div
      className="flex flex-wrap gap-2 rounded-2xl border border-border bg-surface p-3"
      style={{ containerType: "inline-size" }}
    >
      {options.map(({ category: c, label, sub: own, color }) => (
        <button
          key={`${c}:${own ?? ""}`}
          type="button"
          onClick={() => {
            setCategory(c);
            setSub(own ?? subOptions[c as keyof typeof subOptions]?.[0]?.key ?? null);
          }}
          aria-pressed={typeOn(options, c, own)}
          style={chipSides}
          className={`tap44 flex items-center gap-1.5 rounded-full border py-2 text-[13px] font-medium ${pick(
            typeOn(options, c, own),
          )}`}
        >
          <Dot color={color ?? catMeta[c].color} />
          {label ?? catMeta[c].label}
        </button>
      ))}
    </div>
  );
  // A chip with its own choice (Core, Small boats) is on only with that choice.
  const typeOn = (options: readonly FlexOption[], c: string, own: string | undefined) =>
    category === c &&
    (own ? sub === own : !options.some((o) => o.category === c && o.sub && o.sub === sub));
  /* The sheet's choices under the picked Type (Big boat or Small boats, the three
     bikes, Miscellaneous cardio, Cross country ski or Cross training), unless the
     chip already is one. */
  const subRow = (options: readonly FlexOption[]) => {
    const chip = options.find((o) => typeOn(options, o.category, o.sub));
    if (!subList || chip?.sub) return null;
    return (
      <div className="mt-2 flex flex-wrap gap-2 rounded-2xl border border-border bg-surface p-3">
        {subList.map((o) => (
          <button
            key={o.key}
            type="button"
            onClick={() => setSub(o.key)}
            aria-pressed={sub === o.key}
            className={`tap44 flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-medium ${pick(
              sub === o.key,
            )}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    );
  };
  const zoneRow = (
    <>
    <div className={labelCls}>
      Zone
      <Req />
    </div>
    <div className="flex flex-wrap gap-2 rounded-2xl border border-border bg-surface p-3">
      {intensities.map((z) => (
        <button
          key={z}
          type="button"
          onClick={() => setZone(zone === z ? null : z)}
          aria-pressed={zone === z}
          className={`tap44 flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-medium ${pick(
            zone === z,
          )}`}
        >
          <Dot color={teamZoneColor(z) ?? intensityMeta[z].color} />
          {intensityMeta[z].label}
        </button>
      ))}
    </div>
    </>
  );

  /* A PICTURE IS NEEDED TO SAVE, on every kind but Core and Stretching (owner,
     2026-12-06: "make it so the picture is required in order to log the workoout
     except core and stretching"): the monitor scanned or a picture added, or the
     one already saved with the log. */
  const needsPicture = !(category === "weights" && (sub === "core" || sub === "stretch"));
  const hasPicture =
    photoMode === "scan" ? firstIn || secondIn : photoMode === "add" ? !!(photo ?? savedPhotoPath) : true;
  // What the name field shows and Save sends: the built name until typed over.
  const shownTitle = autoName ? autoTitle(category, minutes, metres, zone, sub) : title;
  // Where the zone is asked (a workout of your own, or a flex day's), it is needed.
  const asksZone = (state.mode === "extra" || isFlex) && hasZone(category);
  const flexCross = isFlex && isCross(category, sub);

  // Winter points: what this session counts as. `wpActs` is empty outside the event.
  const wpToday = isoToday();
  const wpActs =
    wp && isRunning(wp, wpToday) && inEvent(wp, logDate, wpToday) && teamOf(wp, athleteId)
      ? activitiesOfType(wp, category)
      : [];
  // Where Type is asked, Type and the choice under it say what it counts as. An
  // erg session the coach prescribed counts as its zone: UT1 is Erg UT1, Hard is
  // a hard workout (it used to fall to Erg UT2 unless Counts as was changed).
  const wpKey =
    state.mode === "extra" || isFlex
      ? sheetKey(category, zone, sub)
      : state.mode === "plan" && category === "erg"
        ? sheetKey(category, state.session.intensity ?? null, null)
        : null;
  const keyed = wpKey ? wpActs.find((a) => keyOfActivity(a.id, wp?.acts) === wpKey) : undefined;
  // A saved log keeps the sheet's key ("ut1"), the event may hold it under its own id.
  const wpPick =
    keyed ?? wpActs.find((a) => a.id === wpAct || keyOfActivity(a.id, wp?.acts) === wpAct) ?? wpActs[0] ?? null;
  const askCountsAs = wpActs.length > 1 && !keyed;
  // 1:1, where the activity can be: shown once the week's minutes left are known.
  const offerOneToOne = !!wp && canOneToOne(wpPick, wp.lim) && crossMinutesLeft !== null;
  const oneToOneOn = offerOneToOne && oneToOne;
  const wpPoints =
    wp && wpPick && offerOneToOne ? sessionPoints(wp, wpPick, Number(minutes) || 0, crossMinutesLeft ?? 0) : null;
  // 1:1 asks heart rate, the way Cross training does.
  const askHeartRate = !!wpPick && (wpPick.hr || oneToOneOn);
  // What the points are counted from is needed to save: the minutes, or the
  // metres on the water, so a session never goes in at 0 for a blank box.
  const needMinutes = wpPick?.per === "min";
  const needMetres = wpPick?.per === "km" && fields.metres;
  const valid =
    category !== "" &&
    (state.mode === "plan" || shownTitle.trim().length > 0) &&
    (!flexCross || did.trim().length > 0) &&
    (!asksZone || !!zone) &&
    (!needsPicture || hasPicture) &&
    (!needMinutes || Number(minutes) > 0) &&
    (!needMetres || Number(metres) > 0);

  // The form as a record, exactly what Save sends and what a failed save parks.
  const currentDraft = (): LogDraft => ({
    logDate,
    period: state.mode === "plan" ? state.period : null,
    dayKey: state.mode === "plan" ? state.dayKey : null,
    source: state.mode,
    title: flexCross
      ? did.trim()
      : shownTitle.trim() || (state.mode === "plan" ? sessionLabel(state.session) : "Extra session"),
    category,
    minutes: minutes.trim() ? Number(minutes) : null,
    // A row that isn't asked isn't kept (weights has no metres, water no split,
    // and a type switched over drops what the new type doesn't ask).
    metres: fields.metres && metres.trim() ? Number(metres) : null,
    split: fields.split ? split.trim() || null : null,
    effort,
    note: note.trim(),
    // The zone: the one picked here, or the plan's own for a prescribed session.
    intensity: asksZone
      ? zone
      : state.mode === "plan" && !isFlex && categoryMeta[state.session.category as Category]?.hasIntensity
        ? (state.session.intensity ?? null)
        : null,
    // Only while winter points shows here, so nothing else ever sends the columns.
    // Outside the event the sheet's choice is still kept, so the log reopens on it.
    ...(wpPick
      ? { wpActivity: wpPick.id, heartRate: askHeartRate ? heartRate : null, wpOneToOne: oneToOneOn }
      : wpKey
        ? { wpActivity: wpKey, heartRate: null }
        : {}),
  });

  // Back. After a failed save the draft is already parked; but anything typed
  // since the red line appeared should be parked too, so Back keeps the latest.
  const close = () => {
    if (saveError) keepPendingDraft(athleteId, slot, currentDraft());
    onClose();
  };

  const save = async () => {
    setBusy(true);
    setSaveError(null);
    const draft = currentDraft();
    const res =
      state.mode === "plan"
        ? await savePlanLog(athleteId, draft)
        : existing
          ? await updateLog(athleteId, existing.id, draft)
          : await saveExtraLog(athleteId, draft);
    if (res.error) {
      setBusy(false);
      console.error("save log:", res.error);
      // Parked on the phone: backing out now loses nothing, and the next
      // editor for this session opens with these numbers in it.
      keepPendingDraft(athleteId, slot, draft);
      setSaveError(
        "Couldn't save. Check your signal and try again.",
      );
      return;
    }
    clearPendingDraft(athleteId, slot);

    // A scanned session keeps its photo, for the rower and their coach to open
    // from the session. Uploaded on SAVE, not on scan, so an abandoned edit never
    // leaves an orphan image behind. Runs alongside the board below.
    // A plain photo (every other kind but weights) goes the same way; one taken
    // off comes off the saved session too.
    const image = photoMode === "scan" ? scanned.image : photoMode === "add" ? photo : null;
    const keepPhoto = !res.id
      ? Promise.resolve()
      : image
        ? attachLogPhoto(athleteId, res.id, image)
        : dropPhoto && existing?.photoPath
          ? detachLogPhoto(athleteId, res.id)
          : Promise.resolve();
    // The erg's second picture. A log that is no longer an erg loses it.
    const keepPhoto2 = !res.id
      ? Promise.resolve()
      : photoMode === "scan" && photo2
        ? attachLogPhoto(athleteId, res.id, photo2, 2)
        : (photoMode !== "scan" || dropPhoto2) && existing?.photoPath2
          ? detachLogPhoto(athleteId, res.id, 2)
          : Promise.resolve();

    // Team workout → also put this on the squad board. The split is stored in
    // seconds so the board can rank without re-parsing text, and the time is
    // rebuilt from split × distance where possible (the Minutes field is whole
    // minutes, which is a quarter of a minute out on a 2K).
    if (state.mode === "plan" && state.session.teamWorkout) {
      const splitSec = deriveSplitSec(draft.split, draft.minutes, draft.metres);
      const totalSec = deriveTotalSec(splitSec, draft.metres, draft.minutes);
      // The photo is uploaded on SAVE, not on scan, so an abandoned edit never
      // leaves an orphan image in the bucket. A failed upload is not a failed
      // save: the result still goes up, just without its picture.
      const photoPath = scanned.image
        ? await uploadErgPhoto(athleteId, state.dayKey, scanned.image)
        : null;
      const shared = await shareResult(athleteId, {
        dayKey: state.dayKey,
        athleteName: me.name,
        minutes: totalSec != null ? totalSec / 60 : draft.minutes,
        metres: draft.metres,
        split: draft.split,
        splitSec,
        strokeRate: scanned.strokeRate,
        watts: scanned.watts,
        weightKg: me.weightKg,
        monitor: scanned.monitor,
        photoPath,
        intervals: intervalsFromScan(scanned.intervals),
        note: draft.note,
      });
      // The private log is already saved; a board that refused the row is worth
      // knowing about but must not look like the log failed.
      if (shared.error) console.error("share result:", shared.error);
    }
    await Promise.all([keepPhoto, keepPhoto2]);

    // A NEW session tells the others in your group (owner, 2026-12-04). After
    // the photo, so whoever taps the push finds it there. An edit tells nobody.
    if (res.id && !existing) {
      notifyGroupLog(res.id, draft.minutes ? `${draft.title}, ${draft.minutes} min` : draft.title);
    }

    setBusy(false);
    onSaved(draft.logDate);
  };

  const remove = async () => {
    if (!existing) return;
    setBusy(true);
    await deleteLog(athleteId, existing.id);
    // A deleted session has no draft worth keeping.
    clearPendingDraft(athleteId, slot);
    // Deleting the log takes the result off the board with it — otherwise a
    // time stays up for a session its owner says they never did.
    if (state.mode === "plan" && state.session.teamWorkout) {
      await unshareResult(athleteId, state.dayKey);
    }
    setBusy(false);
    onSaved(logDate);
  };

  const overlay = (
    <div className="fixed inset-0 z-[60] flex h-dvh flex-col bg-background">
      {/* Header — the white bar and round back button of the student Log
          session (and every full screen there). */}
      <div className="column-pad flex flex-shrink-0 items-center gap-2.5 border-b border-border bg-surface px-3.5 py-3">
        <button
          type="button"
          onClick={close}
          aria-label="Back"
          className="tap44 press-icon flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-surface-2 text-text"
        >
          <IconArrowLeft size={16} />
        </button>
        <h1 className="text-base font-semibold text-text">
          {state.mode === "plan" ? "Log session" : existing ? "Edit session" : "Log workout"}
        </h1>
        {state.mode === "extra" && (
          <input
            type="date"
            value={logDate}
            min={minDate}
            max={maxDate}
            onChange={(e) => e.target.value && setLogDate(e.target.value)}
            aria-label="Date"
            className="ml-auto rounded-full border border-border bg-surface px-3 py-1.5 text-base font-medium text-text"
          />
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-8 pt-4">
        <div className="mx-auto w-full max-w-screen-sm">
          {/* The form opened from a draft that never saved. Say so, and offer
              the way back to a clean form — otherwise a wrong draft would sit
              in this slot for good. */}
          {restored && (
            <div
              role="status"
              className="mb-3 flex items-start gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5"
            >
              <p className="flex-1 text-[12px] font-semibold leading-snug text-text">Not saved last time</p>
              <button
                type="button"
                onClick={discardRestored}
                className="flex-shrink-0 text-[12px] font-semibold text-primary"
              >
                Discard
              </button>
            </div>
          )}
          {state.mode === "plan" ? (
            <>
              {/* The card you tapped on the tab, with the time and place it
                  leaves out: the stripe and tag in the session's colour, AM / PM
                  in the corner, the coach's words. */}
              <div className="relative overflow-hidden rounded-2xl border border-border bg-surface py-3 pr-3.5 pl-5">
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ background: markColor(sessionColor(state.session)) }}
                />
                <span className="absolute top-1.5 right-4 font-mono text-[9px] font-medium tracking-[0.14em] text-muted">
                  {state.period}
                </span>
                <KindTag label={sessionLabel(state.session)} color={kindMark(sessionColor(state.session))} />
                <div className="mt-2 flex items-center gap-1 text-[15px] font-semibold leading-snug text-text">
                  <span className="min-w-0">{state.session.description.trim() || sessionLabel(state.session)}</span>
                  {state.session.info && (
                    <SessionInfo
                      title={state.session.description.trim() || sessionLabel(state.session)}
                      info={state.session.info}
                      size={18}
                      className="-my-2"
                    />
                  )}
                </div>
                <div className="mt-1 flex items-center gap-1 text-[12px] text-muted">
                  <IconClock size={12} /> {state.session.time}
                  {state.session.location && `, ${state.session.location}`}
                </div>
                {/* No "Team workout" line here any more (owner, 2026-10-11:
                    "just the log session … cross that"). */}
              </div>
              {/* The coach said "train how you like" — this is where it gets a name,
                  and the name is what the calendar counts it as. */}
              {state.session.category === "flex" && (
                <>
                  <div className={labelCls}>
                    What did you do?
                    <Req />
                  </div>
                  {typeGrid(flexCategories)}
                  {hasZone(category) && zoneRow}
                  {subRow(flexCategories)}
                  {flexCross && (
                    <input
                      value={did}
                      onChange={(e) => setDid(e.target.value)}
                      aria-label="What did you do?"
                      className={`${inputCls} mt-2`}
                    />
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <div className={labelCls.replace("mt-6", "mt-0")}>
                What did you do?
                <Req />
              </div>
              {/* No autoFocus: this editor opens on a phone with wet hands,
                  often straight from the camera, and a keyboard over the form
                  is the wrong first move. Tap the field when you want to type. */}
              <input
                value={shownTitle}
                onChange={(e) => {
                  setAutoName(false);
                  setTitle(e.target.value);
                }}
                className={inputCls}
              />
              <div className={labelCls}>
                Type
                <Req />
              </div>
              {typeGrid(typeChoices)}
              {subRow(typeChoices)}
              {hasZone(category) && zoneRow}
            </>
          )}

          {/* The BikeErg monitor is the one bike screen the scan reads. */}
          {category && fields.scan && !(category === "bike" && sub !== "berg") && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleScan(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={scanning}
                /* Filled in the school colour, the look the Log tab's own Scan
                   button had (owner, 2026-10-11: "I want the rectangle to be red"). */
                className="mt-4 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-primary-live py-3.5 text-[14px] font-semibold text-primary-contrast shadow-md transition-transform duration-150 active:scale-[0.98] disabled:opacity-60"
              >
                <IconCamera size={20} />
                {scanning ? "Reading photo…" : scanFilled ? "Scan again" : fields.scan}
                {/* The AI mark (owner, 2026-12-05: "for the red button put there like ai mark"). */}
                <span className="flex items-center gap-0.5 rounded-full bg-primary-contrast px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary">
                  <IconSparkle size={10} />
                  AI
                </span>
              </button>
              <input
                ref={plainRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  addPlainPictures(e.target.files);
                  e.target.value = ""; // the same file can be picked again
                }}
              />
              <button
                type="button"
                onClick={() => plainRef.current?.click()}
                disabled={scanning || photoBusy || (firstIn && secondIn)}
                className="mt-2 flex w-full items-center justify-center gap-2.5 rounded-2xl border border-border bg-surface py-3.5 text-[14px] font-semibold text-text transition-transform duration-150 active:scale-[0.98] disabled:opacity-60"
              >
                <IconImage size={20} />
                <span>
                  Add picture
                  {needsPicture && <Req />}
                </span>
              </button>
              {scanFilled && !scanning && !scanMsg && (
                <p className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-success">
                  <IconCheckCircle size={13} /> Done
                </p>
              )}
              {scanMsg && <p className="mt-1.5 text-[11px] text-muted">{scanMsg}</p>}
              {/* THE MONITOR PHOTO, once it is in (owner, 2026-12-05: "when youre
                  scanning c2 or rp 3 when you upload it show the photo there"):
                  the photo row's tile, under the button. */}
              {(scanned.image ?? savedUrl ?? photo2 ?? savedUrl2) && (
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {(scanned.image ?? savedUrl) &&
                    photoTile(scanned.image ?? savedUrl!, () => {
                      setScanned((prev) => ({ ...prev, image: null }));
                      setScanFilled(false);
                      if (existing?.photoPath) setDropPhoto(true);
                    })}
                  {(photo2 ?? savedUrl2) && photoTile(photo2 ?? savedUrl2!, removePhoto2)}
                </div>
              )}
            </>
          )}

          {/* EVERY OTHER KIND: the erg's Add picture, with no AI, in the same
              place above Result (owner, 2026-12-05: "in water and weight etc
              put there the add picture between result and zone like in erg").
              No `capture` on the input, so a phone offers the camera or the
              gallery. The picture shows under it with an × to take it off. */}
          {category && photoMode === "add" && (
            <>
              <input
                ref={photoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  pickPhoto(e.target.files?.[0]);
                  e.target.value = ""; // the same file can be picked again
                }}
              />
              <button
                type="button"
                onClick={() => photoRef.current?.click()}
                disabled={photoBusy}
                className="mt-4 flex w-full items-center justify-center gap-2.5 rounded-2xl border border-border bg-surface py-3.5 text-[14px] font-semibold text-text transition-transform duration-150 active:scale-[0.98] disabled:opacity-60"
              >
                <IconImage size={20} />
                <span>
                  Add picture
                  {needsPicture && <Req />}
                </span>
              </button>
              {shownPhoto && (
                <div className="mt-2 grid grid-cols-4 gap-2">{photoTile(shownPhoto, removePhoto)}</div>
              )}
            </>
          )}

          <div className="mb-2 mt-6 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Result</span>
            {fromPlan && (
              <span className="text-[11px] text-accent">From the plan</span>
            )}
          </div>
          {/* One card, a line each — the student Log session's distance and
              duration card. */}
          <div className="overflow-hidden rounded-2xl border border-border bg-surface">
            <DetailRow
              label={
                <>
                  Minutes
                  {needMinutes && <Req />}
                </>
              }
            >
              <input
                value={minutes}
                onChange={(e) => setMinutes(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className={detailRowInput}
              />
            </DetailRow>
            {fields.metres && (
              <DetailRow
                label={
                  <>
                    Metres
                    {needMetres && <Req />}
                  </>
                }
              >
                <input
                  value={metres}
                  onChange={(e) => setMetres(e.target.value.replace(/[^\d]/g, ""))}
                  inputMode="numeric"
                  className={detailRowInput}
                />
              </DetailRow>
            )}
            {fields.split && (
              <DetailRow label={fields.split}>
                <input
                  value={split}
                  onChange={(e) => setSplit(e.target.value)}
                  className={detailRowInput}
                />
              </DetailRow>
            )}
          </div>

          {/* WINTER POINTS (owner, 2026-11-08), only while the event runs and
              you are on one of its teams: which activity this session counts
              as, when its kind has more than one (Erg or Hard workout), and
              heart rate when the rules need it. */}
          {wp && wpPick && (askCountsAs || askHeartRate || offerOneToOne) && (
            <>
              <div className={labelCls}>{wp.name}</div>
              <div className="overflow-hidden rounded-2xl border border-border bg-surface">
                {askCountsAs && (
                  <div className="px-3.5 py-3">
                    <div className="mb-2.5 text-[15px] text-text">Counts as</div>
                    <div className="flex flex-wrap gap-2">
                      {wpActs.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setWpAct(a.id)}
                          aria-pressed={a.id === wpPick.id}
                          className={`tap44 flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-medium ${pick(
                            a.id === wpPick.id,
                          )}`}
                        >
                          <Dot color={a.color} />
                          {a.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {offerOneToOne && wpPoints && (
                  <div
                    className={`grid grid-cols-2 gap-2 p-3 ${askCountsAs ? "border-t border-border" : ""}`}
                  >
                    {[false, true].map((one) => {
                      const on = one === oneToOneOn;
                      const off = one && crossMinutesLeft === 0 && !oneToOne;
                      return (
                        <button
                          key={String(one)}
                          type="button"
                          onClick={() => setOneToOne(one)}
                          disabled={off}
                          aria-pressed={on}
                          className={`rounded-[14px] border px-3 py-2.5 text-left disabled:opacity-40 ${pick(on)}`}
                        >
                          <span className="flex items-center gap-1.5 text-[13px] font-semibold leading-tight">
                            <Dot color={one ? crossColor(wp) : wpPick.color} />
                            <span className="min-w-0">{one ? "1:1" : wpPick.name}</span>
                            {one && (
                              <span
                                className="ml-auto whitespace-nowrap pl-1 text-[12px] font-semibold"
                                style={{ color: markColor(crossColor(wp)) }}
                              >
                                {crossMinutesLeft} min left
                              </span>
                            )}
                          </span>
                          <span className="mt-1.5 block text-[24px] font-bold leading-none tabular-nums">
                            {fmtPoints(one ? wpPoints.oneToOne : wpPoints.own)}
                            <span className="ml-1 text-[11px] font-semibold">points</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {askHeartRate && (
                  <div
                    className={`flex min-h-[52px] items-center justify-between gap-3 px-3.5 py-2.5 ${
                      askCountsAs || offerOneToOne ? "border-t border-border" : ""
                    }`}
                  >
                    <span className="text-[15px] text-text">Heart rate</span>
                    <Toggle on={heartRate} onChange={() => setHeartRate(!heartRate)} ariaLabel="Heart rate" />
                  </div>
                )}
              </div>
            </>
          )}

          {/* Five taps, no typing. The words come from data (logStore →
              effortOptions); tapping the chosen one again clears it. In a
              white card like the type chips, picked the same way. */}
          <div className={labelCls}>How did it feel?</div>
          <div
            className="grid grid-cols-5 gap-2 rounded-2xl border border-border bg-surface p-3"
            role="radiogroup"
            aria-label="How hard it felt"
          >
            {effortOptions.map((o) => {
              const on = effort === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={o.label}
                  onClick={() => setEffort(on ? null : o.value)}
                  className={`flex h-11 items-center justify-center rounded-xl border text-[15px] font-semibold leading-none ${pick(on)}`}
                >
                  {o.value}
                </button>
              );
            })}
          </div>

          {/* ONE line that grows as you write, like the student "How did it
              go?" (owner, 2026-10-11: "the note could be smaller, now it's a
              really big field"). A scan writes the exact time, rate and watts
              in here; the box grows to show them (noteRef above). */}
          <label className="block">
            <span className={`${labelCls} block`}>Note</span>
            <textarea
              ref={noteRef}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={1}
              className={`${inputCls} resize-none overflow-hidden leading-snug`}
            />
          </label>
        </div>
      </div>

      <div className="flex-shrink-0 border-t border-border bg-surface px-4 pb-6 pt-3">
        {saveError && (
          <p role="alert" className="mx-auto mb-2 max-w-screen-sm text-[12px] leading-snug text-danger">
            {saveError}
          </p>
        )}
        <div className="mx-auto flex max-w-screen-sm gap-2.5">
          {existing && (
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className={buttonClass({ variant: "dangerSoft", size: "lg" })}
            >
              Delete
            </button>
          )}
          <Button size="lg" onClick={save} disabled={busy || !valid} className="flex-1">
            <IconCheck size={16} /> {busy ? "Saving…" : existing ? "Save changes" : "Save log"}
          </Button>
        </div>
      </div>
    </div>
  );

  return createPortal(
    <ThemeProvider tokens={vTheme.dark} light={vTheme.light}>
      {overlay}
    </ThemeProvider>,
    document.body,
  );
}

/* ─────────────────────────  list rows  ───────────────────────── */
/*
  A PRESCRIBED SESSION, AS A PREVIEW OF WHAT YOU ARE ABOUT TO LOG (owner,
  2026-09-15: "before you log it, the preview what to log — that's the idea").
  It grew from one line into a card that said everything the plan knew — place,
  estimate, coach's note — and on 2026-09-17 the owner cut it back to four
  marks: the colour stripe, the kind, the coach's words, the Log button (plus
  AM/PM in the corner and the team-board flag). The place and the note live in
  the editor, one tap away: tap anywhere → the full-screen editor, as before.
*/
function PrescribedRow({
  session,
  period,
  color,
  log,
  onLog,
}: {
  session: Session;
  period: string;
  color: string;
  log?: LogEntry;
  onLog: () => void;
}) {
  const kind = sessionLabel(session); // "Erg · Hard"
  const words = session.description.trim();
  return (
    /* SHORTER (owner, 2026-09-17: "the Today tabs in the log are very tall …
       make them shorter so we can see the extra section"), then PLAINER the
       same day: the session's colour is a STRIPE down the left edge like the
       calendar's (Erg · Hard = red) and the "About 15 min · 4,000 m" estimate
       is gone. Later that day the row was stripped to its bones and laid out
       by its CORNERS (owner, 2026-09-17): the kind ("ERG · HARD") top left,
       "AM" top right as a small mono mark in a different face so it never
       competes, the coach's words low on the left, and the Log button in the
       bottom-right corner. Nothing else — no place, no coach note. After
       logging, your result still shows.

       THEN SHORTER STILL (owner, 2026-10-04: "dej vedle toho workout 16k UT2,
       ať to není tak tlusté na výšku, a udělej větší to AM a PM"): the kind's
       tag rides on the workout's own line instead of a line above it, and
       AM / PM is a readable word on the right, over the Log button or
       "Logged". */
    <button
      type="button"
      onClick={onLog}
      className={`relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border py-3 pr-3.5 pl-5 text-left ${
        log ? "border-success-line bg-success-tint" : "border-border bg-surface active:bg-surface-2"
      }`}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: markColor(color) }} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {/* The workout itself, in the coach's words, and beside it the
              little "Erg · Hard" tag — the only thing in the session's colour
              (the card stays white). It is Home's tag (KindTag), so a session
              is named the same way on both tabs. */}
          <span className="text-[15px] font-semibold leading-snug text-text">{words || kind}</span>
          <KindTag label={kind} color={kindMark(color)} />
          {session.teamWorkout && (
            <span className="flex items-center gap-1 text-[10px] font-semibold text-accent">
              <IconTrophy size={11} /> Team board
            </span>
          )}
        </div>
        {log && summaryOf(log) && <div className="mt-0.5 text-[12px] font-medium text-text-2">{summaryOf(log)}</div>}
      </div>

      <div className="flex flex-shrink-0 flex-col items-end gap-1.5">
        <span className="font-mono text-[12px] font-semibold tracking-[0.1em] text-muted">{period}</span>
        {log ? (
          <span className="flex items-center gap-1 text-[12px] font-semibold text-success">
            <IconCheckCircle size={15} /> Logged
          </span>
        ) : (
          <span className="rounded-xl bg-primary-live px-4 py-2 text-[13px] font-semibold text-primary-contrast">
            Log
          </span>
        )}
      </div>
    </button>
  );
}

/*
  A REST SLOT, said the way Home says it: the coach's words if they wrote any
  ("Labor Day"), otherwise "Off". The same card and stripe as a session above,
  with AM / PM on the right — and nothing to press, because there is nothing
  to log.
*/
function OffRow({ session, period, color }: { session: Session; period: string; color: string }) {
  return (
    <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-border bg-surface py-3 pr-3.5 pl-5">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: markColor(color) }} />
      <div className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-text">
        {session.description.trim() || sessionLabel(session)}
      </div>
      <span className="flex-shrink-0 font-mono text-[12px] font-semibold tracking-[0.1em] text-muted">{period}</span>
    </div>
  );
}

function ExtraRow({ log, onEdit }: { log: LogEntry; onEdit: () => void }) {
  // Core and Stretching by their own names and colours, never Weights.
  const meta = logKindMeta(log);
  // Its zone's colour when it has one (UT2 green), like the plan's sessions.
  const k = logKindOf(log);
  const color = k ? kindColor[k] : meta.color;
  return (
    /* The same card as a logged session above it: the category's stripe, the
       small kind label, the title, the result, a green "Logged" (owner,
       2026-10-01: "make the UI consistent with other things"). */
    <button
      type="button"
      onClick={onEdit}
      className="relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border border-success-line bg-success-tint py-3 pr-3.5 pl-5 text-left"
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: markColor(color) }} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[15px] font-semibold leading-snug text-text">{log.title}</span>
          {/* "45' Physical therapy" or "10' Core" already says it, so no tag beside it. */}
          {!((log.category === "pt" || ownKindOf(log)) && log.title.toLowerCase().includes(meta.label.toLowerCase())) && (
            <KindTag label={meta.label} color={kindMark(color)} />
          )}
        </div>
        {summaryOf(log) && <div className="mt-0.5 text-[12px] font-medium text-text-2">{summaryOf(log)}</div>}
      </div>
      <span className="flex flex-shrink-0 items-center gap-1 text-[12px] font-semibold text-success">
        <IconCheckCircle size={15} /> Logged
      </span>
    </button>
  );
}

/* ─────────────────────  the daily check-in  ───────────────────── */
/* (the card that used to sit open at the bottom of the day is now the row
   below plus the sheet under it — owner, 2026-09-19) */
/*
  THE BOTTOM OF THE DAY (owner, 2026-09-19: "under the extra section we want to
  put the daily check-in"). Above it the tab is about what you DID; this is the
  one thing the log never asks — what you were like when you did it.

  THREE TAPS AND IT IS DONE: hours slept, how you feel, where you are sore.
  Nothing to type, no Save button — each tap writes on its own, so a check-in
  interrupted halfway is still half a check-in. Tapping a different answer
  changes it; tapping the one you picked leaves it (only soreness untoggles,
  because that is the one question with more than one true answer).

  TODAY ONLY. On any other day the card simply is not here — see checkIn.ts for
  why a back-filled check-in is a made-up one.

  Nothing here is stored as a score and nothing is sent to the coach; it reads
  back in ONE place, the Recovery group in your own Statistics.
*/
function CheckInRow({ userId, iso }: { userId: string; iso: string }) {
  // null while it loads, so an empty answer never flashes over a saved one.
  const [day, setDay] = useState<CheckIn | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const all = await fetchCheckIns(userId);
      if (active) setDay(all[iso] ?? emptyCheckIn());
    })();
    return () => {
      active = false;
    };
  }, [userId, iso]);

  // On screen at once, saved underneath (read-merge-write, so three fast taps
  // can't overwrite each other). No Save button: an answer IS the save, and a
  // check-in abandoned halfway is still half a check-in.
  const answer = (patch: Partial<CheckIn>) => {
    setDay((prev) => ({ ...(prev ?? emptyCheckIn()), ...patch }));
    void saveCheckIn(userId, iso, patch);
  };

  const done = checkInIsDone(day ?? undefined);
  const summary = checkInSummary(day ?? undefined);
  const chip = (on: boolean) =>
    `rounded-xl border py-2.5 text-[12px] font-semibold transition-colors ${
      on
        ? "border-primary bg-primary-tint text-primary"
        : "border-border bg-surface text-text"
    }`;

  return (
    <>
      {/* The same shape as "Add extra session" directly above it (owner,
          2026-09-19: "formatted like a tab"), and it says what it is and what
          you answered — nothing about how to answer it. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`mt-2 flex w-full items-center justify-center gap-2.5 rounded-2xl border py-3.5 text-[14px] font-semibold text-text shadow-card transition-transform duration-150 active:scale-[0.98] ${
          done ? "border-success-line bg-success-tint" : "border-border bg-surface"
        }`}
      >
        {done ? (
          <span className="text-success">
            <IconCheckCircle size={18} />
          </span>
        ) : (
          <IconPlus size={18} />
        )}
        Daily check-in
        {summary && <span className="text-[12px] font-medium text-muted">{summary}</span>}
      </button>

      {open && (
        <Sheet title="Daily check-in" onClose={() => setOpen(false)}>
          <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
            Hours slept
          </div>
          <div className="mt-1.5 grid grid-cols-5 gap-1.5">
            {sleepOptions.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => answer({ sleep: h })}
                className={chip(day?.sleep === h)}
              >
                {sleepLabel(h)}
              </button>
            ))}
          </div>

          {/* THE TWO SCORES, OUT OF TEN (owner, 2026-09-19). Ten cells across
              the sheet, with the word for 1 and the word for 10 under the ends
              — which is the only thing that makes the number mean anything a
              week later. The scales themselves live in lib/varsity/checkIn. */}
          {scoreQuestions.map((q) => (
            <div key={q.key} className="mt-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                {q.label}
              </div>
              <div className="mt-1.5 grid grid-cols-10 gap-1">
                {SCALE.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => answer({ [q.key]: n })}
                    className={`${chip(day?.[q.key] === n)} min-w-0 px-0 text-[11px]`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-muted">
                <span>{q.low}</span>
                <span>{q.high}</span>
              </div>
            </div>
          ))}
        </Sheet>
      )}
    </>
  );
}

/* ─────────────────────────  day picker  ───────────────────────── */
/*
  WHAT A DAY CHIP SAYS (owner, 2026-09-15): one dot PER SESSION, not one dot per
  day. A day with a morning and an evening session carries two dots, so a day
  that is half done reads as half done instead of collapsing into a single
  amber "something is missing".
    green  — a session the coach prescribed, logged
    red    — a session the coach prescribed, not logged yet
    gold   — extra training the athlete added themselves (never "owed", so it
             can only ever add a dot, never make the day look incomplete)
  Rest days keep one transparent dot so every chip stays the same height.
*/
type DayMark = "done" | "todo" | "extra";
type DayStat = { marks: DayMark[] };

const markFill: Record<DayMark, string> = {
  done: "bg-success",
  todo: "bg-danger",
  extra: "bg-accent",
};

function DayChip({
  date,
  selected,
  isToday,
  stat,
  onPick,
}: {
  date: Date;
  selected: boolean;
  isToday: boolean;
  stat: DayStat;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl border px-0 py-2 ${
        selected
          ? "border-primary bg-primary-tint"
          : isToday
            ? "border-primary-line bg-surface"
            : "border-border bg-surface"
      }`}
    >
      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">
        {isToday ? "Today" : date.toLocaleDateString("en-US", { weekday: "short" })}
      </span>
      <span className={`text-[15px] font-semibold leading-none ${selected ? "text-primary" : "text-text"}`}>
        {date.getDate()}
      </span>
      <span className="flex h-1.5 items-center gap-[2px]">
        {stat.marks.length === 0 ? (
          <span className="h-1.5 w-1.5 rounded-full bg-transparent" />
        ) : (
          stat.marks.map((m, i) => (
            <span key={i} className={`h-1.5 w-1.5 flex-none rounded-full ${markFill[m]}`} />
          ))
        )}
      </span>
    </button>
  );
}

/* ─────────────────────────  screen  ───────────────────────── */
// How far back the day strip reaches (today + the six days before it) lives
// with the log itself — Home's session cards use the same number to decide
// whether to offer a Log button at all.

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function LogScreenInner() {
  const { userId } = useAppState();
  /*
    ARRIVED FROM A SESSION CARD ON HOME? The link carries the day to open and
    the plan slot to log (/varsity/log?day=yyyy-mm-dd&open=<dayKey>), so a tap
    on "Log" lands in THAT session's editor, not on the tab's front page.
  */
  const params = useSearchParams();
  const linkDay = params.get("day");
  const linkOpen = params.get("open");
  const today = useMemo(() => startOfDay(new Date()), []);
  // The last 7 days, oldest → newest (today on the right).
  const days = useMemo(
    () =>
      Array.from({ length: LOG_DAYS_BACK }, (_, i) => {
        const d = new Date(today);
        d.setDate(today.getDate() - (LOG_DAYS_BACK - 1 - i));
        return d;
      }),
    [today],
  );
  const rangeFrom = toISO(days[0]);
  const rangeTo = toISO(today);

  const [plan, setPlan] = useState<Plan | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  // The linked day when there is one and the strip reaches it; today otherwise.
  const [selected, setSelected] = useState<Date>(
    () => days.find((d) => toISO(d) === linkDay) ?? today,
  );
  const [editor, setEditor] = useState<EditorState | null>(null);

  const reloadLogs = async () => {
    if (userId) setLogs(await fetchLogsInRange(userId, rangeFrom, rangeTo));
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const [p, rangeLogs] = await Promise.all([
        fetchPlan(),
        userId ? fetchLogsInRange(userId, rangeFrom, rangeTo) : Promise.resolve([]),
      ]);
      if (!active) return;
      setPlan(p);
      setLogs(rangeLogs);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [userId, rangeFrom, rangeTo]);

  const selectedIso = toISO(selected);
  const isToday = selectedIso === rangeTo;
  const selectedLogs = useMemo(() => logs.filter((l) => l.logDate === selectedIso), [logs, selectedIso]);

  const planLogByKey = useMemo(() => {
    const m: Record<string, LogEntry> = {};
    for (const l of selectedLogs) if (l.source === "plan" && l.dayKey) m[l.dayKey] = l;
    return m;
  }, [selectedLogs]);
  const extraLogs = useMemo(() => selectedLogs.filter((l) => l.source === "extra"), [selectedLogs]);

  /*
    A REST DAY IS NOT A SESSION TO LOG. The coach's "Off" is a slot in the plan
    like any other, and until 2026-09-15 it came through here as a card with a
    Log button on it. It is left out — the day chips leave it out for the same
    reason — so an afternoon off is simply not on the list.
  */
  const prescribed: { period: Period; dayKey: string; session: Session }[] = useMemo(
    () => (plan ? prescribedForDay(plan, selected).filter((p) => p.session.category !== "off") : []),
    [plan, selected],
  );
  /*
    …BUT IT IS STILL SAID (audit, 2026-09-27). Leaving the Off slots out made a
    rest day read "Nothing in the plan this day." while Home showed the same day
    as two "Off" cards. They are listed as what Home calls them — plain cards
    with no Log button — and "Nothing in the plan" is kept for a day the plan
    really has nothing on.
  */
  const offSlots: { period: Period; dayKey: string; session: Session }[] = useMemo(
    () => (plan ? prescribedForDay(plan, selected).filter((p) => p.session.category === "off") : []),
    [plan, selected],
  );

  /*
    The linked session's editor, open the moment the plan and the logs are in.
    DERIVED, not set from an effect: it is on screen for as long as the link is
    unconsumed, and closing or saving it (below) consumes the link — so after
    backing out the athlete is on the tab with the link still in the address
    bar and the editor does NOT spring open again.
  */
  const [linkConsumed, setLinkConsumed] = useState(false);
  const linkedEditor: EditorState | null = useMemo(() => {
    if (linkConsumed || loading || !linkOpen) return null;
    const p = prescribed.find((x) => x.dayKey === linkOpen);
    if (!p) return null;
    return {
      mode: "plan",
      period: p.period,
      dayKey: p.dayKey,
      session: p.session,
      existing: planLogByKey[p.dayKey],
    };
  }, [linkConsumed, loading, linkOpen, prescribed, planLogByKey]);
  const activeEditor = editor ?? linkedEditor;
  const closeEditor = () => {
    setEditor(null);
    setLinkConsumed(true);
  };

  /*
    Per-day dots for the strip: ONE PER SESSION, in the order they happen, so
    the chip says which of the day's sessions are done. A prescribed session is
    matched to its log by the plan slot key (not by counting), because logging
    the evening and skipping the morning must not read as "the morning is done".
    Capped at four — nobody trains five times in a day, and a chip has to fit
    on a phone.
  */
  const dayStat = useMemo(() => {
    const out: Record<string, DayStat> = {};
    for (const d of days) {
      const iso = toISO(d);
      const dl = logs.filter((l) => l.logDate === iso);
      const loggedKeys = new Set(
        dl.filter((l) => l.source === "plan" && l.dayKey).map((l) => l.dayKey as string),
      );
      const marks: DayMark[] = (plan ? prescribedForDay(plan, d) : [])
        // A REST DAY IS NOT A MISSED SESSION. The coach's "off" is a slot like
        // any other in the plan, so without this an off day would sit there
        // with a red dot asking to be logged.
        .filter((p) => p.session.category !== "off")
        .map((p) => (loggedKeys.has(p.dayKey) ? "done" : "todo"));
      for (const l of dl) if (l.source === "extra") marks.push("extra");
      out[iso] = { marks: marks.slice(0, 4) };
    }
    return out;
  }, [days, plan, logs]);

  const dateLabel = selected.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <>
      <div className="mx-auto w-full max-w-screen-sm px-4 pb-10 pt-4">
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">Log a session</div>

        {/* day picker — pick today or a recent day to log. All seven days
            share the width, so the strip never scrolls or clips a day. */}
        <div className="mt-3 flex gap-1.5">
          {days.map((d) => {
            const iso = toISO(d);
            return (
              <DayChip
                key={iso}
                date={d}
                selected={iso === selectedIso}
                isToday={iso === rangeTo}
                stat={dayStat[iso] ?? { marks: [] }}
                onPick={() => setSelected(d)}
              />
            );
          })}
        </div>

        {/* prescribed plan for the selected day */}
        <div className="mt-6" data-tour="varsity-log-today">
          <SectionLabel>{isToday ? "Today" : dateLabel.split(",")[0]}</SectionLabel>
          {loading ? (
            <div className="py-6 text-center text-[12px] text-muted">Loading…</div>
          ) : prescribed.length === 0 && offSlots.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface px-4 py-6 text-center text-[12px] text-muted">
              Nothing in the plan this day.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {/* Morning before afternoon, the Off slots in their place. */}
              {[...prescribed, ...offSlots]
                .sort((a, b) => a.period.localeCompare(b.period))
                .map((p) =>
                  p.session.category === "off" ? (
                    <OffRow key={p.dayKey} session={p.session} period={p.period} color={sessionColor(p.session)} />
                  ) : (
                    <PrescribedRow
                      key={p.dayKey}
                      session={p.session}
                      period={p.period}
                      color={sessionColor(p.session)}
                      log={planLogByKey[p.dayKey]}
                      onLog={() =>
                        setEditor({
                          mode: "plan",
                          period: p.period,
                          dayKey: p.dayKey,
                          session: p.session,
                          existing: planLogByKey[p.dayKey],
                        })
                      }
                    />
                  ),
                )}
            </div>
          )}
        </div>

        {/* Extra sessions already logged this day, then the button to add one. */}
        <div className="mt-2 flex flex-col gap-2">
          {extraLogs.map((l) => (
            <ExtraRow key={l.id} log={l} onEdit={() => setEditor({ mode: "extra", existing: l })} />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setEditor({ mode: "extra" })}
          className="mt-4 flex w-full items-center justify-center gap-2.5 rounded-2xl border border-border bg-surface py-3.5 text-[14px] font-semibold text-text shadow-card transition-transform duration-150 active:scale-[0.98]"
        >
          <IconPlus size={18} /> Log workout
        </button>

        {/* …and under the plus, how the day actually felt. Today only. */}
        {isToday && userId && <CheckInRow userId={userId} iso={selectedIso} />}
      </div>

      {activeEditor && userId && (
        <LogEditor
          state={activeEditor}
          athleteId={userId}
          logDate={selectedIso}
          minDate={rangeFrom}
          maxDate={rangeTo}
          onClose={closeEditor}
          onSaved={async (savedOn) => {
            await reloadLogs();
            // The tab follows the log to the day it was saved on.
            const d = days.find((x) => toISO(x) === savedOn);
            if (d) setSelected(d);
            closeEditor();
          }}
        />
      )}
    </>
  );
}

/*
  The day and session to open come out of the URL, which a page has to be
  allowed to wait for — same shape as the All-boats page (AllLineupsScreen).
*/
export default function LogScreen() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-screen-sm px-4 pt-4">
          <div className="py-6 text-center text-[12px] text-muted">Loading…</div>
        </div>
      }
    >
      <LogScreenInner />
    </Suspense>
  );
}


