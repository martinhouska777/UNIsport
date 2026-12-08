"use client";

/*
  Varsity WORKOUT DETAIL — one logged session on its own full screen, reached by
  tapping a session in the calendar's day sheet (and, for a coach, a row on the
  athlete's Workouts). This is the home for the erg result, the photo of the
  monitor it was scanned from, the Compare button and (later) Garmin /
  heart-rate data. Portalled to <body> and re-wrapped in the Varsity
  ThemeProvider (same pattern as Sheet / the log editor). All colors are theme
  tokens; the per-category dot is a content color applied inline (rule-1
  exception).

  YOUR OWN WORKOUT CAN BE CHANGED HERE (owner, 2026-12-06: "make so in the app
  you can edit the workouts or delete them after you logged them when you click
  on them in calendar or elsewhere"): the pencil at the top right opens the Log
  tab's own editor on it, with Save changes and Delete. Someone else's has none.
*/
import { useCallback, useEffect, useState } from "react";
import { useAppState } from "@/components/AppState";
import { LogEditor, type EditorState } from "@/components/varsity/log/LogScreen";
import { fetchPlan } from "@/lib/varsity/planStore";
import { toISO, type Period } from "@/lib/varsity/coachPlan";
import { createPortal } from "react-dom";
import ThemeProvider from "@/components/ThemeProvider";
import { useVarsityTheme } from "@/components/varsity/useVarsityTheme";
import { fetchLogsByCategory, fetchLogsInRange, LOG_DAYS_BACK, type LogEntry } from "@/lib/varsity/logStore";
import { logPhotoUrl, logPhotoUrlAgain } from "@/lib/varsity/ergPhotos";
import { ergNote, ergPiece, type ErgPiece } from "@/lib/varsity/ergLog";
import { formatMetrics } from "@/lib/varsity/logParse";
import { logCategoryLabel } from "@/lib/varsity/athleteProfile";
import { logFieldsFor, logKindKey, ownKindOf } from "@/lib/varsity/coachPlan";
import { IconArrowLeft, IconClock, IconChevronDown, IconChevronRight, IconPencil } from "@/components/icons";
import { markColor } from "@/lib/colorMarks";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex-1 rounded-2xl border border-border bg-surface px-3.5 py-3 text-center">
      <div className="text-xl font-semibold leading-none text-text tabular-nums">{value}</div>
      <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</div>
    </div>
  );
}

/*
  ERG RESULT — the four numbers of an erg piece in one row: split, metres,
  time, rate (owner, 2026-10-02: smaller than the monitor-style panel it
  replaces, which put the split in huge type over a grey box). The exact time
  and the rate come from the scanner's part of the note (ergLog.ts → ergNote).
*/
function ErgResult({ log }: { log: LogEntry }) {
  const { time, rate } = ergNote(log.note);
  const timeLabel = time ?? (log.minutes != null ? `${log.minutes}:00` : null);
  const cells: { label: string; value: string; lead?: boolean }[] = [];
  if (log.split) cells.push({ label: "Split", value: log.split, lead: true });
  if (log.metres != null) cells.push({ label: "Metres", value: log.metres.toLocaleString("en-US") });
  if (timeLabel) cells.push({ label: "Time", value: timeLabel });
  if (rate) cells.push({ label: "s/m", value: rate });
  if (cells.length === 0) return null;

  return (
    <div
      className="mt-5 grid gap-1 rounded-2xl border border-border bg-surface px-2 py-3"
      style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}
    >
      {cells.map((c) => (
        <div key={c.label} className="text-center">
          <div className={`text-lg font-semibold leading-none tabular-nums ${c.lead ? "text-primary" : "text-text"}`}>
            {c.value}
          </div>
          <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{c.label}</div>
        </div>
      ))}
    </div>
  );
}

// Short date for compare rows, e.g. "May 28".
const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

// The one-line result shown on a compare row (non-erg sessions).
const rowMetric = (l: LogEntry) => formatMetrics(l.minutes, l.metres, l.split) || "";

/* An erg compare row: the number the piece did NOT fix (the time of a 5,000 m,
   the metres of a 30 min), then the split. */
function ergRowMetrics(l: LogEntry, piece: ErgPiece): { middle: string; split: string } {
  const exact = ergNote(l.note).time;
  const middle =
    piece.kind === "distance"
      ? (exact ?? (l.minutes != null ? `${l.minutes}:00` : ""))
      : l.metres != null
        ? `${l.metres.toLocaleString("en-US")} m`
        : "";
  return { middle, split: l.split ? `${l.split} /500` : "" };
}

export default function WorkoutDetail({
  log,
  userId,
  colorOf,
  onClose,
  onChanged,
}: {
  log: LogEntry;
  userId: string | null;
  /* What colour this session is, decided by the calendar so the grid, the day
     list and this screen can never disagree (CalendarScreen → logColor). */
  colorOf: (l: LogEntry) => string;
  onClose: () => void;
  /** A workout was changed or deleted here: the list under this screen reloads. */
  onChanged?: () => void;
}) {
  const vTheme = useVarsityTheme();
  const { userId: me } = useAppState();
  // The session on screen. Tapping a Compare row swaps this without leaving.
  const [current, setCurrent] = useState<LogEntry>(log);
  const [compareOpen, setCompareOpen] = useState(false);
  const [similar, setSimilar] = useState<LogEntry[] | null>(null); // null = not loaded yet
  const [loadingSimilar, setLoadingSimilar] = useState(false);

  // The session's pictures: the monitor or the photo, and an erg's second one
  // (owner, 2026-12-07: "people can upload 2 pictures of erg"). Each signs
  // itself (LogPicture, keyed by its path, so a Compare row that swaps the
  // session never shows the previous session's picture); one that can't be
  // opened is left out, and with none left the heading goes too.
  const [gone, setGone] = useState<string[]>([]);
  const pictures = [current.photoPath, current.photoPath2].filter(
    (p): p is string => !!p && !gone.includes(p),
  );
  const pictureGone = useCallback(
    (path: string) => setGone((prev) => (prev.includes(path) ? prev : [...prev, path])),
    [],
  );

  // The editor on the workout on screen; yours only (`userId` is whose it is).
  const mine = !!me && userId === me;
  const [editing, setEditing] = useState<EditorState | null>(null);
  const [opening, setOpening] = useState(false);
  const todayIso = toISO(new Date());
  const strip = new Date();
  strip.setDate(strip.getDate() - (LOG_DAYS_BACK - 1));
  // An older workout keeps its own day in reach of the editor's date.
  const minDate = [toISO(strip), current.logDate].sort()[0];
  const openEditor = async () => {
    if (current.source === "plan" && current.dayKey) {
      setOpening(true);
      const plan = await fetchPlan();
      setOpening(false);
      // The coach's session it was logged against; a slot since taken out of
      // the plan is stood in for by the log itself.
      const session = plan.sessions[current.dayKey] ?? {
        category: current.category ?? "other",
        description: current.title,
        time: "",
      };
      setEditing({
        mode: "plan",
        period: (current.period === "PM" ? "PM" : "AM") as Period,
        dayKey: current.dayKey,
        session,
        existing: current,
      });
    } else setEditing({ mode: "extra", existing: current });
  };
  // Saved or deleted: show the workout as it is now, or leave when it is gone.
  const afterEdit = async () => {
    setEditing(null);
    onChanged?.();
    if (!me) return;
    const fresh = (await fetchLogsInRange(me, minDate, todayIso)).find((l) => l.id === current.id);
    if (fresh) setCurrent(fresh);
    else onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !editing && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, editing]);

  const cat = current.category ?? "other";
  const color = colorOf(current);
  // Core and Stretching say so, never Weights.
  const catLabel = ownKindOf(current)?.label ?? logCategoryLabel[cat] ?? "Other";
  const dateLabel = new Date(`${current.logDate}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  // The numbers we already store, shown as result tiles when present (non-erg).
  const tiles: { label: string; value: string }[] = [];
  if (current.metres != null) tiles.push({ label: "Metres", value: current.metres.toLocaleString() });
  if (current.minutes != null) tiles.push({ label: "Minutes", value: String(current.minutes) });
  // Labelled the way its kind asks for it (a bike's split is per 1000 m, a run's
  // a pace per km); an older log of a kind that no longer asks keeps "Split".
  if (current.split) tiles.push({ label: logFieldsFor(cat).split ?? "Split", value: current.split });

  // An erg session is compared only with the same piece (ergLog.ts), and its
  // note shows only what the rower wrote — the scanner's numbers are above.
  const erg = cat === "erg";
  const piece = erg ? ergPiece(current) : null;
  const noteText = erg ? ergNote(current.note).own : current.note.trim();
  // An erg's or a bike's photo is the monitor it was scanned from.
  const fromMonitor = logFieldsFor(cat).photo === "scan";

  // Same-category logs, newest first, fetched once when Compare first opens
  // (for an erg session, narrowed to the same piece below).
  const toggleCompare = async () => {
    if (compareOpen) {
      setCompareOpen(false);
      return;
    }
    setCompareOpen(true);
    if (similar === null && userId) {
      setLoadingSimilar(true);
      setSimilar(await fetchLogsByCategory(userId, cat));
      setLoadingSimilar(false);
    }
  };

  // A core session is compared with core, a lift with lifts, never the two mixed.
  const others = (similar ?? []).filter(
    (l) =>
      l.id !== current.id && logKindKey(l) === logKindKey(current) && (!piece || ergPiece(l)?.key === piece.key),
  );
  // What Compare is against: "5,000 m pieces", or "rowing sessions" off the erg.
  const compareWhat = piece ? `${piece.label} pieces` : `${catLabel.toLowerCase()} sessions`;

  const overlay = (
    <div className="fixed inset-0 z-[60] flex h-dvh flex-col bg-background [animation:backdrop-in_0.2s_ease-out]">
      {/* Header */}
      <div className="column-pad flex flex-shrink-0 items-center gap-2 border-b border-border px-4 py-3">
        <button type="button" onClick={onClose} className="flex items-center gap-1 text-[13px] text-muted">
          <IconArrowLeft size={18} /> Back
        </button>
        {mine && (
          <button
            type="button"
            onClick={openEditor}
            disabled={opening}
            aria-label="Edit workout"
            className="tap44 press-icon ml-auto flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-text disabled:opacity-60"
          >
            <IconPencil size={16} />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-10 pt-4">
        <div className="mx-auto w-full max-w-screen-sm">
          {/* Title + category + plan/extra */}
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 flex-shrink-0 rounded-full" style={{ background: markColor(color) }} />
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{catLabel}</span>
            <span className="ml-auto rounded-md border border-border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted">
              {current.source === "plan" ? "Plan" : "Extra"}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-semibold text-text">{current.title}</h1>
          <div className="mt-1 flex items-center gap-1.5 text-[12px] text-muted">
            <IconClock size={13} />
            {dateLabel}
            {current.period && ` ${current.period}`}
          </div>

          {/* Erg logs get their four numbers in one row; everything else gets tiles. */}
          {erg ? (
            <ErgResult log={current} />
          ) : tiles.length > 0 ? (
            <div className="mt-5 flex gap-2">
              {tiles.map((t) => (
                <Stat key={t.label} label={t.label} value={t.value} />
              ))}
            </div>
          ) : (
            formatMetrics(current.minutes, current.metres, current.split) && (
              <div className="mt-5 text-[14px] font-medium text-text">
                {formatMetrics(current.minutes, current.metres, current.split)}
              </div>
            )
          )}

          {/* Note — only when the rower wrote one. */}
          {noteText && (
            <div className="mt-5">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Note</div>
              <div className="rounded-2xl border border-border bg-surface px-3.5 py-3 text-[13px] leading-relaxed text-text-2">
                {noteText}
              </div>
            </div>
          )}

          {/* The monitor it was scanned from — the numbers above can be checked
              against it — or, on any other kind, the photo the rower added.
              Hidden when the photo can't be opened. */}
          {pictures.length > 0 && (
            <div className="mt-5">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                {fromMonitor ? "The monitor" : pictures.length > 1 ? "Photos" : "Photo"}
              </div>
              <div className="flex flex-col gap-2">
                {pictures.map((path) => (
                  <LogPicture
                    key={path}
                    path={path}
                    alt={fromMonitor ? "Monitor" : "Session photo"}
                    onGone={pictureGone}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Compare — your other sessions of the same kind (on the erg, the same
              piece), tap to open one. An erg session with no distance or time
              has no piece to compare. */}
          {!(erg && !piece) && (
          <div className="mt-6">
            <button
              type="button"
              onClick={toggleCompare}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-surface py-3 text-[13px] font-semibold text-text active:bg-surface-2"
            >
              Compare with past {compareWhat}
              <IconChevronDown size={15} className={compareOpen ? "rotate-180" : ""} />
            </button>

            {compareOpen && (
              <div className="mt-2">
                {loadingSimilar ? (
                  <div className="py-4 text-center text-[12px] text-muted">Loading…</div>
                ) : others.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-surface px-4 py-6 text-center text-[12px] text-muted">
                    No other {compareWhat} yet.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {others.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          setCurrent(l);
                          setCompareOpen(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-2.5 text-left active:bg-surface-2"
                      >
                        <span className="w-12 flex-shrink-0 text-[11px] font-medium tabular-nums text-muted">
                          {shortDate(l.logDate)}
                        </span>
                        {piece ? (
                          <>
                            <span className="min-w-0 flex-1 truncate text-[13px] font-medium tabular-nums text-text">
                              {ergRowMetrics(l, piece).middle}
                            </span>
                            <span className="flex-shrink-0 text-[12px] font-semibold tabular-nums text-text-2">
                              {ergRowMetrics(l, piece).split}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-text">{l.title}</span>
                            {rowMetric(l) && (
                              <span className="flex-shrink-0 text-[12px] font-semibold tabular-nums text-text-2">
                                {rowMetric(l)}
                              </span>
                            )}
                          </>
                        )}
                        <IconChevronRight size={15} className="flex-shrink-0 text-muted" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(
    <ThemeProvider tokens={vTheme.dark} light={vTheme.light}>
      {overlay}
      {editing && me && (
        <LogEditor
          state={editing}
          athleteId={me}
          logDate={current.logDate}
          minDate={minDate}
          maxDate={todayIso}
          onClose={() => setEditing(null)}
          onSaved={afterEdit}
        />
      )}
    </ThemeProvider>,
    document.body,
  );
}

/* One saved picture of a session, signed when it mounts. A picture that would
   not load gets one fresh link before it is left out (onGone). */
function LogPicture({ path, alt, onGone }: { path: string; alt: string; onGone: (path: string) => void }) {
  const [url, setUrl] = useState<string | null | undefined>(undefined); // undefined = still signing
  const [retried, setRetried] = useState(false);
  useEffect(() => {
    let active = true;
    logPhotoUrl(path).then((u) => {
      if (!active) return;
      if (u) setUrl(u);
      else onGone(path);
    });
    return () => {
      active = false;
    };
  }, [path, onGone]);
  const failed = () => {
    if (retried) {
      onGone(path);
      return;
    }
    setRetried(true);
    logPhotoUrlAgain(path).then((u) => (u ? setUrl(u) : onGone(path)));
  };
  if (!url) return <div className="skeleton h-40 w-full rounded-2xl" />;
  // A signed, short-lived storage url can't go through next/image's optimiser.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} onError={failed} className="w-full rounded-2xl border border-border bg-surface-2" />;
}
