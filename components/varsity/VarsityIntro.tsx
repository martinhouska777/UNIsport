"use client";

/*
  VARSITY MODE INTRO — a short title sequence played when you enter Varsity
  Mode. Two oars sweep in from the sides and cross in the middle; the crest then
  drops from the top onto the crossing point; the motto slides in under the
  oars; the whole overlay fades to reveal the Home screen. About 2.3 seconds,
  and a tap anywhere ends it early.

  WHEN IT PLAYS — EVERY time you cross into Varsity Mode, and every time you
  sign in. The owner's call: every time you change from student to varsity you
  get the animation, or when you log in — "I think it's pretty cool". There was
  a once-a-day ceiling on it for a while; it is gone.

  Two gates are left, and neither is about how often:
    • the OS "reduce motion" setting
    • already being in Varsity Mode THIS TAB (lib/varsity/mode.ts → markMode):
      a trip out to Settings and back is not an entrance, and neither is a
      reload — that is what makes this a switch rather than a mount.

  The oars are the landing page's oars (the Blade Lock closer's drawing) with
  the school's own blade — Harvard's crimson with the two white wedges — from
  lib/landingSchools.ts, drawn by OarMark (shared with the Varsity Mode mark,
  VarsityCrest). 250px tall here, and the REAL oar — dark loom and all. For two
  days (2026-09-19 → 21) it was drawn `bold`, crimson loom with a black line,
  so the X would read on the dark ground; the owner put the oars back to black
  on 2026-09-21 ("change the oars back to black") and moved the emphasis to the
  MOTTO instead — see the motto below. Same again on 2026-09-22: the oars were
  faded back to 40% behind the motto, the owner said "I want them fully
  rendered", and the fade was taken out within the hour. The oars are the
  drawing; when the motto needs to carry further, the MOTTO changes.
  The beat timings live with the keyframes in app/globals.css; the two timers
  below have to agree with them.
*/
import { useEffect, useState } from "react";
import UniversityCrest from "@/components/UniversityCrest";
import { useAppState } from "@/components/AppState";
import { getUniversity } from "@/lib/themes";
import OarMark from "@/components/varsity/OarMark";
import { inVarsityMode, markMode } from "@/lib/varsity/mode";
import { consumeSignIn } from "@/lib/loginIntro";
import { rememberHome } from "@/lib/installedApp";

// The motto lands at ~1.6s (globals.css); hold it long enough to read, then
// fade. The hold was 0.15s until 2026-09-27 (the owner: EX NEMO "not
// visible"), then 0.55s, which the owner found a little long: 0.35s.
const FADE_AT_MS = 1950;
const FADE_MS = 350;

export default function VarsityIntro({
  /*
    Called once there is nothing in the way any more — the sequence has
    finished, or there was never one to play. The shell holds Varsity Mode's
    tour back until then, the same way the student shell waits on SchoolIntro.
  */
  onFinished,
}: {
  onFinished?: () => void;
} = {}) {
  const [leaving, setLeaving] = useState(false);
  // Decided once, at mount — the varsity layout only renders this on the client
  // (it waits for the app state), so reading the browser here is safe.
  const [done, setDone] = useState(() => {
    if (typeof window === "undefined") return true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    return inVarsityMode();
  });
  // The motto is the UNIVERSITY's, not Varsity Mode's, so it comes from the
  // same theme data every school will eventually have a row in (rule 2).
  const { universityKey } = useAppState();
  const motto = getUniversity(universityKey)?.motto;

  // We are in Varsity Mode from here on, however we got in. Kept out of the
  // state initializer above, which React may run twice in development.
  useEffect(() => {
    markMode("varsity");
    // The next launch from the home screen opens Varsity (lib/installedApp).
    rememberHome("/varsity/home");
    /*
      A rower who signs in and lands straight on the varsity side has now been
      greeted — by THIS sequence. Tear off the sign-in note so the student
      welcome doesn't play a second greeting later (lib/loginIntro.ts).
    */
    consumeSignIn();
  }, []);

  // Whatever is waiting on the intro can start: it is over, or never was.
  useEffect(() => {
    if (done) onFinished?.();
  }, [done, onFinished]);

  useEffect(() => {
    if (done) return;
    const fade = setTimeout(() => setLeaving(true), FADE_AT_MS);
    const end = setTimeout(() => setDone(true), FADE_AT_MS + FADE_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(end);
    };
  }, [done]);

  // Any tap ends it: fade now, unmount when the fade is through.
  const skip = () => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(() => setDone(true), FADE_MS);
  };

  if (done) return null;

  return (
    /*
      A BUTTON, not a decoration: the whole overlay is the skip control, so it
      is reachable by a tap, a key and a screen reader alike — the old version
      was aria-hidden, which made it 2.8 seconds of nothing for anyone not
      looking at it.
    */
    <button
      type="button"
      onClick={skip}
      aria-label="Skip intro"
      className={`absolute inset-0 z-50 flex cursor-default items-center justify-center bg-background transition-opacity duration-[350ms] ${
        leaving ? "opacity-0" : "opacity-100"
      }`}
    >
      {/* Drawn at this one size and scaled to the screen (.intro-scale in
          globals.css): a stamp in the middle of a laptop before 2026-09-27. */}
      <div className="intro-scale v-intro-frame relative h-[320px] w-[320px]">
        {/* Left oar: slides in from the left, held at a fixed cross angle.
            The shade sits on the sliding layer, not the turned one, so it
            falls straight down whatever the oar's angle. */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="v-oar-in-left v-oar-shade">
            <div className="origin-center rotate-[-32deg]">
              <OarMark schoolKey={universityKey} width={41} height={250} />
            </div>
          </div>
        </div>

        {/* Right oar: slides in from the right, mirrored angle → forms the X. */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="v-oar-in-right v-oar-shade">
            <div className="origin-center rotate-[32deg]">
              <OarMark schoolKey={universityKey} width={41} height={250} />
            </div>
          </div>
        </div>

        {/* Crest drops from the top onto the crossing point. The DRAWN crest
            (lib/crests.ts) wearing the theme pair — the same one the whole app
            wears, and at the same 92px/86px the frozen mark (VarsityCrest) uses,
            so the film ends on exactly the icon you keep seeing afterwards. */}
        <div className="absolute inset-x-0 top-[86px] flex justify-center">
          <div className="v-crest-drop intro-shade">
            <UniversityCrest size={92} />
          </div>
        </div>

        {/* The motto, sliding in last, UNDER the crossed oars (owner,
            2026-09-27 night: "I want everything to be visible, especially the
            EX NEMO"). It used to sit right under the crest's point, between
            the handles, and both looms ran through it: the X and the M each
            had a black line across them, and the 1.5px edge in the page's
            colour it wore then could not cut them free. Below the handles
            there is nothing behind it, so the words are whole and the oars
            stay fully drawn (the owner's rule since 2026-09-22).

            What the owner asked for before, so it isn't undone: the SCHOOL'S
            colour (2026-09-21), and bigger and heavier rather than the oars
            dimmed (2026-09-22): 22px at 800 then, 26px now, before the frame's
            scale. `text-primary` draws in the school's readable ink
            (globals.css), so the dark app gets Harvard's lifted crimson, and
            another school's motto comes out in that school's colour. The
            words come from the university's data; a school with no motto has
            no line at all. */}
        {motto && (
          <div className="absolute inset-x-0 top-[282px] flex justify-center">
            <div
              className="v-motto-in v-motto-shade whitespace-nowrap text-[26px] font-extrabold uppercase leading-none text-primary"
              // The trailing letter's spacing would push the word off-centre;
              // this pays it back. Matches the tracking the animation ends on.
              style={{ textIndent: "0.38em" }}
            >
              {motto}
            </div>
          </div>
        )}
      </div>
    </button>
  );
}
