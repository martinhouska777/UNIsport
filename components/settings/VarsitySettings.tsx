"use client";

/*
  VARSITY MODE'S SETTINGS — what the gear inside Varsity Mode opens (owner,
  2026-09-30: "one per mode").

    (card)       you: photo, name, your squad and role — opens your varsity profile
    Varsity      Edit profile (photo, name, class year, sex), Rowing profile,
                 Teammates see my calendar · the Console
    (group)      Notifications · Design — pages; Units — in place
    Help         Take the tour, the privacy policy, the terms
    (red row)    Delete account, asks once (components/settings/DeleteAccount.tsx)
    (bottom)     Log out

  Replay athlete setup was a testing tool and is gone (owner, 2026-12-04:
  "remove all the features that we had to test the app"); Edit profile is how
  you change what the setup asked.

  The calendar switch MOVED HERE off the varsity profile (owner, 2026-09-30): it's a setting, and the profile is who you
  are. Your status and your personal bests stay on the profile: they're about
  you, and the squad reads them. None of the student app's settings (training
  answers, Match, the tour of the student app) are here: that's the student's
  Settings (components/settings/StudentSettings.tsx).

  The varsity record is written with patchAthleteProfile — read fresh, merged,
  saved — so this page can never write back a stale copy over a change the
  profile screen made.
*/
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppState } from "@/components/AppState";
import type { ProfileSaveState } from "@/components/profile/useProfileData";
import { useMembership } from "@/components/varsity/useMembership";
import Button from "@/components/ui/Button";
import { AppRows, LegalRows } from "@/components/settings/CommonRows";
import DeleteAccount from "@/components/settings/DeleteAccount";
import StudentWaitlistRow from "@/components/settings/StudentWaitlistRow";
import StudentWaitlistRow from "@/components/settings/StudentWaitlistRow";
import {
  Group,
  ProfileCard,
  Row,
  SettingsBody,
  SettingsHeader,
  ToggleRow,
} from "@/components/settings/SettingsShell";
import {
  fetchAthleteProfile,
  patchAthleteProfile,
  sideLabel,
  type AthleteProfileBundle,
} from "@/lib/varsity/athleteProfile";
import { can, canOpenConsole, roleLabel } from "@/lib/varsity/membership";
import { requestTour, resetTour } from "@/lib/tour";
import { varsityTour } from "@/lib/varsity/varsityTour";
import { IconBulb, IconCalendar, IconClipboard, IconPencil, IconUser } from "@/components/icons";

export default function VarsitySettings() {
  const { userId, logout } = useAppState();
  const { membership } = useMembership();
  const router = useRouter();
  const [bundle, setBundle] = useState<AthleteProfileBundle | null>(null);
  const [saveState, setSaveState] = useState<ProfileSaveState>("idle");

  useEffect(() => {
    let active = true;
    fetchAthleteProfile(userId).then((b) => {
      if (active) setBundle(b);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  const role = membership?.role;
  const profile = bundle?.profile;

  // Shown at once, saved behind it; the header says if the save failed.
  const toggleCalendar = async () => {
    if (!bundle || !profile) return;
    const showCalendar = !profile.showCalendar;
    setBundle({ ...bundle, profile: { ...profile, showCalendar } });
    setSaveState("saving");
    const { error } = await patchAthleteProfile(userId, { showCalendar });
    setSaveState(error ? "error" : "saved");
  };

  // "Rower, Starboard", "Coxswain", or "Rower" until a side is picked.
  const side = profile ? sideLabel(profile.boatRole, profile.side) : null;
  const rowingDetail = profile ? (side ? `${profile.boatRole}, ${side}` : profile.boatRole) : undefined;

  return (
    <>
      <SettingsHeader title="Settings" saveState={saveState} fallback="/varsity/profile" />

      <SettingsBody>
        <ProfileCard
          name={bundle?.name ?? ""}
          photo={bundle?.photo ?? null}
          subline={membership && role ? `${membership.teamName}, ${roleLabel[role]}` : ""}
          href="/varsity/profile"
        />

        <Group title="Varsity">
          <Row icon={<IconPencil size={20} />} label="Edit profile" href="/settings/profile" />
          <Row
            icon={<IconUser size={20} />}
            label="Rowing profile"
            detail={rowingDetail}
            href="/settings/rowing"
          />
          {/* WHO SEES IT (owner, 2026-09-13): teammates who open you on the
              Team tab see your training month unless you switch it off. The
              coach sees it either way. */}
          <ToggleRow
            icon={<IconCalendar size={20} />}
            label="Teammates see my calendar"
            on={profile?.showCalendar ?? true}
            onChange={toggleCalendar}
          />
          {role && canOpenConsole(role) && (
            <Row
              icon={<IconClipboard size={20} />}
              label={`Open ${roleLabel[role]} Console`}
              href={can.buildPlan(role) ? "/varsity/coach/plan" : "/varsity/coach/team"}
            />
          )}
        </Group>

        <Group>
          <StudentWaitlistRow />
        </Group>

        <Group>
          <StudentWaitlistRow />
        </Group>

        <Group>
          <AppRows />
        </Group>

        {/*
          Settings sits outside the Varsity shell, like the student one, so this
          forgets the walk, leaves a request behind and goes Home — where the
          shell picks it up (lib/varsity/varsityTour.ts).
        */}
        <Group title="Help">
          <Row
            icon={<IconBulb size={20} />}
            label="Take the tour"
            onClick={() => {
              if (userId) resetTour(varsityTour, userId);
              requestTour(varsityTour);
              router.push("/varsity/home");
            }}
          />
          <LegalRows />
        </Group>

        <DeleteAccount />

        <Button
          variant="secondary"
          size="lg"
          full
          onClick={async () => {
            await logout();
            router.replace("/");
          }}
        >
          Log out
        </Button>
      </SettingsBody>
    </>
  );
}
