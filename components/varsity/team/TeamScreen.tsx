"use client";

/*
  Varsity TEAM tab — the squad.
  ---------------------------------------------------------------------------
  A top sub-navigation switches between:
    • Roster   — the whole squad (grouped like the lineup pool), searchable; tap
                 a rower to open their profile (team year, height/weight, status,
                 a Calendar button if they share it, erg PRs).
    • Workouts — every session the coach flagged as a TEAM WORKOUT, with the
                 board of everyone's results (components/varsity/team/…).

  Roster comes from lib/varsity/coachLineup; a rower's card is THEIR OWN record
  (lib/varsity/teamCards): yours from your profile, a linked account's from
  the varsity_team_cards function, and "No profile yet" for everyone else. It
  used to be invented numbers under real names (audit, 2026-09-27).
  All colors are theme tokens; the rowing-side dot is a CONTENT color from data
  applied via inline style (the rule-1 exception the lineup screens use).
*/
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Sheet from "@/components/varsity/Sheet";
import PhotoExpand from "@/components/varsity/PhotoExpand";
import TeamWorkouts from "@/components/varsity/team/TeamWorkouts";
import TeamWeekStats, { useTeamWeek } from "@/components/varsity/team/TeamWeekStats";
import TeammateCalendarWindow from "@/components/varsity/team/TeammateCalendarWindow";
import TeammateWorkoutsWindow from "@/components/varsity/team/TeammateWorkoutsWindow";
import { useUnits } from "@/components/useUnits";
import { formatWeight } from "@/lib/varsity/units";
import { roster, rosterById, sideMeta, COX_COLOR, COX_INK, type Athlete } from "@/lib/varsity/coachLineup";
import { useRoster } from "@/lib/varsity/useRoster";
import {
  fetchAthleteProfile,
  statusOptions,
  prPieces,
  type AthleteProfileBundle,
  type StatusTone,
} from "@/lib/varsity/athleteProfile";
import { cachedTeammatePhoto, fetchTeamCards, fetchTeammatePhoto, type TeamCard } from "@/lib/varsity/teamCards";
import { useAppState } from "@/components/AppState";
import { useMembership } from "@/components/varsity/useMembership";
import {
  IconArrowLeft,
  IconSearch,
  IconChevronRight,
  IconUser,
  IconActivity,
  IconEyeOff,
  IconCalendar,
} from "@/components/icons";
import Segmented from "@/components/ui/Segmented";

// The status pill — the same one the athlete sees on their own profile.
const toneRing: Record<StatusTone, string> = {
  success: "border-success-line bg-success-tint text-success",
  warn: "border-warn-line bg-warn-tint text-warn",
  danger: "border-danger-line bg-danger-tint text-danger",
  muted: "border-border bg-surface text-muted",
};
/*
  The side dot. It carries a hairline of its own ink so the dot keeps a crisp
  edge on both the light and the dark varsity theme, whatever colour it is.
*/
const sideDot = (a: Athlete): React.CSSProperties => {
  const color = a.cox ? COX_COLOR : sideMeta[a.side].color;
  const ink = a.cox ? COX_INK : sideMeta[a.side].ink;
  return { background: color, border: `1px solid color-mix(in oklab, ${ink} 30%, transparent)` };
};
const sideLabel = (a: Athlete) => (a.cox ? "Cox" : sideMeta[a.side].label);

/*
  THE SIDE AS ONE LETTER, at the right-hand end of a roster row (owner,
  2026-09-17). The row used to end in a dot and the word, and because
  "Starboard" is twice the width of "Port" the column had to be padded out to
  4.25rem to keep the note buttons in a line down the list. Every letter is the
  same width, so the column is narrow and the rows line themselves up.

  P / S / B are the same marks the boat builder paints on a seat, in the same
  blade colours, so a coach reads one thing in both places. The word is still
  written out in the athlete's own profile sheet, where there is room for it.
*/
function SideMark({ a }: { a: Athlete }) {
  const m = sideMeta[a.side];
  return (
    <span
      className="flex h-[21px] items-center justify-center rounded-md px-1.5 font-mono text-[10px] font-semibold tracking-[0.06em]"
      style={{ background: a.cox ? COX_COLOR : m.color, color: a.cox ? COX_INK : m.ink }}
      title={sideLabel(a)}
    >
      {a.cox ? "COX" : m.tag}
    </span>
  );
}

/* ─────────────────────────  athlete profile sheet  ───────────────────────── */
/*
  A TEAMMATE'S CARD — who they are, how they row, their status, their training
  month and their erg PRs.

  IT IS THEIR OWN RECORD OR NOTHING (audit, 2026-09-27). It used to be derived
  from the roster id: an invented height, weight, class and set of bests under
  a real name, and your own row said 82 kg and 6:08.0 while your profile said
  88 kg and 6:08.4. Now:
    • your own row is your own profile;
    • a rower with a linked account is their profile, as they filled it in —
      a figure they never gave is simply not there;
    • anybody else is their name, the side the coach has them on, and "No
      profile yet".

  THE CALENDAR IS THEIR CHOICE (owner, 2026-09-13): every athlete has a
  "Teammates see my calendar" switch on their own profile. On, and the card has
  a Calendar row that opens their REAL month full-screen, read-only (owner,
  2026-09-14: a button, not a month); off, and it says so in one line. The
  coach sees it either way, from the console.
*/
type CardView =
  | { kind: "loading" }
  | { kind: "none" }
  | {
      kind: "card";
      own: boolean;
      userId: string;
      classYear: string;
      bio: string;
      /** Your own photo, already read with your profile; a teammate's is read when the card opens. */
      photo?: string | null;
      profile: AthleteProfileBundle["profile"];
    };

function AthleteSheet({
  athleteId,
  view,
  onClose,
  fallbackName,
}: {
  athleteId: string;
  view: CardView;
  onClose: () => void;
  /** Their name when the squad list hasn't arrived yet (opened from Winter points). */
  fallbackName?: string;
}) {
  const a: Athlete | undefined = rosterById[athleteId];
  const { units } = useUnits();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [workoutsOpen, setWorkoutsOpen] = useState(false);
  const card = view.kind === "card" ? view : null;
  const p = card?.profile ?? null;
  const classLine = card ? [card.classYear, p!.teamYear].filter(Boolean).join(", ") : "";
  const status = p ? statusOptions.find((s) => s.title === p.status) : undefined;
  const bests = p ? prPieces.filter((piece) => (p.prs[piece] ?? "").trim()) : [];
  /*
    THEIR PHOTO AND BIO (owner, 2026-12-06: "can you make it so a person can set
    up profile picture and short bio i think it would be fun"). The photo is read
    on its own when the card opens (fetchTeammatePhoto), the person glyph until
    it arrives or when they have none.
  */
  const [fetched, setFetched] = useState<{ who: string; photo: string | null } | null>(null);
  const photoUser = card && card.photo === undefined ? card.userId : null;
  useEffect(() => {
    if (!photoUser) return;
    let active = true;
    fetchTeammatePhoto(photoUser).then((photo) => active && setFetched({ who: photoUser, photo }));
    return () => {
      active = false;
    };
  }, [photoUser]);
  const photo = card ? (card.photo !== undefined ? card.photo : fetched?.who === card.userId ? fetched.photo : null) : null;
  const shownName = a?.name ?? fallbackName ?? "Unknown";
  const [photoOpen, setPhotoOpen] = useState(false);

  return (
    <Sheet title="Athlete" onClose={onClose}>
      <div className="flex items-start gap-3.5">
        {/* The same rule as the roster row: a person, not a monogram. */}
        {photo ? (
          <button
            type="button"
            onClick={() => setPhotoOpen(true)}
            aria-label={`${shownName}, photo`}
            className="flex h-16 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary-line bg-gradient-to-br from-primary/15 to-primary/5 text-primary"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a user upload, sized here */}
            <img src={photo} alt={shownName} className="h-full w-full object-cover" />
          </button>
        ) : (
          <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary-line bg-gradient-to-br from-primary/15 to-primary/5 text-primary">
            <IconUser size={30} />
          </div>
        )}
        {photo && photoOpen && <PhotoExpand src={photo} alt={shownName} onClose={() => setPhotoOpen(false)} />}
        <div className="min-w-0 flex-1 pt-0.5">
          <div className="text-lg font-semibold leading-tight text-text">{shownName}</div>
          {classLine && <div className="mt-1 text-[11px] text-muted">{classLine}</div>}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {a && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-[11px] text-text">
                <span className="h-2 w-2 rounded-full" style={sideDot(a)} />
                {sideLabel(a)}
              </span>
            )}
            {p?.heightCm != null && (
              <span className="rounded-md border border-border bg-surface px-2 py-1 text-[11px] text-text">
                {p.heightCm} cm
              </span>
            )}
            {p?.weightKg != null && (
              <span className="rounded-md border border-border bg-surface px-2 py-1 text-[11px] text-text">
                {formatWeight(p.weightKg, units.weight)}
              </span>
            )}
          </div>
        </div>
        {/* Status — top right, one word in a pill, exactly as on your own
            profile (owner, 2026-09-13). */}
        {status && (
          <span
            className={`flex flex-shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 ${toneRing[status.tone]}`}
          >
            <IconActivity size={13} />
            <span className="text-[11px] font-medium">{status.title}</span>
          </span>
        )}
      </div>

      {card?.bio && (
        <p className="mt-3 whitespace-pre-line break-words text-[13px] leading-snug text-text">{card.bio}</p>
      )}

      {view.kind === "loading" && <div className="skeleton mt-4 h-12 w-full rounded-xl" aria-busy="true" />}

      {view.kind === "none" && (
        <div className="mt-4 rounded-xl border border-dashed border-border bg-surface px-3.5 py-5 text-center text-[12px] text-muted">
          No profile yet
        </div>
      )}

      {card &&
        (card.own || p!.showCalendar ? (
          <button
            type="button"
            onClick={() => setCalendarOpen(true)}
            className="mt-4 flex w-full items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 text-left active:bg-surface-2"
          >
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary-tint text-primary">
              <IconCalendar size={16} />
            </span>
            <span className="flex-1 text-[13px] font-semibold text-text">Calendar</span>
            <IconChevronRight size={15} className="flex-shrink-0 text-muted" />
          </button>
        ) : (
          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-3 text-[12px] text-muted">
            <IconEyeOff size={15} />
            {(a?.name ?? fallbackName ?? "").split(" ")[0] || "They"} keeps their calendar private.
          </div>
        ))}

      {/* WORKOUTS (owner, 2026-12-05): the same rectangle as Calendar, opening
          what they did day by day with each workout's winter points. Shown
          when the calendar is, since it is the same training. */}
      {card && (card.own || p!.showCalendar) && (
        <button
          type="button"
          onClick={() => setWorkoutsOpen(true)}
          className="mt-2 flex w-full items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 text-left active:bg-surface-2"
        >
          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary-tint text-primary">
            <IconActivity size={16} />
          </span>
          <span className="flex-1 text-[13px] font-semibold text-text">Workouts</span>
          <IconChevronRight size={15} className="flex-shrink-0 text-muted" />
        </button>
      )}

      {/* Erg PRs — the ones they have actually set, and not for a coxswain:
          nobody compares a cox's 2k. */}
      {card && !a?.cox && bests.length > 0 && (
        <>
          <div className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            Personal Bests
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {bests.map((piece) => (
              <div
                key={piece}
                className="flex items-baseline justify-between rounded-xl border border-border bg-surface px-3 py-2.5"
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{piece}</span>
                <span className="text-[14px] font-semibold text-text">{p!.prs[piece]}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {workoutsOpen && card && (
        <TeammateWorkoutsWindow
          athleteId={card.userId}
          name={a?.name ?? fallbackName ?? "Athlete"}
          onClose={() => setWorkoutsOpen(false)}
        />
      )}
      {calendarOpen && card && (
        <TeammateCalendarWindow
          athleteId={card.userId}
          name={a?.name ?? fallbackName ?? "Athlete"}
          onClose={() => setCalendarOpen(false)}
        />
      )}
    </Sheet>
  );
}

/*
  A TEAMMATE'S CARD FROM ANYWHERE ELSE (owner, 2026-12-05: "if I click a person
  it will show me the profile", on the Winter points standings). The same card
  the Team tab opens, reading the same records: your own profile, or their
  card from varsity_team_cards.
*/
export function TeammateProfile({
  userId: who,
  name,
  onClose,
}: {
  userId: string;
  name: string;
  onClose: () => void;
}) {
  useRoster();
  const { userId } = useAppState();
  const { membership } = useMembership();
  const teamId = membership?.teamId ?? null;
  const own = !!userId && who === userId;
  const [view, setView] = useState<{ who: string; v: CardView } | null>(null);
  useEffect(() => {
    let active = true;
    const done = (v: CardView) => active && setView({ who, v });
    if (own) {
      fetchAthleteProfile(who)
        .then((b) =>
          done({
            kind: "card",
            own: true,
            userId: who,
            classYear: b.classYear,
            bio: b.bio,
            photo: b.photo,
            profile: b.profile,
          }),
        )
        .catch(() => done({ kind: "none" }));
    } else {
      fetchTeamCards(teamId)
        .then((c) => {
          const card = c?.[who];
          done(
            card
              ? {
                  kind: "card",
                  own: false,
                  userId: card.userId,
                  classYear: card.classYear,
                  bio: card.bio,
                  profile: card.profile,
                }
              : { kind: "none" },
          );
        })
        .catch(() => done({ kind: "none" }));
    }
    return () => {
      active = false;
    };
  }, [who, own, teamId]);
  return (
    <AthleteSheet
      athleteId={who}
      view={view && view.who === who ? view.v : { kind: "loading" }}
      onClose={onClose}
      fallbackName={name}
    />
  );
}

/* ─────────────────────────  roster row  ───────────────────────── */
/*
  The row is a button that opens the squad profile sheet — unless a `href` is
  given, which is the coach's version: it goes to that rower's full training
  screen instead. Same row either way; only where it leads changes.
*/
/* A ROW'S PICTURE: the person's photo, read once a session and shared with
   their card; the glyph while it loads and for somebody with no photo. */
function RowPhoto({ userId, photo }: { userId: string; photo?: string | null }) {
  const [read, setRead] = useState<string | null | undefined>(() => cachedTeammatePhoto(userId));
  useEffect(() => {
    if (photo !== undefined) return;
    let active = true;
    fetchTeammatePhoto(userId).then((p) => active && setRead(p));
    return () => {
      active = false;
    };
  }, [userId, photo]);
  const shown = photo !== undefined ? photo : read;
  // eslint-disable-next-line @next/next/no-img-element -- a data URL from the profile
  return shown ? <img src={shown} alt="" className="h-full w-full object-cover" /> : <IconUser size={18} />;
}

/* data-tour: the Coach Console tour lights the first row to explain that
   opening a rower shows what they have actually trained. Harmless in the
   athletes' own Team tab, where no tour looks for it. */
function RosterRow({
  a,
  onOpen,
  href,
  tour,
  action,
  photo,
}: {
  a: Athlete;
  /** Your own photo, already read with your profile; anyone else's is read by the row. */
  photo?: string | null;
  onOpen: () => void;
  href?: string;
  tour?: string;
  /* The coach's note button, beside the side letter on the right (see rowAction). */
  action?: React.ReactNode;
}) {
  const cls =
    "relative flex w-full items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 text-left active:bg-surface-2";
  if (action) {
    /*
      WITH A BUTTON IN THE ROW. A button can't sit inside the link, so the
      link is stretched invisibly across the whole row underneath, and the
      note button sits above it: tap the button, you write a note; tap
      anywhere else, the rower opens — the same as a row without one.
    */
    return (
      <div className="relative flex w-full items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5">
        {href ? (
          <Link href={href} data-tour={tour} aria-label={a.name} className="absolute inset-0 rounded-xl active:bg-surface-2" />
        ) : (
          <button type="button" onClick={onOpen} data-tour={tour} aria-label={a.name} className="absolute inset-0 rounded-xl active:bg-surface-2" />
        )}
        <span className="pointer-events-none relative flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary-tint text-primary">
          <RowPhoto userId={a.id} photo={photo} />
        </span>
        <span className="pointer-events-none relative min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-text">{a.name}</span>
        </span>
        {/* THE PENCIL, THE SIDE AND THE ARROW, ONE CLUSTER ON THE RIGHT
            (owner, 2026-09-17 "put the note closer to the P or S", then
            2026-09-18 "put the letters next to the arrows on the right, and
            the pencils also go to the right"). The side letter used to be
            centred in a 2rem box with the row's full gap before the arrow, so
            a one-letter "P" left air on both sides of itself. The box is gone:
            the letter sits hard against the arrow, the pencil hard against
            the letter, each a small gap apart. The pencil is above the
            stretched link (z-10) so it takes the tap; the rest lets it
            through to the row. */}
        <span className="relative flex flex-shrink-0 items-center gap-2">
          <span className="relative z-10">{action}</span>
          <span className="pointer-events-none relative flex items-center gap-1.5 text-muted">
            <SideMark a={a} />
            <IconChevronRight size={15} />
          </span>
        </span>
      </div>
    );
  }
  const inner = (
    <>
      {/*
        A PERSON, NOT TWO LETTERS. The owner does not want initials on a roster:
        a person is their photo, and somebody we have no photo of is a
        person-shaped glyph rather than a monogram. The photo is the one they set
        in the athlete setup or Settings (owner, 2026-12-06: "when i click team
        now instead of the head and shoulder icon i will see the profile picture").

        (The status dot that used to sit in the top-right corner of the row went
        with it, also the owner's call. The status itself is still on the
        athlete's own screen, said in words.)
      */}
      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary-tint text-primary">
        <RowPhoto userId={a.id} photo={photo} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-text">{a.name}</span>
      </span>
      {/* The side letter right beside the arrow, the same cluster as the coach's
          row above — no padded column between them (owner, 2026-09-18). */}
      <span className="flex flex-shrink-0 items-center gap-1.5 text-muted">
        <SideMark a={a} />
        <IconChevronRight size={15} />
      </span>
    </>
  );
  return href ? (
    <Link href={href} data-tour={tour} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onOpen} data-tour={tour} className={cls}>
      {inner}
    </button>
  );
}

/* ─────────────────────────  screen  ───────────────────────── */
type Tab = "roster" | "workouts";

/*
  ONE screen, shown to athletes and to coaches alike — the Coach Console's Team
  tab renders this exact component. The only difference a coach gets is
  `athleteHref`: for a rower who is also a real account on this squad it returns
  the link to their full training screen, which is a permission an athlete does
  not have. And `rowAction`, the technical-note button on each roster row, and
  `inConsole`, which keeps the stand-in rower off the top of a board. Everything else — roster, workouts, the erg boards, the water
  telemetry — is identical, on purpose: a coach and a rower should be looking
  at the same numbers.
*/
export default function TeamScreen({
  athleteHref,
  only,
  rowAction,
  inConsole = false,
  back,
}: {
  athleteHref?: (a: Athlete) => string | null;
  /* The Coach Console shows the two halves as two bottom tabs (Team = roster,
     Workouts = the boards), so it asks for one half and gets no switch. */
  only?: Tab;
  /* A button in each roster row, between the name and the side — the coach's
     technical note (owner, 2026-09-13: it used to be one big "Write a
     technical note" button on top of the list). Athletes get no button. */
  /** `tour`: this is the row the console walk lights (see shownRowers). */
  rowAction?: (a: Athlete, tour: boolean) => React.ReactNode;
  /* The Coach Console — see WorkoutBoard's `inConsole`. */
  inConsole?: boolean;
  /* Where the back arrow goes, when this screen was opened from somewhere
     rather than being a tab of its own — the roster from the Profile. */
  back?: string;
} = {}) {
  const [picked, setTab] = useState<Tab>("roster");
  const tab = only ?? picked;
  /*
    THE SQUAD'S WEEK, above the roster — THE COACH CONSOLE ONLY (owner,
    2026-09-19: "only in coaches console there will be that"). A coach had no
    statistics of their own; the team's numbers and the people who made them are
    one screen, not two: the card totals the week, every roster row carries that
    person's share of it, and tapping a row is the way into them individually.

    A rower opening the same Team tab sees the roster exactly as before. This is
    the one place this screen is deliberately NOT the same for both — everywhere
    else a coach and a rower read the same numbers, and this is the exception
    the owner asked for: what the whole squad covered is the coach's business.
  */
  /* ONE NUMBER FOR THE SQUAD, NOT ONE PER NAME (owner, 2026-09-19). Every
     roster row used to carry that person's own "16.0 km · 2 outings" under
     their name. What a coach asked for is the average, once, at the top —
     the individual's week is a tap away on their own screen. */
  const week = useTeamWeek(inConsole);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  /*
    WHOSE CARD IS REAL (lib/varsity/teamCards). Your own profile, and the
    linked teammates' cards, read once the roster is on screen. `cards` is
    null until the read lands; a read that could not be answered (the SQL not
    applied yet) lands as an empty map, and those rows say "No profile yet".
  */
  const { userId } = useAppState();
  const { membership } = useMembership();
  const teamId = membership?.teamId ?? null;
  const [me, setMe] = useState<AthleteProfileBundle | null>(null);
  const [cards, setCards] = useState<{ team: string | null; byRoster: Record<string, TeamCard> } | null>(null);
  useEffect(() => {
    if (tab !== "roster" || !userId) return;
    let active = true;
    fetchAthleteProfile(userId)
      .then((b) => active && setMe(b))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tab, userId]);
  useEffect(() => {
    if (tab !== "roster") return;
    let active = true;
    fetchTeamCards(teamId)
      .then((c) => active && setCards({ team: teamId, byRoster: c ?? {} }))
      .catch(() => active && setCards({ team: teamId, byRoster: {} }));
    return () => {
      active = false;
    };
  }, [tab, teamId]);
  // A member's id on the team is their account id.
  const myRosterId = me ? userId : null;
  const viewFor = (athleteId: string): CardView => {
    if (userId && myRosterId === athleteId && me) {
      return {
        kind: "card",
        own: true,
        userId,
        classYear: me.classYear,
        bio: me.bio,
        photo: me.photo,
        profile: me.profile,
      };
    }
    if (!cards || cards.team !== teamId || (userId && !me)) return { kind: "loading" };
    const c = cards.byRoster[athleteId];
    if (c && c.userId !== userId) {
      return {
        kind: "card",
        own: false,
        userId: c.userId,
        classYear: c.classYear,
        bio: c.bio,
        profile: c.profile,
      };
    }
    return { kind: "none" };
  };

  /*
    THE WHOLE SQUAD, in two groups: rowers, then coxswains, each in name order.
    Coxswains used to be filtered out of this list altogether — on a roster for
    an app whose setup screen asks "Rower or Coxswain", a cox who joined could
    never find themselves. They are listed apart, as a boathouse lists them,
    not left off.
  */
  const byName = (a: Athlete, b: Athlete) => a.name.localeCompare(b.name);
  const rosterNo = useRoster();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the live squad changes with rosterNo
  const rowers = useMemo(() => roster.filter((a) => !a.cox).sort(byName), [rosterNo]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the live squad changes with rosterNo
  const coxes = useMemo(() => roster.filter((a) => a.cox).sort(byName), [rosterNo]);

  const q = query.trim().toLowerCase();
  const matches = (a: Athlete) => !q || a.name.toLowerCase().includes(q);
  /*
    WHO WAS OUT THIS WEEK COMES FIRST, furthest first; everybody else keeps the
    roster's name order underneath. The screen is asking "who trained" — on a
    squad of fifty, the fourteen who did should not be scattered through the
    alphabet for the reader to hunt out. The groups (rowers, then coxswains) and
    the search are untouched, so finding one person is still one word.
  */
  const byWeek = (a: Athlete, b: Athlete) => {
    const pa = week.byId[a.id];
    const pb = week.byId[b.id];
    if (!pa !== !pb) return pa ? -1 : 1;
    if (pa && pb && pb.metres !== pa.metres) return pb.metres - pa.metres;
    return a.name.localeCompare(b.name);
  };
  const shownRowers = rowers.filter(matches).sort(byWeek);
  const shownCoxes = coxes.filter(matches).sort(byWeek);
  /* The row the console walk lights, and whose pencil it presses: the first
     rower who has joined (a profile to open, a phone a note can reach) —
     else simply the first. */
  const tourRowId = (shownRowers.find((a) => athleteHref?.(a)) ?? shownRowers[0])?.id;
  const shownCount = shownRowers.length + shownCoxes.length;

  return (
    <div className="mx-auto w-full max-w-screen-sm px-4 pb-10 pt-4">
      {/* No "Team" title — the tab bar already says it. The Roster/Workouts
          switch that used to sit here is gone for athletes too (owner,
          2026-09-21): the tab opens on the workouts, and the roster is a row
          on the Profile. The switch survives only where something still asks
          for both halves at once. */}
      {back ? (
        /* OPENED FROM THE PROFILE: a way back to it, and the name of where
           you are — the same round arrow and title All boats uses. */
        <div className="mb-1 flex items-center gap-2">
          <Link
            href={back}
            aria-label="Back to Profile"
            className="tap44 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted"
          >
            <IconArrowLeft size={14} />
          </Link>
          <h1 className="truncate text-[15px] font-semibold text-text">Team</h1>
        </div>
      ) : (
        <h1 className="sr-only">{only === "workouts" ? "Workouts" : "Team"}</h1>
      )}

      {/* sub-navigation

          THE SELECTED HALF FILLS ITS SIDE, EDGE TO EDGE (owner, 2026-09-14).
          The dark fill used to be a smaller pill floating inside a 4px inset,
          so the switch read as a box with a button loose in it. Now the two
          halves ARE the box: no padding, no gap, and `overflow-hidden` is what
          lets the fill take the container's own rounded corners with it. */}
      {!only && (
        <Segmented
          size="md"
          full
          ariaLabel="Team"
          options={[
            { key: "roster", label: "Roster" },
            { key: "workouts", label: "Workouts" },
          ]}
          value={tab}
          onChange={(t) => setTab(t as Tab)}
        />
      )}

      {tab === "roster" ? (
        <>
          {inConsole && (
            <div data-tour="coach-team-week" className={only ? "" : "mt-3"}>
              <TeamWeekStats week={week} />
            </div>
          )}

          {/* THE LIST SAYS WHAT IT IS (owner, 2026-09-19: "above the search
              please add a roster or something similar"). In the console the
              screen opens on the week's card, and the search bubble that
              followed it gave no clue that what came next was the squad. */}
          {/* No head count beside it: nobody acts on "64" (NO-SLOP 5). */}
          <div className="mt-4 mb-2 px-0.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Roster</h2>
          </div>

          {/* SEARCH — a fully round bubble. It was a dark `bg-well` hole
              (2026-09-14); the owner turned it WHITE on 2026-09-16 ("it's
              gray, I think it should be white"), same as the Workouts search. */}
          <div className="flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5">
            <span className="text-muted">
              <IconSearch size={16} />
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="w-full bg-transparent text-base text-text outline-none placeholder:text-faint"
            />
          </div>

          <div className="mt-3 flex flex-col gap-1.5">
            {shownRowers.map((a) => (
              <RosterRow
                key={a.id}
                a={a}
                tour={a.id === tourRowId ? "coach-team-first-rower" : undefined}
                onOpen={() => setOpen(a.id)}
                href={athleteHref?.(a) ?? undefined}
                action={rowAction?.(a, a.id === tourRowId)}
                photo={me && a.id === userId ? me.photo ?? null : undefined}
              />
            ))}
            {/* Coxswains, under their own heading — only when there are any to show. */}
            {shownCoxes.length > 0 && (
              <div className={`px-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted ${shownRowers.length > 0 ? "mt-3 mb-0.5" : "mb-0.5"}`}>
                Coxswains
              </div>
            )}
            {shownCoxes.map((a) => (
              <RosterRow
                key={a.id}
                a={a}
                onOpen={() => setOpen(a.id)}
                href={athleteHref?.(a) ?? undefined}
                action={rowAction?.(a, false)}
                photo={me && a.id === userId ? me.photo ?? null : undefined}
              />
            ))}
            {shownCount === 0 && (
              <div className="rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center text-[12px] text-muted">
                No one matches “{query}”.
              </div>
            )}
          </div>
        </>
      ) : (
        <TeamWorkouts inConsole={inConsole} />
      )}

      {open && <AthleteSheet athleteId={open} view={viewFor(open)} onClose={() => setOpen(null)} />}
    </div>
  );
}
