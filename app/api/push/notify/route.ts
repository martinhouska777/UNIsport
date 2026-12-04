/*
  POST /api/push/notify
  Body: { kind, ...ids, preview? }

  Every real event notification the app sends, in one route. Three families:

    DM        "message" | "plan" | "plan_update"     needs conversationId
    Social    "follow"                               needs targetId
              "partner"  (did you train with me?)    needs logId
    Varsity   "team_plan" | "team_lineup" | "note"   the coach telling the squad
                                                     ("note" needs athleteId)
              "join_request"                         a rower asked to join → the
                                                     team's coaches and captains
              "join_approved"                        a rower was let in → them
                                                     (needs targetId)
              "group_log"                            a rower saved a session → the
                                                     others in their group (needs logId)

  WHO receives it is never taken from the browser. The caller sends an id for the
  thing that happened and a short preview of what they already wrote; the
  recipients, the sender's name and the team name are resolved server-side by
  SECURITY DEFINER RPCs (db/push_notify.sql, db/varsity_push_notify.sql), which
  also enforce membership — and, for the varsity kinds, that the caller really is
  a coach. Fails soft (401/403/503) so a failed notification never breaks the
  thing it was announcing.
*/
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendToSubscriptions, hasVapidConfig, type StoredSubscription } from "@/lib/push/server";
import { parseSessionKey, toISO } from "@/lib/varsity/coachPlan";

export const runtime = "nodejs";

const clip = (s: string, n = 120) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

const TEAM_KINDS = ["team_plan", "team_lineup", "note"] as const;
const JOIN_KINDS = ["join_request", "join_approved"] as const;
type Kind =
  | "message"
  | "plan"
  | "plan_update"
  | "follow"
  | "partner"
  | "group_log"
  | (typeof TEAM_KINDS)[number]
  | (typeof JOIN_KINDS)[number];
const isTeamKind = (k: string): k is (typeof TEAM_KINDS)[number] =>
  (TEAM_KINDS as readonly string[]).includes(k);
const isJoinKind = (k: string): k is (typeof JOIN_KINDS)[number] =>
  (JOIN_KINDS as readonly string[]).includes(k);

export async function POST(request: Request) {
  if (!hasVapidConfig()) return Response.json({ error: "unconfigured" }, { status: 503 });

  let body: {
    conversationId?: string;
    athleteId?: string;
    targetId?: string;
    logId?: string;
    kind?: string;
    preview?: string;
    dayKey?: string; // varsity kinds: the practice this is about (coachPlan → sessionKey)
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  const raw = body.kind ?? "";
  const kind: Kind = isTeamKind(raw) || isJoinKind(raw)
    ? raw
    : raw === "plan" || raw === "plan_update" || raw === "follow" || raw === "partner" || raw === "group_log"
      ? raw
      : "message";
  const preview = (body.preview ?? "").trim();
  /*
    WHERE THE TAP LANDS for a lineup: Home, open on the practice's DAY, so a
    Thursday-afternoon buzz does not drop the rower on today's page with the
    boats a scroll and two arrow taps away. Only a date ever reaches the URL —
    the key is parsed here and rebuilt, and a key that isn't one falls back to
    plain Home.
  */
  const practiceDay = body.dayKey ? parseSessionKey(body.dayKey) : null;
  const homeUrl = practiceDay ? `/varsity/home?d=${toISO(practiceDay.date)}` : "/varsity/home";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  /* ── Who gets it ── */
  let subs: StoredSubscription[] = [];
  if (isTeamKind(kind)) {
    // The squad, or one athlete for a note. Both RPCs refuse anyone who is not
    // an approved coach of the team, so an athlete cannot push to their squad.
    // The squad call names the KIND, so each athlete's own switch for it is
    // read (db/varsity_push_kinds.sql); if that file hasn't been run yet the
    // kind-less function answers instead, with the old single switch.
    const squad = async () => {
      const byKind = await supabase.rpc("team_push_targets", { p_kind: kind });
      return byKind.error ? await supabase.rpc("team_push_targets") : byKind;
    };
    const { data, error } =
      kind === "note"
        ? body.athleteId
          ? await supabase.rpc("athlete_push_targets", { p_athlete: body.athleteId })
          : { data: null, error: { message: "missing athleteId" } }
        : await squad();
    if (error) return Response.json({ error: "forbidden" }, { status: 403 });
    subs = (data as StoredSubscription[]) ?? [];
  } else if (isJoinKind(kind)) {
    // "join_request": the coaches and captains of the team the caller has
    // just asked to join (db/patch_varsity_invites_2026-10-11.sql works out
    // which, and only for a request a few minutes old). "join_approved": the
    // rower, and only if the caller runs a team they are now on.
    if (kind === "join_approved" && !body.targetId) {
      return Response.json({ error: "bad_request" }, { status: 400 });
    }
    const { data, error } =
      kind === "join_request"
        ? await supabase.rpc("join_request_push_targets")
        : await supabase.rpc("join_approved_push_targets", { p_athlete: body.targetId });
    if (error) return Response.json({ error: "forbidden" }, { status: 403 });
    subs = (data as StoredSubscription[]) ?? [];
  } else if (kind === "partner") {
    // The person named as a training partner. The RPC hands over their devices
    // only to that session's logger, and only while the tag is pending.
    if (!body.logId) return Response.json({ error: "bad_request" }, { status: 400 });
    const { data, error } = await supabase.rpc("partner_push_targets", { p_log_id: body.logId });
    if (error) return Response.json({ error: "forbidden" }, { status: 403 });
    subs = (data as StoredSubscription[]) ?? [];
  } else if (kind === "group_log") {
    // The others in the caller's group, for a session of theirs saved in the
    // last few minutes (db/varsity_groups_2026-12-04.sql).
    if (!body.logId) return Response.json({ error: "bad_request" }, { status: 400 });
    const { data, error } = await supabase.rpc("group_log_push_targets", { p_log: body.logId });
    if (error) return Response.json({ error: "forbidden" }, { status: 403 });
    subs = (data as StoredSubscription[]) ?? [];
  } else if (kind === "follow") {
    // The person who was followed. The RPC refuses unless the follow actually
    // exists, so a made-up id reaches nobody.
    if (!body.targetId) return Response.json({ error: "bad_request" }, { status: 400 });
    const { data, error } = await supabase.rpc("follow_push_targets", { target: body.targetId });
    if (error) return Response.json({ error: "forbidden" }, { status: 403 });
    subs = (data as StoredSubscription[]) ?? [];
  } else {
    if (!body.conversationId) return Response.json({ error: "bad_request" }, { status: 400 });
    const { data, error } = await supabase.rpc("dm_push_targets", {
      conversation_id: body.conversationId,
      // "plan_update" asks the database the same question "plan" does — the
      // recipient's "Session invites" preference governs the whole life of a
      // plan, not just the invite. Mapping it here keeps that one preference
      // in one place instead of adding a second key nobody would find.
      kind: kind === "plan_update" ? "plan" : kind,
    });
    if (error) return Response.json({ error: "forbidden" }, { status: 403 });
    subs = (data as StoredSubscription[]) ?? [];
  }
  if (subs.length === 0) return Response.json({ ok: true, sent: 0 }); // nobody wants it

  // Sender's name, resolved server-side (not trusted from the client).
  const { data: senderName } = await supabase.rpc("my_display_name");
  const who = (senderName as string) || "Someone";

  /* ── What it says ──
     The varsity notifications are titled with the TEAM, not the coach: on a
     lock screen "Harvard Rowing" is what tells you which part of your life this
     is, and the coach's name is already the only person who could have sent it. */
  let team = "Your team";
  if (isTeamKind(kind) || isJoinKind(kind)) {
    const { data: membership } = await supabase.rpc("varsity_my_membership");
    const row = Array.isArray(membership) ? membership[0] : membership;
    team = (row?.team_name as string) || team;
  }

  const payload = {
    message: {
      title: who,
      body: preview ? clip(preview) : "sent you a message",
      url: "/messages",
    },
    plan: {
      title: "Session invite",
      body: preview ? `${who} proposed a session: ${clip(preview)}` : `${who} proposed a session`,
      url: "/messages",
    },
    /* A follow opens the FOLLOWER's profile, not the reader's own — the useful
       next move is looking at who this is and following back. `preview` carries
       a line about them (their sport, their gym) when the caller knows one. */
    follow: {
      title: who,
      body: preview ? `started following you, ${clip(preview)}` : "started following you",
      url: `/people/${user.id}`,
    },
    /* "Did you train with Sam today?" — a question, because it is one: the
       tag counts for nobody until this person says yes. Opens the Profile tab,
       where the Yes / No card sits at the top. */
    partner: {
      title: `Did you train with ${who} today?`,
      body: preview ? clip(preview) : "",
      url: "/profile",
    },
    // Everything that happens to a plan AFTER the invite: accepted, declined,
    // cancelled, moved, or "I've said we trained, your turn". The client sends
    // the verb and the time; the name is still resolved server-side.
    plan_update: {
      title: "Session plan",
      body: preview ? `${who} ${clip(preview)}` : `${who} updated a session`,
      url: "/messages",
    },
    team_plan: {
      title: team,
      body: preview ? `Training published: ${clip(preview)}` : "Your training is published",
      url: "/varsity/home",
    },
    team_lineup: {
      title: team,
      // Deliberately not "you're in the 2 seat": the boats hold the demo roster,
      // so which seat belongs to which ACCOUNT isn't known yet. Says what is
      // true and sends them to the boats.
      body: preview ? `Lineups are up: ${clip(preview)}` : "Lineups are up",
      url: homeUrl,
    },
    note: {
      title: `${who} left you a note`,
      body: preview ? clip(preview) : "Open your Home to read it",
      url: "/varsity/home",
    },
    // Opens the list with the Let in button on it.
    join_request: {
      title: team,
      body: `${who} asked to join`,
      url: "/varsity/coach/settings/waiting",
    },
    join_approved: {
      title: team,
      body: "You're in. Welcome to the team.",
      url: "/varsity/home",
    },
    // Opens the leaderboards with their calendar on top, the session in it.
    group_log: {
      title: who,
      body: preview ? `logged ${clip(preview)}` : "logged a session",
      url: `/varsity/profile/leaderboards?p=${user.id}`,
    },
  }[kind];

  const { sent, deadEndpoints } = await sendToSubscriptions(subs, payload);

  /*
    TIDY UP THE PHONES THAT HAVE GONE (uninstalled, cleared, expired).

    These rows belong to the RECIPIENT, not to the caller, so this cannot be a
    thing the caller's own key is allowed to do. It used to go through
    `push_forget`, a function any signed-in user could call with any list of
    endpoints — so anyone could have silently switched off the notifications of
    the people they were messaging, with no warning to them and no way to tell
    why they had stopped (audit, 2026-09-19).

    It is now the SERVER's own key doing it, on endpoints the push service
    itself just reported as dead (404/410), and the function is no longer
    callable from a browser at all (db/push_notify.sql).

    No service-role key configured? Skip it. A stale row costs one wasted send
    next time; it is never worth failing the notification over.
  */
  if (deadEndpoints.length) {
    const admin = createAdminClient();
    if (admin) {
      await admin.from("push_subscriptions").delete().in("endpoint", deadEndpoints);
    } else {
      console.warn("push/notify: no service role key, leaving", deadEndpoints.length, "dead endpoints");
    }
  }

  return Response.json({ ok: true, sent });
}
