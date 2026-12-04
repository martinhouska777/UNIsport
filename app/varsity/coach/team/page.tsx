"use client";

/*
  Team tab of the console — THE SAME SCREEN THE ATHLETES SEE.

  The owner's rule: a coach should not be reading a different set of numbers to
  their squad. So this renders components/varsity/team/TeamScreen — the roster,
  the erg boards and the water telemetry, exactly as a rower gets them — and
  adds what a coach has and a rower does not:
    • tapping a rower who is also a real account on this squad opens their full
      training screen (/varsity/coach/athlete/[id]) instead of the read-only
      squad profile sheet;
    • a NOTE button in every row, between the name and the side (owner,
      2026-09-13). It replaced the big "Write a technical note" button that
      sat on top of the list and made you pick the rower a second time. Red
      when that rower already has a note.

  Running the squad — the waiting room, invite links, captains — is NOT here
  any more. It lives behind the gear in the top bar (/varsity/coach/settings),
  because it is a settings job you do once, not something you look at daily.

  SEAT RACES ARE NOT HERE ANY MORE (owner, 2026-10-01). The Team | Seat races
  switch and its screen are gone: seat racing is built into the race pieces on
  the Workouts tab (the coach's Switch button, the Switches tab, and the
  Switches list under Ranking — lib/varsity/raceSwitch.ts).

  Accounts are not linked to the (still mock) roster yet, so the two are matched
  by NAME — the same stand-in lib/varsity/demoAthlete.ts and lineupStore.ts use.
  Only an approved account on the team can get a note, so a rower who hasn't
  joined gets a one-line sheet saying so instead of an editor.
*/
import { useEffect, useMemo, useState } from "react";
import TeamScreen from "@/components/varsity/team/TeamScreen";
import NoteEditor from "@/components/varsity/coach/notes/NoteEditor";
import Sheet from "@/components/varsity/Sheet";
import { useMembership } from "@/components/varsity/useMembership";
import { can, fetchSquad } from "@/lib/varsity/membership";
import { rosterIdForName } from "@/lib/varsity/demoAthlete";
import { fetchNotes, type TeamMember } from "@/lib/varsity/notesStore";
import { isDemoAccount, DEMO_ROSTER_PREFIX } from "@/lib/varsity/demoSeason";
import { IconPencil } from "@/components/icons";

export default function CoachTeamPage() {
  const { membership, loading } = useMembership();
  const role = membership?.role ?? null;
  const teamId = membership?.teamId ?? null;
  const writesNotes = !!role && can.writeNotes(role);
  // roster id → the account id of the person who is that rower.
  const [accounts, setAccounts] = useState<Record<string, string>>({});
  const [demoAccount, setDemoAccount] = useState(false);
  useEffect(() => {
    let active = true;
    void isDemoAccount().then((d) => active && setDemoAccount(d));
    return () => {
      active = false;
    };
  }, []);
  /* Who can get a note: every approved account on the team, by the name they
     joined with, the same list `accounts` comes from. It used to be every
     account that had finished the STUDENT onboarding (get_team_roster), which
     a rower who joins through the team's invite never does, so no rower on the
     team could be sent one (2026-10-18). */
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [squadRead, setSquadRead] = useState(false);
  // The notes they already have (account id → note).
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [notesRead, setNotesRead] = useState(false);
  const membersRead = squadRead && notesRead;
  const [writing, setWriting] = useState<TeamMember | null>(null);
  const [notJoined, setNotJoined] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId || !role || !can.readTraining(role)) return;
    let active = true;
    fetchSquad(teamId).then((squad) => {
      if (!active) return;
      const map: Record<string, string> = {};
      const approved: TeamMember[] = [];
      for (const m of squad) {
        if (m.status !== "approved") continue;
        approved.push({ id: m.userId, name: m.name });
        const id = rosterIdForName(m.name);
        if (id) map[id] = m.userId;
      }
      setAccounts(map);
      setMembers(approved);
      setSquadRead(true);
    });
    return () => {
      active = false;
    };
  }, [teamId, role]);

  useEffect(() => {
    if (!writesNotes) return;
    let active = true;
    fetchNotes().then((n) => {
      if (!active) return;
      setNotes(n);
      setNotesRead(true);
    });
    return () => {
      active = false;
    };
  }, [writesNotes]);

  // roster id → the account that can receive a note.
  const memberByRosterId = useMemo(() => {
    const map: Record<string, TeamMember> = {};
    for (const m of members) {
      const id = rosterIdForName(m.name);
      if (id) map[id] = m;
    }
    return map;
  }, [members]);

  if (loading || !membership) {
    return (
      <p className="px-4 py-16 text-center text-sm text-muted">
        Loading the team…
      </p>
    );
  }

  return (
    <>
      <TeamScreen
        /* Just the roster — Workouts is its own tab in the console. */
        only="roster"
        /* THE CONSOLE. It is what puts the squad's week above the roster
           (components/varsity/team/TeamWeekStats) — a rower's own Team tab
           does not get it, on the owner's call. */
        inConsole
        /* A coach (not a captain) gets the note button in each row. */
        rowAction={
          writesNotes
            ? (a, tour) => {
                const member = memberByRosterId[a.id];
                const hasNote = !!(member && notes[member.id]?.trim());
                return (
                  <>
                    {/* The console walk presses the lit row's pencil to show how
                        a note is written (lib/varsity/coachTour.ts); with nobody
                        there to send it to, it says so and moves on. */}
                    {tour && membersRead && !member && <span hidden data-tour-absent="coach-team-note" />}
                    <button
                      type="button"
                      onClick={() =>
                        member ? setWriting(member) : setNotJoined(a.name)
                      }
                      data-tour={tour && member ? "coach-team-note" : undefined}
                      aria-label={`${hasNote ? "Edit the" : "Write a"} technical note for ${a.name}`}
                      /* THE PENCIL IS THE SCHOOL'S COLOUR — crimson at Harvard,
                       navy at Yale — and never a fixed red (owner, 2026-09-17:
                       "I want it in red, so it's working… the colour would be
                       according to the school"). It used to be grey until a
                       note existed, which read as switched off. It is live in
                       every row now, and a row that already HAS a note is the
                       filled one. */
                      className={`tap44 press-icon flex h-8 w-8 items-center justify-center rounded-lg border text-primary ${
                        hasNote
                          ? "border-primary-line bg-primary-tint"
                          : "border-border bg-surface"
                      }`}
                    >
                      <IconPencil size={14} />
                    </button>
                  </>
                );
              }
            : undefined
        }
        athleteHref={(a) => {
          const userId = accounts[a.id];
          if (userId) return `/varsity/coach/athlete/${userId}`;
          // The demo account opens every rower (lib/varsity/demoSeason.ts).
          return demoAccount ? `/varsity/coach/athlete/${DEMO_ROSTER_PREFIX}${a.id}` : null;
        }}
      />

      {notJoined && (
        <Sheet title="Technical note" onClose={() => setNotJoined(null)}>
          <p className="py-4 text-center text-[13px] leading-relaxed text-muted">
            {notJoined} hasn&rsquo;t joined the app yet.
          </p>
        </Sheet>
      )}

      {writing && (
        <NoteEditor
          member={writing}
          initialNote={notes[writing.id] ?? ""}
          onBack={() => setWriting(null)}
          onSaved={(n) => {
            setNotes((prev) => {
              const next = { ...prev };
              if (n) next[writing.id] = n;
              else delete next[writing.id];
              return next;
            });
            setWriting(null);
          }}
        />
      )}
    </>
  );
}
