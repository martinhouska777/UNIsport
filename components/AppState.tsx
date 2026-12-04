"use client";

/*
  App-wide state. Login is REAL (Supabase session). "Has this account finished
  onboarding?" is now read from the DATABASE (the `profiles` table) rather than
  the browser — so a brand-new account onboards, and a returning account goes
  straight to the app, on any device.
*/
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import { clearOnboardingDraft, type OnboardingProfile } from "@/lib/onboarding";
import { getUniversity, LIVE_UNIVERSITY } from "@/lib/themes";
import { needsSchoolAddress, universityForEmail } from "@/lib/universityEmail";
import { usePathname, useRouter } from "next/navigation";
import { readDemoSchool, rollDemoSchool } from "@/lib/demoSchool";
import type { VarsityAthleteProfile } from "@/lib/varsity/athleteProfile";
import { defaultUnits, type Units } from "@/lib/varsity/units";
import { clearMembershipCache } from "@/lib/varsity/membership";
import { saveFailureOf, type SaveFailure } from "@/lib/saveFailure";

/*
  One account, two capabilities. `studentReady` and `varsityReady` are
  INDEPENDENT: you can hold either, or both.
    • studentReady — finished the nine-step student onboarding → Gyms, Match,
      Messages. This is the flag the app has always had.
    • varsityReady — finished the short athlete setup (name + class year). A
      rower who arrives through a team invite gets this WITHOUT answering the
      student questions; the student side stays optional and is offered from the
      mode switcher whenever they want it.
  Neither says anything about being on a squad — that's membership, and it lives
  in the database (see lib/varsity/membership).
*/
type AppState = {
  ready: boolean; // true once session + both setup flags are known
  loggedIn: boolean;
  userId: string | null;
  email: string | null; // which account you're signed in as — shown on Profile
  /** an Apple account not on a university address yet: only /verify-school is open to it */
  needsSchoolEmail: boolean;
  /*
    When this account was made (ISO), from the auth record. What "new here"
    means to the app — a first-year's Match narrows to their own year for the
    first FIRST_YEAR_OWN_YEAR_DAYS of it (lib/onboarding.ts). Null without a
    session.
  */
  signedUpAt: string | null;
  studentReady: boolean;
  varsityReady: boolean;
  /*
    Which university this account is at. Worked out from the ADDRESS you signed
    in with — "@harvard.edu" is Harvard — so nobody is ever asked to pick a
    school, and nobody can pick the wrong one. See lib/universityEmail.ts.
  */
  universityKey: string;
  /*
    The DEMO university switcher (Settings). Overrides the address for as long
    as it is set, so the white-label promise can be SEEN on one account — flip
    to Yale and the theme, crest and gyms all follow. Kept in this browser only,
    and dropped on logout so the next person starts at their own school.
  */
  setUniversity: (key: string) => void;
  /*
    Roll the demo school (lib/demoSchool.ts). Called by the sign-in screen the
    moment a sign-in works, so an account whose address we don't recognise
    lands on a DIFFERENT university each time — the white-label promise, seen
    rather than described. Ignored entirely for a real university address.
  */
  rollUniversity: () => void;
  logout: () => Promise<void>;
  saveOnboarding: (profile: OnboardingProfile) => Promise<string | null>;
  /*
    The short varsity setup: writes name/class year onto the SAME profile row
    and marks only the varsity flag, leaving the student side untouched.

    `varsity` (rowing side, cox, height, weight) and `units` go into the SAME
    write on purpose. Each of those has its own save helper elsewhere, but all
    three read-modify-write the one `profiles.data` JSON — calling them
    separately here would race, and the last one to land would drop the others.
  */
  saveVarsitySetup: (basics: {
    name: string;
    classYear: string;
    sex: string;
    varsity?: Partial<VarsityAthleteProfile>;
    units?: Partial<Units>;
  }) => Promise<SaveFailure | null>; // null = saved; otherwise why it was not
  resetOnboarding: () => Promise<void>; // temporary dev helper to replay onboarding
  /*
    Replay the SHORT ATHLETE SETUP. Sends you back through /varsity/setup —
    in THIS session only: nothing is written until the setup screen saves, so
    the squad you are on, your logs, your personal bests and your record all
    stay exactly as they were if you leave halfway or the save fails.
  */
  resetVarsitySetup: () => Promise<void>;
};

// The school for an address we don't recognise — an older account on a personal
// address, or a campus the app isn't live at yet. They still get a working app.
const DEFAULT_UNIVERSITY = "harvard";
const UNIVERSITY_STORAGE_KEY = "unisport.university"; // the demo switcher's choice

const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [supabase] = useState(() => (hasSupabaseEnv() ? createClient() : null));
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [studentReady, setStudentReady] = useState(false);
  const [varsityReady, setVarsityReady] = useState(false);
  /*
    Replaying the athlete setup, in this session. The database's flag is left
    alone until the replay SAVES (resetVarsitySetup below), so a re-read of it
    — every auth event runs one — must not wave the athlete past the setup
    screen they asked to see.
  */
  const replayingSetup = useRef(false);
  /*
    Whose setup flags are already loaded — see the auth listener below. Once
    they are, another sign-in event for the SAME account is only the browser
    re-checking the session, never a reason to start over.
  */
  const flagsFor = useRef<string | null>(null);
  /*
    The two remembered schools, read after mount (localStorage) so the server
    and the first client render agree: `chosen` is the Settings switcher's
    pick, `demo` is the one rolled at the last sign-in. Held together in one
    piece of state so this stays a single read.
  */
  const [remembered, setRemembered] = useState<{ chosen: string | null; demo: string | null }>({
    chosen: null,
    demo: null,
  });

  useEffect(() => {
    const saved = localStorage.getItem(UNIVERSITY_STORAGE_KEY);
    setRemembered({
      chosen: saved && getUniversity(saved) ? saved : null,
      demo: readDemoSchool(),
    });
  }, []);

  // Both of these are dead while the app is pinned to one school
  // (LIVE_UNIVERSITY in lib/themes.ts). They stay because unpinning must bring
  // the old behaviour back untouched — and because a stale switcher choice
  // left in localStorage must not be able to write a new one.
  const setUniversity = (key: string) => {
    if (LIVE_UNIVERSITY) return;
    if (!getUniversity(key)) return;
    setRemembered((current) => ({ ...current, chosen: key }));
    localStorage.setItem(UNIVERSITY_STORAGE_KEY, key);
  };

  const rollUniversity = () => {
    if (LIVE_UNIVERSITY) return;
    const next = rollDemoSchool();
    setRemembered((current) => ({ ...current, demo: next }));
  };

  /*
    WHICH SCHOOL — the signed-in address decides, every render.

    Nothing is stored for the real answer and nothing has to be: the address is
    on the account, so it follows you to any phone or browser you sign in on,
    and it can never drift out of date.

    The order matters. The PIN wins over everything: while the app is live at
    one school only (LIVE_UNIVERSITY in lib/themes.ts) that is the answer, and
    it is deliberately read before the switcher so a school already saved in
    someone's browser from the old switcher cannot outlive the pin.

    Everything below it is the per-account behaviour, kept whole for the day
    the pin comes off. The Settings switcher wins, because it is someone asking
    out loud. The ADDRESS comes next, and beats the dice — a real Harvard
    student is never shown Yale. Only an address we don't recognise reaches the
    demo roll, and only if that has never run do we fall back to the default.
  */
  const universityKey =
    LIVE_UNIVERSITY ??
    remembered.chosen ??
    universityForEmail(session?.user.email)?.key ??
    remembered.demo ??
    DEFAULT_UNIVERSITY;

  // Read both setup flags for a user from the DB (resilient if the table or the
  // column doesn't exist yet → treated as "set up neither side").
  const refreshOnboarded = async (userId: string) => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("profiles")
      .select("onboarding_completed, varsity_setup_completed")
      .eq("id", userId)
      .maybeSingle();
    // A read that FAILED says nothing about the account. Treating it as "never
    // onboarded" used to send a returning student back through the whole flow
    // on a network blip — and finishing it again overwrote their profile. Keep
    // whatever we knew before; a missing row (no error, no data) still counts
    // as a brand-new account.
    if (error) return;
    setStudentReady(!!data?.onboarding_completed);
    setVarsityReady(!replayingSetup.current && !!data?.varsity_setup_completed);
    flagsFor.current = userId;
  };

  useEffect(() => {
    if (!supabase) {
      setReady(true);
      return;
    }
    let active = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        /*
          A SESSION FOR AN ACCOUNT THAT IS GONE. The stored token still reads as
          signed in after the account is deleted, and everything then sent the
          browser into an app it could not use, with no way to sign in as
          someone else (owner, 2026-12-04). The server is asked once: if it
          says the user no longer exists, the session is dropped. A network
          failure is not an answer and keeps the session.
        */
        if (data.session) {
          const { data: who, error } = await supabase.auth.getUser();
          const status = (error as { status?: number } | null)?.status;
          if (!active) return;
          if ((error && (status === 401 || status === 403 || status === 404)) || (!error && !who.user)) {
            await supabase.auth.signOut({ scope: "local" });
            if (!active) return;
            setSession(null);
            return;
          }
        }
        setSession(data.session);
        if (data.session) await refreshOnboarded(data.session.user.id);
      } finally {
        // Always land on ready, even if the session or profile lookup fails —
        // otherwise the whole app sits on a loading state with no way out.
        if (active) setReady(true);
      }
    })();

    /*
      IMPORTANT: this callback must NOT be async and must NOT await any other
      Supabase call.

      supabase-js holds an internal auth lock for as long as this callback runs,
      and any Supabase call made inside it waits on that same lock — so awaiting
      the profiles query here deadlocks the client. The visible symptom is
      sign-in hanging on "Please wait…" forever with no error, because
      signInWithPassword() itself never resolves. Deferring with a 0ms timeout
      lets the lock release first.
      See https://supabase.com/docs/reference/javascript/auth-onauthstatechange
    */
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) {
        flagsFor.current = null;
        setStudentReady(false);
        setVarsityReady(false);
        setReady(true);
        return;
      }
      /*
        The SAME account again. supabase-js says SIGNED_IN every time the page
        comes back into view (another app, another tab, the phone unlocked) and
        TOKEN_REFRESHED about once an hour. Flipping `ready` off for those
        swapped the whole tab shell for the loading screen and back: the open
        chat, a half-filled form and the tour all vanished mid-use. The flags
        are re-read quietly instead.
      */
      if (s.user.id === flagsFor.current) {
        setTimeout(() => {
          if (active) void refreshOnboarded(s.user.id);
        }, 0);
        return;
      }
      // Looking up onboarding status is async, so flip `ready` off while we do
      // it — otherwise the redirect acts on the stale default and sends
      // returning accounts back through onboarding.
      setReady(false);
      setTimeout(async () => {
        if (!active) return;
        try {
          await refreshOnboarded(s.user.id);
        } finally {
          if (active) setReady(true);
        }
      }, 0);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  const logout = async () => {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
    // Drop the demo switcher's choice: the next person to sign in on this
    // browser should land at THEIR school, not at whatever was being demoed.
    // The rolled demo school stays — it is what stops the dice repeating.
    setRemembered((current) => ({ ...current, chosen: null }));
    try {
      localStorage.removeItem(UNIVERSITY_STORAGE_KEY);
    } catch {
      /* storage unavailable — the override simply outlives this session */
    }
    setStudentReady(false);
    setVarsityReady(false);
    flagsFor.current = null;
    replayingSetup.current = false;
    // The squad answer is remembered per account (lib/varsity/membership); drop
    // it so the next person to sign in on this browser is asked afresh.
    clearMembershipCache();
  };

  /*
    Returns null on success, or the error message. The caller decides what to
    do with a failure (the onboarding flow keeps its draft and says so) — this
    used to log it and mark the account onboarded anyway, so ten screens of
    answers vanished the next time the app checked the database.
  */
  const saveOnboarding = async (profile: OnboardingProfile): Promise<string | null> => {
    if (supabase && session) {
      /*
        MERGE onto whatever `data` already holds, exactly as saveVarsitySetup
        does below. The onboarding answers are only part of the blob: the varsity
        record (PRs, sick days, check-ins), units, photos, personal records and
        the notification switches all live beside them, and replacing the whole
        column — which this did until 2026-09-19 — wiped every one of them for
        anyone who replayed onboarding or set up the student side second.
      */
      const { data: row } = await supabase
        .from("profiles")
        .select("data")
        .eq("id", session.user.id)
        .maybeSingle();
      const current = (row?.data as Record<string, unknown>) ?? {};
      /*
        Replaying onboarding starts from a blank draft, so `photo` arrives as
        null even for someone who has one. Leaving a photo alone is never wrong
        — it is removed on the Profile tab, not by skipping a screen — so an
        empty answer here keeps whatever is already on the profile.
      */
      const answers = { ...profile } as Record<string, unknown>;
      if (profile.photo == null && current.photo) delete answers.photo;
      // Finishing the student flow also satisfies the varsity side: it asks for
      // the same name and class year, so nobody is sent through both.
      const { error } = await supabase.from("profiles").upsert({
        id: session.user.id,
        // The school rides along with the profile so the DATABASE knows it too
        // — matching only ever offers you partners at your own university, and
        // it reads this field (db/matching.sql).
        data: { ...current, ...answers, university: universityKey },
        onboarding_completed: true,
        varsity_setup_completed: true,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        // eslint-disable-next-line no-console
        console.error("Saving profile failed:", error.message);
        return error.message;
      }
    }
    setStudentReady(true);
    setVarsityReady(true);
    return null;
  };

  /*
    The short athlete setup. MERGES onto whatever `data` already holds rather
    than replacing it, so running this can never wipe a student profile, and
    deliberately leaves onboarding_completed alone — the student side stays
    optional until they choose it.
  */
  /*
    A FAILED SAVE STAYS ON THE SETUP SCREEN (audit, 2026-09-27). It used to
    log the error and wave the athlete through anyway: the answers were gone,
    and — after "Replay athlete setup" had cleared the flag — the next launch
    sent them back to answer everything again. Now it says whether it worked
    (null) or why not, the caller keeps the answers on screen with a Retry, and
    nothing is marked done until the database has it.
  */
  const saveVarsitySetup = async (basics: {
    name: string;
    classYear: string;
    sex: string;
    varsity?: Partial<VarsityAthleteProfile>;
    units?: Partial<Units>;
  }): Promise<SaveFailure | null> => {
    if (supabase && session) {
      const { name, classYear, sex, varsity, units } = basics;
      const { data: row, error: readError, status: readStatus } = await supabase
        .from("profiles")
        .select("data")
        .eq("id", session.user.id)
        .maybeSingle();
      // The write below MERGES onto what this read returned. A read that
      // failed returned nothing, and merging onto nothing would replace the
      // whole profile — PRs, days out, check-ins — with just these answers.
      if (readError) return saveFailureOf(readError, readStatus);
      const current = (row?.data as Record<string, unknown>) ?? {};
      const { error, status } = await supabase.from("profiles").upsert({
        id: session.user.id,
        data: {
          ...current,
          university: universityKey, // same reason as in saveOnboarding above
          name,
          classYear,
          sex,
          // Both are sub-keys, so they merge onto whatever is already there
          // rather than replacing it — someone re-running setup keeps their PRs.
          varsity: { ...((current.varsity as object) ?? {}), ...(varsity ?? {}) },
          units: { ...defaultUnits, ...((current.units as object) ?? {}), ...(units ?? {}) },
        },
        varsity_setup_completed: true,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        // eslint-disable-next-line no-console
        console.error("Saving varsity setup failed:", error.message);
        return saveFailureOf(error, status);
      }
    }
    replayingSetup.current = false;
    setVarsityReady(true);
    return null;
  };

  const resetOnboarding = async () => {
    if (supabase && session) {
      await supabase
        .from("profiles")
        .update({ onboarding_completed: false })
        .eq("id", session.user.id);
    }
    // Replaying onboarding means starting it over, so the half-finished answers
    // the flow remembers must go too — otherwise it resumes on the last screen.
    clearOnboardingDraft();
    setStudentReady(false);
  };

  /*
    The varsity twin of the above — but it writes NOTHING (audit,
    2026-09-27). It used to clear varsity_setup_completed in the database
    first, so a setup save that then failed left the account marked as never
    set up, and the next launch sent the athlete back through it. Now the
    replay is this session's: the flag in the database stays true until the
    setup screen saves (which sets it again), and quitting halfway — or
    reloading — leaves the record exactly as it was.
  */
  const resetVarsitySetup = async () => {
    replayingSetup.current = true;
    setVarsityReady(false);
  };

  /*
    THE .edu RULE FOR SIGN IN WITH APPLE (lib/universityEmail.ts). Until the
    account is on a university address, every page but the public ones sends
    it to /verify-school, so no part of the app is reachable around it.
  */
  const needsSchoolEmail = needsSchoolAddress(session?.user);
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!needsSchoolEmail || !pathname) return;
    const open = ["/verify-school", "/login", "/auth", "/privacy", "/terms", "/about", "/contact"];
    if (pathname === "/" || open.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return;
    router.replace(`/verify-school?next=${encodeURIComponent(pathname)}`);
  }, [needsSchoolEmail, pathname, router]);

  return (
    <AppStateContext.Provider
      value={{
        ready,
        loggedIn: !!session,
        userId: session?.user.id ?? null,
        email: session?.user.email ?? null,
        needsSchoolEmail,
        signedUpAt: session?.user.created_at ?? null,
        studentReady,
        varsityReady,
        universityKey,
        setUniversity,
        rollUniversity,
        logout,
        saveOnboarding,
        saveVarsitySetup,
        resetOnboarding,
        resetVarsitySetup,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used inside <AppStateProvider>");
  return ctx;
}
