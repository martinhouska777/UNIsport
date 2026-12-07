/*
  TEAMMATE CARDS — what the squad sees when it opens a rower on the Team list.
  ---------------------------------------------------------------------------
  The card used to be DERIVED from the roster id (lib/varsity/teamProfiles):
  an invented height, weight, class and set of erg bests under a real name,
  and your own row disagreed with your own profile (audit, 2026-09-27). Now a
  card is the rower's own record, or nothing:

    • YOUR row    — your own profile, read the way your Profile tab reads it.
    • EVERYONE ELSE — their own record, keyed by their account id, which is
                    their id on the squad (2026-12-04: the hand-typed HUBC list
                    and "Which of these is you?" are gone).

  Other people's cards come through the `varsity_team_cards` function
  (db/varsity_team_cards_2026-09-27.sql), because a profile row is readable by
  its owner only. Until that SQL is applied the read fails, `fetchTeamCards`
  answers null, and every row but your own is "No profile yet" — never an
  invented one.
*/
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import { withDefaults, type VarsityAthleteProfile } from "./athleteProfile";
import { setRoster, type Athlete, type Side } from "./coachLineup";

export type TeamCard = {
  /** The account, for their calendar. */
  userId: string;
  name: string;
  classYear: string;
  /** Their short bio, empty when they wrote none. */
  bio: string;
  profile: VarsityAthleteProfile;
};

type CardRow = {
  user_id: string;
  name: string | null;
  class_year: string | null;
  roster_id: string | null;
  card: (Partial<VarsityAthleteProfile> & { bio?: string }) | null;
};

/**
 * Every linked teammate's card, keyed by ROSTER id. Null when there is no
 * answer (no database, no squad, or the function isn't there yet).
 */
export async function fetchTeamCards(teamId: string | null): Promise<Record<string, TeamCard> | null> {
  if (!teamId || !hasSupabaseEnv()) return null;
  const supabase = createClient();
  const { data, error } = await supabase.rpc("varsity_team_cards", { p_team: teamId });
  if (error || !Array.isArray(data)) {
    // Not applied yet, or refused — "No profile yet" for everyone, not a crash.
    if (error) console.error("fetchTeamCards:", error.message);
    return null;
  }
  const rows = data as CardRow[];
  const toCard = (r: CardRow): TeamCard => {
    const classYear = (r.class_year ?? "").trim();
    return {
      userId: r.user_id,
      name: (r.name ?? "").trim(),
      classYear,
      bio: (r.card?.bio ?? "").trim(),
      profile: withDefaults(r.card ?? undefined, classYear),
    };
  };
  // Keyed by ACCOUNT id: the squad's ids are the members' own (coachLineup roster).
  const out: Record<string, TeamCard> = {};
  for (const r of rows) out[r.user_id] = toCard(r);
  return out;
}

/*
  ONE TEAMMATE'S PHOTO, read when their card opens (db/varsity_bio_photo_2026-12-06.sql).
  Not part of the cards: they load with the roster, and every photo on every
  roster read would be megabytes. Remembered for the session once seen.
*/
const photoCache = new Map<string, string | null>();
const photoLoads = new Map<string, Promise<string | null>>();
/** A photo already seen this session, without asking again (undefined = not read yet). */
export function cachedTeammatePhoto(userId: string): string | null | undefined {
  return photoCache.get(userId);
}
export async function fetchTeammatePhoto(userId: string): Promise<string | null> {
  if (photoCache.has(userId)) return photoCache.get(userId) ?? null;
  if (!hasSupabaseEnv()) return null;
  // The Team list asks for every row at once: one read per person, shared.
  const loading = photoLoads.get(userId);
  if (loading) return loading;
  const load = (async () => {
    const { data, error } = await createClient().rpc("varsity_teammate_photo", { p_user: userId });
    photoLoads.delete(userId);
    if (error) return null; // not cached, so the next open tries again
    const photo = typeof data === "string" && data ? data : null;
    photoCache.set(userId, photo);
    return photo;
  })();
  photoLoads.set(userId, load);
  return load;
}

const initialsOf = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2);
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

/*
  THE SQUAD FOR BOATS AND THE TEAM LIST: every approved member who has done
  the athlete setup (said rower or cox), so the coach's own account is not a
  rower. Cached per team; `force` reads it again.
*/
let rosterTeam: string | null = null;
let rosterLoad: Promise<void> | null = null;
export function loadRoster(teamId: string, force = false): Promise<void> {
  if (!force && rosterTeam === teamId && rosterLoad) return rosterLoad;
  rosterTeam = teamId;
  rosterLoad = (async () => {
    if (!hasSupabaseEnv()) return;
    const supabase = createClient();
    const { data, error } = await supabase.rpc("varsity_team_cards", { p_team: teamId });
    if (error || !Array.isArray(data)) {
      if (error) console.error("loadRoster:", error.message);
      rosterLoad = null; // a failed read is tried again next time
      return;
    }
    const list: Athlete[] = [];
    for (const r of data as CardRow[]) {
      const boatRole = r.card?.boatRole;
      if (!boatRole) continue;
      const name = (r.name ?? "").trim();
      if (!name) continue;
      const cox = boatRole === "Coxswain";
      const side = (cox ? "B" : (r.card?.side as Side | undefined)) ?? "B";
      list.push({ id: r.user_id, initials: initialsOf(name), name, side, ...(cox ? { cox: true } : {}) });
    }
    list.sort((x, y) => x.name.localeCompare(y.name));
    setRoster(list);
  })();
  return rosterLoad;
}
