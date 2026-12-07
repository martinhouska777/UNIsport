"use client";

/*
  THE SHORT ATHLETE SETUP — the varsity-first way into UNIsport.

  A rower who arrives through a team invite gets asked a handful of things, not
  nine screens. The student onboarding is about finding training partners: gyms,
  splits, weekly availability, interests, who you'd like to train with. None of
  that means anything to someone whose training is written by their coach.

  So this asks two kinds of question and nothing else:
    • WHO YOU ARE — photo, name, bio, class year, sex. What the varsity profile
      displays. Photo and bio are optional (owner, 2026-12-06: "when they sign
      in for the first time make it optional"); Continue never waits for them,
      and both are changed later in Settings, Edit profile.
    • HOW YOU ROW — rower or coxswain, which side, height and weight. What the
      coach's lineup builder needs and currently has to guess: its roster
      splits the squad half port, half starboard because nobody was ever asked.

  Everything is written onto the SAME profile row the student side uses, in ONE
  request, and marks only the varsity flag — so the student app stays available,
  unstarted, whenever they want it (offered from the mode switcher).

  IT IS DRESSED AS THE APP, not as the student onboarding (owner, 2026-09-21:
  "make it consistent with the app's UI"). It used to borrow OnboardingShell,
  which put a one-of-one progress bar over a screen that has no second step and
  a serif heading nothing else in Varsity Mode uses. Now it is what every other
  screen is: a heading, labelled cards on the page background, and the app's own
  Button pinned at the bottom — the questions themselves unchanged.

  Nothing on it explains itself. The name field said who would see it, the
  measurements said they were optional; both lines are gone, because a caption
  that describes the control under it is the app's own rule. "Optional" is
  written where it applies — inside the two boxes it applies to.
*/
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppState } from "@/components/AppState";
import ThemeProvider from "@/components/ThemeProvider";
import LoadingGate from "@/components/LoadingGate";
import Button from "@/components/ui/Button";
import { FieldLabel, Pill, TextField } from "@/components/onboarding/controls";
import { classYears, sexOptions } from "@/lib/onboarding";
import { VARSITY_HOME } from "@/lib/varsity/theme";
import { useVarsityTheme } from "@/components/varsity/useVarsityTheme";
import { PENDING_INVITE_KEY } from "@/lib/varsity/invites";
import { BIO_MAX, boatRoleOptions, sideOptions, type BoatRole } from "@/lib/varsity/athleteProfile";
import { fileToDataUrl } from "@/lib/image";
import InitialsAvatar from "@/components/ui/InitialsAvatar";
import { weightOptions, weightToKg, type WeightUnit } from "@/lib/varsity/units";
import type { Side } from "@/lib/varsity/coachLineup";
import { saveFailureDetail, type SaveFailure } from "@/lib/saveFailure";
import Segmented from "@/components/ui/Segmented";
import { signedOutHome } from "@/lib/installedApp";

/*
  Where setup leads. Back to the invite that started this, if there was one —
  the captain's queue should show a name, not "Unnamed", so the request is only
  made after this screen. With no parked code (a returning athlete re-doing
  setup) straight to Varsity Mode.
*/
function afterSetup(): string {
  let parked: string | null = null;
  try {
    parked = localStorage.getItem(PENDING_INVITE_KEY);
  } catch {
    /* private browsing — fall through to the home screen */
  }
  return parked ? `/join/${parked}` : VARSITY_HOME;
}

// Digits only, so nobody can save "about 82" as a weight.
const digits = (v: string) => v.replace(/[^\d]/g, "");
const decimal = (v: string) => v.replace(/[^\d.]/g, "");

export default function VarsitySetupPage() {
  const router = useRouter();
  const { ready, loggedIn, varsityReady, saveVarsitySetup } = useAppState();
  const vTheme = useVarsityTheme();

  const [name, setName] = useState("");
  const [classYear, setClassYear] = useState("");
  const [sex, setSex] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [bio, setBio] = useState("");
  const photoInput = useRef<HTMLInputElement | null>(null);
  // Nothing is pre-picked: port and starboard are the only two answers now, and
  // guessing one FOR somebody would seat them on the wrong side of the boat.
  const [boatRole, setBoatRole] = useState<BoatRole>("Rower");
  const [side, setSide] = useState<Side | null>(null);
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  // Which unit the number above is typed in. Stored weight is ALWAYS kilos
  // (lib/varsity/units.ts), so this choice can never corrupt the record — and
  // it is saved, so the rest of the app keeps showing pounds to a pounds person.
  const [weightUnit, setWeightUnit] = useState<WeightUnit>("kg");
  const [saving, setSaving] = useState(false);
  // Why the last save did not land — the answers stay, the button retries.
  const [failure, setFailure] = useState<SaveFailure | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!loggedIn) router.replace(signedOutHome());
    // Already done — don't make anyone re-answer it. Same destination as
    // finish() below: saving flips varsityReady, so this effect fires right
    // after finish() has navigated, and it used to win with Varsity home —
    // dropping a new rower on the empty "type your code" page instead of back
    // on their invite.
    else if (varsityReady) router.replace(afterSetup());
  }, [ready, loggedIn, varsityReady, router]);

  /* Still checking, or on the way out: the varsity theme's own wait rather
     than `null`, which was a blank white page even in dark mode (audit,
     2026-09-27; components/LoadingGate.tsx). */
  if (!ready || !loggedIn || varsityReady) {
    return (
      <ThemeProvider tokens={vTheme.dark} light={vTheme.light} paintRoot className="bg-background">
        <LoadingGate />
      </ThemeProvider>
    );
  }

  const finish = async () => {
    setSaving(true);
    const typedWeight = weight.trim() ? Number(weight) : null;
    const why = await saveVarsitySetup({
      name: name.trim(),
      classYear,
      sex,
      photo,
      bio: bio.trim(),
      varsity: {
        boatRole,
        // A coxswain has no side, and neither has a rower who skipped the
        // question — "B" is the record for both, never a third kind of rower.
        side: boatRole === "Coxswain" ? "B" : (side ?? "B"),
        heightCm: height.trim() ? Number(height) : null,
        weightKg:
          typedWeight == null
            ? null
            : Math.round(weightToKg(typedWeight, weightUnit) * 10) / 10,
      },
      units: { weight: weightUnit },
    });
    /*
      NOT SAVED, SO NOT DONE (audit, 2026-09-27). Every answer stays on the
      screen exactly as typed, the line above the button says why, and the
      button is the retry. Nothing moves on until the database has it.
    */
    if (why) {
      setFailure(why);
      setSaving(false);
      return;
    }
    router.replace(afterSetup());
  };

  return (
    <ThemeProvider
      tokens={vTheme.dark}
      light={vTheme.light}
      paintRoot
      className="h-dvh bg-background"
    >
      <div className="flex h-dvh flex-col bg-background text-text">
        {/*
          The page scrolls, the button does not. `overscroll-contain` stops a
          flick at the end of the list from dragging the page behind it, which
          is what made this feel loose on a phone.
        */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-screen-sm px-3.5 pb-8 pt-9">
            <h1 className="mb-5 text-[26px] font-semibold leading-tight tracking-[-0.01em] text-text">
              Let&apos;s set you up.
            </h1>

            {/* -- Who you are -- */}
            <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              Who you are
            </div>
            <div className="rounded-2xl border border-border bg-surface p-3.5">
              {/* The photo, as Settings, Edit profile has it. */}
              <div className="mb-4 flex items-center gap-3.5">
                <input
                  ref={photoInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    try {
                      setPhoto(await fileToDataUrl(file, 640, 0.8));
                    } catch {
                      // An image the browser can't decode leaves it as it was.
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => photoInput.current?.click()}
                  aria-label={photo ? "Change photo" : "Add a photo"}
                  className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-full"
                >
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a user upload, sized here
                    <img src={photo} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <InitialsAvatar name={name} size={64} />
                  )}
                </button>
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => photoInput.current?.click()}
                    className="text-[14px] font-semibold text-primary"
                  >
                    {photo ? "Change photo" : "Add a photo"}
                  </button>
                  {photo && (
                    <button
                      type="button"
                      onClick={() => setPhoto(null)}
                      className="text-[14px] font-medium text-text"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <FieldLabel>Your name</FieldLabel>
              <TextField value={name} onChange={setName} ariaLabel="Your name" />

              <div className="mt-4">
                <FieldLabel>Bio</FieldLabel>
                <textarea
                  value={bio}
                  maxLength={BIO_MAX}
                  rows={3}
                  onChange={(e) => setBio(e.target.value)}
                  aria-label="Bio"
                  className="w-full resize-none rounded-[10px] border border-border bg-surface px-3.5 py-3 text-base text-text focus:border-primary focus:outline-none"
                />
              </div>

              <div className="mt-4">
                <FieldLabel>Class year</FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  {classYears.map((y) => (
                    <Pill
                      key={y}
                      label={y}
                      selected={classYear === y}
                      onClick={() => setClassYear(y)}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <FieldLabel>Sex</FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  {sexOptions.map((s) => (
                    <Pill key={s} label={s} selected={sex === s} onClick={() => setSex(s)} />
                  ))}
                </div>
              </div>
            </div>

            {/* -- How you row: what the lineup builder needs -- */}
            <div className="mb-2 mt-5 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              How you row
            </div>
            <div className="rounded-2xl border border-border bg-surface p-3.5">
              <FieldLabel>In the boat</FieldLabel>
              <div className="flex flex-wrap gap-1.5">
                {boatRoleOptions.map((r) => (
                  <Pill
                    key={r}
                    label={r}
                    selected={boatRole === r}
                    onClick={() => setBoatRole(r)}
                  />
                ))}
              </div>

              {/* A coxswain never takes a rowing seat, so the side question goes
                  away entirely rather than sitting there greyed out. */}
              {boatRole === "Rower" && (
                <div className="mt-4">
                  <FieldLabel>Which side do you row?</FieldLabel>
                  <div className="flex flex-wrap gap-1.5">
                    {sideOptions.map((o) => (
                      <Pill
                        key={o.key}
                        selected={side === o.key}
                        onClick={() => setSide(o.key)}
                        label={o.label}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/*
                Two boxes side by side, and they sit on the SAME line (owner,
                2026-09-21: "the weight is not aligned with the height"). The
                unit switch lives in the weight's label row, so both label rows
                are given the switch's height and the two inputs line up.
              */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div>
                  <div className="mb-2 flex h-8 items-center">
                    <span className="text-xs font-medium uppercase tracking-[0.04em] text-muted">
                      Height (cm)
                    </span>
                  </div>
                  <TextField
                    value={height}
                    onChange={(v) => setHeight(digits(v))}
                    placeholder="Optional"
                    ariaLabel="Your height in centimetres"
                  />
                </div>
                <div>
                  <div className="mb-2 flex h-8 items-center justify-between gap-2">
                    <span className="text-xs font-medium uppercase tracking-[0.04em] text-muted">
                      Weight
                    </span>
                    {/* Two words, so a segmented switch rather than another pill row. */}
                    <Segmented
                      ariaLabel="Weight unit"
                      options={weightOptions.map((u) => ({ key: u.key, label: u.short, ariaLabel: u.label }))}
                      value={weightUnit}
                      onChange={(k) => setWeightUnit(k)}
                    />
                  </div>
                  <TextField
                    value={weight}
                    onChange={(v) => setWeight(decimal(v))}
                    placeholder="Optional"
                    ariaLabel={`Your weight in ${weightUnit === "lb" ? "pounds" : "kilograms"}`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* The one action, always reachable - it never scrolls away. */}
        <div className="border-t border-border bg-background pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3">
          {/* The side padding INSIDE the column, as on the page above, so the
              button's edges are the cards' edges on a laptop too. */}
          <div className="mx-auto w-full max-w-screen-sm px-3.5">
            {failure && !saving && (
              <p role="alert" className="mb-2 text-center text-[13px] font-semibold text-danger">
                {saveFailureDetail(failure) ? `Not saved, ${saveFailureDetail(failure)}` : "Not saved"}
              </p>
            )}
            <Button
              size="lg"
              full
              disabled={!name.trim() || !classYear || saving}
              onClick={finish}
            >
              {saving ? "Saving…" : failure ? "Retry" : "Continue"}
            </Button>
          </div>
        </div>
      </div>
    </ThemeProvider>
  );
}
