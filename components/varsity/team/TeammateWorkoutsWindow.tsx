"use client";

/*
  A TEAMMATE'S WORKOUTS, DAY BY DAY, IN A WINDOW OF ITS OWN (owner, 2026-12-05:
  "a clickable rectangle and that would show what he did by days", with "the
  winter points clearly"). Opened from the Workouts row on a teammate's card
  (Profile, Team), beside the Calendar row and built the same way as its
  window: portalled to <body>, re-wrapped in the Varsity theme.

  The last eight weeks, newest day first. Each day is one card: the date and,
  while winter points runs and they are on one of its teams, the day's points;
  then a row per workout, the Log tab's card (the kind's stripe, the title and
  its tag, what was done) with what it scored on the right and why it scored
  nothing under it (No heart rate, Under 60 min). The day is scored with its
  week, as the standings do, because the weekly limits depend on the days
  before it. All colours are theme tokens or the kinds' data colours (rule 1).

  A workout opens how it was logged, the calendar's own Workout detail (owner,
  2026-12-05: "the particular workout ... it will show me how he logged it").
*/
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import ThemeProvider from "@/components/ThemeProvider";
import { useVarsityTheme } from "@/components/varsity/useVarsityTheme";
import { useMembership } from "@/components/varsity/useMembership";
import { useWinterConfig } from "@/components/varsity/winter/useWinter";
import { Tags } from "@/components/varsity/winter/WinterDayCard";
import KindTag from "@/components/varsity/KindTag";
import WorkoutDetail from "@/components/varsity/calendar/WorkoutDetail";
import { logKindOf } from "@/lib/varsity/athleteHome";
import { kindColor } from "@/lib/varsity/home";
import { IconX } from "@/components/icons";
import { fetchLogsInRange, type LogEntry } from "@/lib/varsity/logStore";
import { prefetchLogPhotos } from "@/lib/varsity/ergPhotos";
import { logToWp } from "@/lib/varsity/winterPointsStore";
import { loggedLine } from "@/lib/varsity/loggedLine";
import { logCategoryMeta, type LogCategory } from "@/lib/varsity/coachPlan";
import { markColor } from "@/lib/colorMarks";
import {
  addDays,
  curWeek,
  fmtDate,
  fmtPoints,
  isoToday,
  isRunning,
  scoreWeek,
  teamOf,
  type DayScore,
  type SessionScore,
} from "@/lib/varsity/winterPoints";

const WEEKS_BACK = 8;

const colorOfLog = (l: LogEntry) => {
  // Its zone's colour when it has one (UT2 green), else its kind's.
  const k = logKindOf(l);
  const meta = logCategoryMeta[(l.category ?? "other") as LogCategory] ?? logCategoryMeta.other;
  const c = k ? kindColor[k] : meta.color;
  return markColor(c) ?? c;
};

export default function TeammateWorkoutsWindow({
  athleteId,
  name,
  onClose,
}: {
  /** Their account id, whose logs are read. */
  athleteId: string;
  name: string;
  onClose: () => void;
}) {
  const vTheme = useVarsityTheme();
  const { membership } = useMembership();
  const { config } = useWinterConfig(membership ? membership.teamId : undefined);
  const today = isoToday();
  const [logs, setLogs] = useState<LogEntry[] | null>(null);
  const [openLog, setOpenLog] = useState<LogEntry | null>(null);
  // Bumped when your own workout is changed or deleted from its screen.
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    let active = true;
    fetchLogsInRange(athleteId, addDays(today, -7 * WEEKS_BACK), today).then((l) => {
      if (!active) return;
      setLogs(l);
      void prefetchLogPhotos(l);
    });
    return () => {
      active = false;
    };
  }, [athleteId, today, reloads]);

  // Winter points: each session's score and each day's total, by id and date.
  const points = useMemo(() => {
    const bySession = new Map<string, SessionScore>();
    const byDay = new Map<string, DayScore>();
    if (!logs || !isRunning(config, today) || !teamOf(config, athleteId)) return { bySession, byDay };
    const wp = logs.map(logToWp);
    for (let w = 1; w <= curWeek(config, today); w++) {
      for (const d of scoreWeek(config, athleteId, wp, w, today).days) {
        if (!d.sessions.length) continue;
        byDay.set(d.date, d);
        for (const s of d.sessions) bySession.set(s.log.id, s);
      }
    }
    return { bySession, byDay };
  }, [logs, config, today, athleteId]);

  // Newest day first; a day's workouts in the order they were logged.
  const days = useMemo(() => {
    const m = new Map<string, LogEntry[]>();
    for (const l of logs ?? []) m.set(l.logDate, [...(m.get(l.logDate) ?? []), l]);
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [logs]);

  return createPortal(
    <ThemeProvider tokens={vTheme.dark} light={vTheme.light}>
      <div className="fixed inset-0 z-[60] flex flex-col bg-background [animation:backdrop-in_0.18s_ease-out]">
        <div className="column-pad flex flex-shrink-0 items-center gap-3 [--column-inset:0.375rem] border-b border-border bg-surface px-3 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workouts"
            className="tap44 press-icon flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted"
          >
            <IconX size={15} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-semibold leading-tight text-text">{name}</div>
            <div className="mt-0.5 truncate text-[11px] text-muted">Workouts</div>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex w-full max-w-screen-sm flex-col gap-3 px-3 pt-3">
            {logs === null && <div className="skeleton h-24 w-full rounded-2xl" aria-busy="true" />}
            {logs !== null && days.length === 0 && (
              <div className="rounded-2xl border border-border bg-surface px-4 py-6 text-center text-[13px] text-text">
                No workouts yet.
              </div>
            )}
            {days.map(([date, dayLogs]) => {
              const day = points.byDay.get(date);
              return (
                <div
                  key={date}
                  className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card [&>*+*]:border-t [&>*+*]:border-border"
                >
                  <div className="flex min-h-[44px] items-center gap-2.5 px-4 py-2">
                    <span className="flex-1 text-[14px] font-bold text-text">{fmtDate(date)}</span>
                    {day && (
                      <span className="text-[15px] font-bold tabular-nums text-primary">
                        {fmtPoints(day.total)} pts
                      </span>
                    )}
                  </div>
                  {dayLogs.map((l) => {
                    const meta = logCategoryMeta[(l.category ?? "other") as LogCategory] ?? logCategoryMeta.other;
                    const color = colorOfLog(l);
                    const s = points.bySession.get(l.id);
                    const line = loggedLine(l);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setOpenLog(l)}
                        className="relative flex w-full items-center gap-3 py-2.5 pr-4 pl-5 text-left active:bg-surface-2"
                      >
                        <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: color }} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="text-[15px] font-semibold leading-snug text-text">{l.title}</span>
                            {/* The tag names what it counted as, unless the title already says it. */}
                            {!l.title.toLowerCase().includes((s ? s.act.name : meta.label).toLowerCase()) && (
                              <KindTag label={s ? s.act.name : meta.label} color={color} />
                            )}
                          </div>
                          {line && <div className="mt-0.5 text-[12px] font-medium text-text">{line}</div>}
                          {s && <Tags tags={s.tags} />}
                        </div>
                        {s && (
                          <span className="flex-shrink-0 text-[15px] font-bold tabular-nums text-primary">
                            {fmtPoints(s.pts)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {openLog && (
        <WorkoutDetail
          key={openLog.id}
          log={openLog}
          userId={athleteId}
          colorOf={colorOfLog}
          onClose={() => setOpenLog(null)}
          onChanged={() => setReloads((n) => n + 1)}
        />
      )}
    </ThemeProvider>,
    document.body,
  );
}
