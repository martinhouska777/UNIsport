/*
  THE APP ON THE HOME SCREEN never shows the website (owner, 2026-12-05: "when
  you put it on home screen and you signed in it will straight go to app
  without website just show the animation and be there").

  An iPhone keeps a home-screen app's sign-in apart from Safari's, so the first
  launch is often signed out. Signed out, the installed app opens the sign-in
  screen instead of the landing page. Signed in, anyone on a team opens on
  Varsity with its intro, everyone else on Match (owner, 2026-12-05: "when the
  app opens it is smooth and even for me it opens in varsity with the animation").

  The choice is made by LAUNCH_SCRIPT, in the page's head, before anything is
  drawn: deciding after sign-in had loaded painted the website first.
*/

/** True inside the app opened from the home screen (or the App Store app), not a browser tab. */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    /UNIsportApp/.test(window.navigator.userAgent)
  );
}

/** Where someone signed out goes: the sign-in screen in the installed app, the landing otherwise. */
export function signedOutHome(): string {
  return isInstalledApp() ? "/login" : "/";
}

const LAST_HOME = "unisport.lastHome";
const LAUNCH_CHECK = "unisport.launchCheck";

/** True once, on a launch that opened Match without knowing about a team. */
export function takeLaunchCheck(): boolean {
  try {
    const v = sessionStorage.getItem(LAUNCH_CHECK);
    sessionStorage.removeItem(LAUNCH_CHECK);
    return v === "1";
  } catch {
    return false;
  }
}

/** Set by the Varsity shells: this person is on a team, so the app opens on Varsity. */
export function rememberHome(path: "/varsity/home") {
  try {
    localStorage.setItem(LAST_HOME, path);
  } catch {
    /* private browsing: the app opens on Match */
  }
}

/** Someone not on a team (or a new account on this phone) opens on Match again. */
export function forgetHome() {
  try {
    localStorage.removeItem(LAST_HOME);
  } catch {
    /* nothing to forget */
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
  Runs inline at the top of <body>, before the first paint. Only on a LAUNCH:
  the installed app, onto its front door ("/", "/match", or "/gyms" from an
  old install), once per opening. A signed-in phone has the Supabase cookie
  (sb-…-auth-token), readable here. The page is hidden while it moves on, so
  the website never shows.

  Kept as ONE plain string with the keys passed in at the end: the production
  build folded the old mix of quotes and template strings and dropped a piece
  of it, so the live script did not parse and never ran (found 2026-12-05).
*/
const LAUNCH_BODY =
  'function(K,C){try{var n=navigator,p=location.pathname;if(!(matchMedia("(display-mode: standalone)").matches||n.standalone===true||/UNIsportApp/.test(n.userAgent)))return;if(p!=="/"&&p!=="/match"&&p!=="/gyms")return;if(sessionStorage.getItem("unisport.launched"))return;sessionStorage.setItem("unisport.launched","1");var t="/login";if(/(^|; *)sb-[^=]*-auth-token/.test(document.cookie)){var h=localStorage.getItem(K);t=h&&h.indexOf("/varsity")===0?"/varsity/home":"/match"}if(t==="/match")sessionStorage.setItem(C,"1");if(t===p)return;document.documentElement.style.visibility="hidden";location.replace(t)}catch(e){}}';

export const LAUNCH_SCRIPT = "(" + LAUNCH_BODY + ")(" + JSON.stringify(LAST_HOME) + "," + JSON.stringify(LAUNCH_CHECK) + ");";
