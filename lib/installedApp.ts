/*
  THE APP ON THE HOME SCREEN never shows the website (owner, 2026-12-05: "when
  you put it on home screen and you signed in it will straight go to app
  without website just show the animation and be there").

  An iPhone keeps a home-screen app's sign-in apart from Safari's, so the first
  launch is often signed out. Signed out, the installed app opens the sign-in
  screen instead of the landing page. Signed in, it opens the side you were
  last on: Varsity (with its intro) or Match.
*/

/** True inside the app opened from the home screen, not a browser tab. */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Where someone signed out goes: the sign-in screen in the installed app, the landing otherwise. */
export function signedOutHome(): string {
  return isInstalledApp() ? "/login" : "/";
}

const LAST_HOME = "unisport.lastHome";

/** Remembered by each side's shell, so the next launch opens there. */
export function rememberHome(path: "/match" | "/varsity/home" | "/varsity/coach") {
  try {
    localStorage.setItem(LAST_HOME, path);
  } catch {
    /* private browsing: the app opens on Match as before */
  }
}

export function lastHome(): string | null {
  try {
    return localStorage.getItem(LAST_HOME);
  } catch {
    return null;
  }
}

/*
  A LAUNCH, not a move inside the app: a fresh page load in the installed app
  with nowhere it came from. Tapping a tab never counts.
*/
export function isLaunch(): boolean {
  if (!isInstalledApp()) return false;
  // Once per opening: switching to Match afterwards must not bounce you back.
  try {
    if (sessionStorage.getItem("unisport.launched")) return false;
    sessionStorage.setItem("unisport.launched", "1");
  } catch {
    /* storage off: fall through to the page-load check */
  }
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === "navigate" && !document.referrer && window.history.length <= 1;
}
