"use client";

/*
  ZONE 2 (post-login) shell.
  - Loads the logged-in user's university theme at runtime (from data).
  - Renders the persistent bottom navigation around each tab page.
  - While real auth doesn't exist yet, it redirects to Zone 1 if the demo
    user isn't "logged in".
*/
import { useCallback, useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAppState } from "@/components/AppState";
import { varsityFirstHome } from "@/lib/varsity/invites";
import ThemeProvider from "@/components/ThemeProvider";
import LoadingGate from "@/components/LoadingGate";
import BottomNav from "@/components/BottomNav";
import SideNav from "@/components/SideNav";
import TourGate from "@/components/tour/TourGate";
import TourInviteProbe from "@/components/tour/TourInviteProbe";
import SchoolIntro from "@/components/SchoolIntro";
import { useDoor } from "@/components/useDoor";
import { appTour } from "@/lib/tour";
import { getUniversity, neutralTheme } from "@/lib/themes";
import { isLaunch, lastHome, signedOutHome } from "@/lib/installedApp";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready, loggedIn, studentReady, varsityReady, universityKey, userId } = useAppState();
  // Before the school's opening morning, a finished student waits on /opening.
  const door = useDoor();
  const router = useRouter();
  const pathname = usePathname();

  /*
    The tour waits for the welcome. SchoolIntro says when it is out of the way —
    immediately, when there was no welcome to play — and until then the walk
    would be talking to a screen nobody can see through.

    (Marking the mode as "student" moved into SchoolIntro with this: it has to
    happen AFTER something has looked at where we came from, and this ran
    before the app state was even known.)
  */
  const [welcomeOver, setWelcomeOver] = useState(false);
  const showTour = useCallback(() => setWelcomeOver(true), []);

  useEffect(() => {
    if (!ready) return;
    if (!loggedIn) router.replace(signedOutHome());
    // These tabs ARE the student side, so they need the student setup. A rower
    // who came in through a team link (the installed app opens on /match) goes
    // to Varsity instead; choosing "Student" in the mode switcher still goes
    // straight to the onboarding.
    else if (!studentReady) router.replace(varsityFirstHome(varsityReady) ?? "/onboarding");
    else if (door.closed) router.replace("/opening");
  }, [ready, loggedIn, studentReady, varsityReady, door.closed, router]);

  /*
    THE APP OPENS ON MATCH (owner, 2026-10-03). New installs get that from the
    manifest; a phone that installed the app before keeps the start address it
    was given then — /gyms — and iOS never re-reads it. So a LAUNCH onto /gyms
    (the installed app, a fresh page load, nowhere it came from, no history) is
    sent on to Match. Tapping the Gyms tab is a client-side move and never
    reaches this; it runs once, on the load.
  */
  /*
    …AND IT OPENS WHERE YOU WERE LAST (owner, 2026-12-05: "it will straight go
    to app without website just show the animation and be there"). A rower who
    was on Varsity last time opens on Varsity, its intro playing, not on Match.
  */
  useEffect(() => {
    if (!ready || !loggedIn || !isLaunch()) return;
    const last = lastHome();
    if (varsityReady && last && last.startsWith("/varsity")) router.replace(last);
    else if (window.location.pathname === "/gyms") router.replace("/match");
  }, [ready, loggedIn, varsityReady, router]);

  const uni = getUniversity(universityKey);
  const theme = uni?.theme ?? neutralTheme;

  // Never `null` while deciding — see components/LoadingGate.tsx.
  if (!ready || !loggedIn || !studentReady || door.checking || door.closed) {
    return (
      /*
        The SAME light variant the real shell gets, two lines down. Without it
        the waiting screen was always the dark set, so everyone in light mode —
        which is most people — opened the app on a dark screen that turned
        light the moment the session came back (audit, 2026-09-19).
      */
      <ThemeProvider tokens={theme} light={uni?.themeLight} paintRoot className="bg-background">
        <LoadingGate />
      </ThemeProvider>
    );
  }

  return (
    /*
      Phone: a column with the tab bar underneath it.
      Laptop (lg and up): the same thing turned on its side — SideNav on the
      left, page beside it, BottomNav hidden. Only the flex direction changes,
      so no screen has to know which one it's in.
    */
    <ThemeProvider
      tokens={theme}
      light={uni?.themeLight}
      paintRoot
      className="flex h-dvh flex-col overflow-hidden bg-background lg:flex-row"
    >
      <SideNav />
      {/* Keying on the route remounts the tab subtree so the entrance
          animation replays on every navigation; main stays the scroll
          container so sticky headers keep working. */}
      <main
        key={pathname}
        className="app-page-enter flex flex-1 flex-col overflow-y-auto"
      >
        {children}
      </main>
      <BottomNav />
      {/*
        The tour. Mounted last so everything it points at — the navs here, the
        screen's own content inside <main> — is above it in the tree, and mounted
        for the WHOLE shell rather than per screen: it walks across the tabs on
        its own, so anything keyed to the route would unmount itself mid-walk.
        It decides for itself whether to appear (components/tour/TourGate).
      */}
      {userId && welcomeOver && <TourGate key={userId} tour={appTour} userId={userId} />}
      {/* While it runs: is there an invite to show? (components/tour/TourInviteProbe) */}
      <TourInviteProbe />
      {/*
        The welcome, last of all so it covers everything. It decides for itself
        whether this is an arrival worth greeting (components/SchoolIntro) and
        lets the tour go once it is done.
      */}
      <SchoolIntro onFinished={showTour} />
    </ThemeProvider>
  );
}
