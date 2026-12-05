"use client";

/*
  LEADERBOARDS: opened from the athlete's Profile (owner, 2026-12-04: "we will
  make teams so leaderboards for individuals and for groups"). People and
  Groups, this week or this month, by time, or by distance once a Type with
  metres is picked. The groups are the ones a coach or captain set up in Settings, and
  a group's figure is its people's added up. Like Strava's weekly board, People
  lists whoever has trained in that window.

  THE DROPDOWN, top left (owner, 2026-12-05: "in leaderboards make it also like
  on top left filter and you can put there like all of the types of workouts",
  "dropdown filter"): Time trained, or one of the Types a workout is logged as
  (Erg, Water, Weights, Core, Stretching, Run, Bike, Other). Picked, it is
  solid school colour, like every applied filter. Time trained is every
  workout added up by time, with no Distance switch; a Type has Distance (its
  own metres) and Time (owner, 2026-12-05: "instead of all workouts do time
  trained and there it will be just time otherwise make it as it was").

  A person opens their card, the Team tab's own, with Calendar and Workouts
  (owner, 2026-12-05: "when you click the person it will show his profile");
  a group push still opens the calendar of whoever saved. A group opens its people.
  Rows, card and empty line are the winter points standings' own.
*/
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Segmented from "@/components/ui/Segmented";
import Sheet from "@/components/varsity/Sheet";
import { IconArrowLeft } from "@/components/icons";
import { useAppState } from "@/components/AppState";
import { useMembership } from "@/components/varsity/useMembership";
import { useUnits } from "@/components/useUnits";
import {
  StandRow,
  ListCard,
  Empty,
} from "@/components/varsity/winter/WinterStandings";
import TeammateCalendarWindow from "@/components/varsity/team/TeammateCalendarWindow";
import { TeammateProfile } from "@/components/varsity/team/TeamScreen";
import {
  fetchWinterLogs,
  fetchWinterPeople,
} from "@/lib/varsity/winterPointsStore";
import { fetchGroups, groupOf, type VGroup } from "@/lib/varsity/groupsStore";
import {
  extraOptions,
  isOfType,
  logCategoryMeta,
  type FlexOption,
} from "@/lib/varsity/coachPlan";
import { useWinterConfig } from "@/components/varsity/winter/useWinter";
import { formatDistance } from "@/lib/varsity/units";
import type { WpLog, WpPerson } from "@/lib/varsity/winterPoints";

type Tab = "people" | "groups";
type Period = "week" | "month";
type Measure = "distance" | "time";

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The window's first day: this week's Monday, or the 1st of this month. */
function windowStart(period: Period, now: Date): string {
  if (period === "month")
    return iso(new Date(now.getFullYear(), now.getMonth(), 1));
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return iso(d);
}

function fmtTime(min: number): string {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

/* The dropdown's Types, keyed so a <select> can hold them. */
const typeKey = (o: FlexOption) => o.sub ?? o.category;
const typeLabel = (o: FlexOption) =>
  o.label ?? logCategoryMeta[o.category].label;

const valueOf = (
  logs: WpLog[] | undefined,
  measure: Measure,
  type: FlexOption | null,
  acts: { id: string; name: string }[],
) =>
  (logs ?? [])
    .filter((l) => !type || isOfType(type, l, acts))
    .reduce(
      (sum, l) =>
        sum +
        (measure === "time" || !type ? (l.minutes ?? 0) : (l.metres ?? 0)),
      0,
    );

export default function Leaderboards() {
  const { userId } = useAppState();
  const { membership } = useMembership();
  const teamId = membership ? membership.teamId : undefined;
  const { units } = useUnits();
  const [tab, setTab] = useState<Tab>("people");
  const [period, setPeriod] = useState<Period>("week");
  const [measurePick, setMeasure] = useState<Measure>("distance");
  const [typePick, setTypePick] = useState<string>("all");
  const type = extraOptions.find((o) => typeKey(o) === typePick) ?? null;
  const hasDistance = !!type;
  const measure: Measure = hasDistance ? measurePick : "time";
  const { config: wp } = useWinterConfig(teamId);
  const acts = wp?.acts ?? [];
  const [groupOpen, setGroupOpen] = useState<string | null>(null);
  const [calendarOf, setCalendarOf] = useState<string | null>(null);
  const [profileOf, setProfileOf] = useState<string | null>(null);

  // A group push lands here as ?p=<who saved it>: their calendar opens on top.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("p");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL after mount
    if (p && /^[0-9a-f-]{36}$/i.test(p)) setCalendarOf(p);
  }, []);

  const now = useMemo(() => new Date(), []);
  const from = windowStart(period, now);
  const to = iso(now);

  const [base, setBase] = useState<{
    teamId: string | null;
    people: Record<string, WpPerson>;
    groups: VGroup[];
  } | null>(null);
  const [logs, setLogs] = useState<{
    key: string;
    byPerson: Record<string, WpLog[]>;
  } | null>(null);
  const key = `${teamId}|${from}|${to}`;

  useEffect(() => {
    if (teamId === undefined) return;
    let active = true;
    Promise.all([fetchWinterPeople(teamId), fetchGroups(teamId)]).then(
      ([people, g]) => {
        if (active) setBase({ teamId, people, groups: g.groups });
      },
    );
    return () => {
      active = false;
    };
  }, [teamId]);

  useEffect(() => {
    if (teamId === undefined) return;
    let active = true;
    fetchWinterLogs(teamId, userId, from, to).then((byPerson) => {
      if (active) setLogs({ key, byPerson });
    });
    return () => {
      active = false;
    };
  }, [teamId, userId, from, to, key]);

  const ready = !!base && base.teamId === teamId && !!logs && logs.key === key;
  const people = base?.people ?? {};
  const groups = base?.groups ?? [];
  const byPerson = logs?.byPerson ?? {};
  const nameOf = (pid: string) => people[pid]?.name ?? "Teammate";
  const shown = (v: number) =>
    measure === "time" ? fmtTime(v) : formatDistance(v, units.distance);
  const personValue = (pid: string) =>
    valueOf(byPerson[pid], measure, type, acts);
  const groupValue = (g: VGroup) =>
    g.members.reduce((s, p) => s + personValue(p), 0);
  const myGroup = groupOf(groups, userId);

  let list: React.ReactNode;
  if (!ready) list = <Empty text="Loading…" />;
  else if (tab === "people") {
    const rows = Object.keys(byPerson)
      .map((p) => ({ p, v: personValue(p) }))
      .filter((x) => x.v > 0)
      .sort((a, b) => b.v - a.v);
    list = rows.length ? (
      rows.map((x, i) => (
        <StandRow
          key={x.p}
          rank={i + 1}
          dot={groupOf(groups, x.p)?.color}
          label={nameOf(x.p)}
          value={x.v}
          shown={shown(x.v)}
          you={x.p === userId}
          onClick={() => setProfileOf(x.p)}
        />
      ))
    ) : (
      <Empty text="No sessions yet." />
    );
  } else {
    list = groups.length ? (
      groups
        .map((g) => ({ g, v: groupValue(g) }))
        .sort((a, b) => b.v - a.v)
        .map((x, i) => (
          <StandRow
            key={x.g.id}
            rank={i + 1}
            dot={x.g.color}
            label={x.g.name}
            value={x.v}
            shown={shown(x.v)}
            you={x.g === myGroup}
            chevron
            onClick={() => setGroupOpen(x.g.id)}
          />
        ))
    ) : (
      <Empty text="No groups yet." />
    );
  }

  const openGroup = groupOpen
    ? groups.find((g) => g.id === groupOpen)
    : undefined;

  return (
    <div className="mx-auto w-full max-w-screen-sm px-3.5 pb-10 pt-3.5">
      <div className="mb-3 flex items-center gap-2">
        <Link
          href="/varsity/profile"
          aria-label="Back to Profile"
          className="tap44 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted"
        >
          <IconArrowLeft size={14} />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold text-text">
          Leaderboards
        </h1>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-shrink-0">
            <select
              value={typePick}
              onChange={(e) => setTypePick(e.target.value)}
              aria-label="Workout"
              className={`appearance-none rounded-full border py-2 pl-3.5 pr-8 text-base font-semibold leading-tight focus:outline-none ${
                type
                  ? "border-primary bg-primary text-primary-contrast"
                  : "border-border bg-surface text-text"
              }`}
            >
              <option value="all">Time trained</option>
              {extraOptions.map((o) => (
                <option key={typeKey(o)} value={typeKey(o)}>
                  {typeLabel(o)}
                </option>
              ))}
            </select>
            <span
              className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 ${
                type ? "text-primary-contrast" : "text-text"
              }`}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <Segmented
              options={[
                { key: "people", label: "People" },
                { key: "groups", label: "Groups" },
              ]}
              value={tab}
              onChange={setTab}
              size="md"
              full
              ariaLabel="Leaderboard"
            />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <Segmented
            options={[
              { key: "week", label: "This week" },
              { key: "month", label: "This month" },
            ]}
            value={period}
            onChange={setPeriod}
            ariaLabel="Period"
          />
          {hasDistance && (
            <Segmented
              options={[
                { key: "distance", label: "Distance" },
                { key: "time", label: "Time" },
              ]}
              value={measure}
              onChange={setMeasure}
              ariaLabel="Measure"
            />
          )}
        </div>
        <ListCard>{list}</ListCard>
      </div>

      {openGroup && (
        <Sheet title={openGroup.name} onClose={() => setGroupOpen(null)}>
          <ListCard>
            {openGroup.members.length ? (
              openGroup.members
                .map((p) => ({ p, v: personValue(p) }))
                .sort((a, b) => b.v - a.v)
                .map((x) => (
                  <StandRow
                    key={x.p}
                    label={nameOf(x.p)}
                    value={x.v}
                    shown={shown(x.v)}
                    you={x.p === userId}
                    chevron
                    onClick={() => setProfileOf(x.p)}
                  />
                ))
            ) : (
              <Empty text="No one in this group yet." />
            )}
          </ListCard>
        </Sheet>
      )}
      {profileOf && (
        <TeammateProfile key={profileOf} userId={profileOf} name={nameOf(profileOf)} onClose={() => setProfileOf(null)} />
      )}
      {calendarOf && (
        <TeammateCalendarWindow
          athleteId={calendarOf}
          name={nameOf(calendarOf)}
          onClose={() => setCalendarOf(null)}
        />
      )}
    </div>
  );
}
