"use client";

/*
  SETTINGS → EDIT PROFILE (Varsity Mode). Who you are: photo, name, bio, class
  year and sex, the answers the athlete setup asked first. The bio came on
  2026-12-06 (owner: "can you make it so a person can set up profile picture and
  short bio i think it would be fun"); teammates read it on your card. Owner, 2026-12-04: "in
  setting make it so i can change my name etc i dont see it there in varsity
  mode", the same day Replay athlete setup came out as a testing tool.

  Like Settings → Rowing profile: every answer saved the moment it changes, the
  name when you leave the box, no Save button. Each change is read fresh and
  merged onto profiles.data (patchProfileBasics), so the student side's answers
  and the varsity record stay as they are.
*/
import { useEffect, useRef, useState } from "react";
import { useAppState } from "@/components/AppState";
import type { ProfileSaveState } from "@/components/profile/useProfileData";
import { SettingsBody, SettingsHeader } from "@/components/settings/SettingsShell";
import { Pill, TextField } from "@/components/onboarding/controls";
import { SkeletonLines } from "@/components/ui/Skeleton";
import InitialsAvatar from "@/components/ui/InitialsAvatar";
import { classYears, sexOptions } from "@/lib/onboarding";
import { fileToDataUrl } from "@/lib/image";
import {
  BIO_MAX,
  fetchProfileBasics,
  patchProfileBasics,
  type ProfileBasics,
} from "@/lib/varsity/athleteProfile";

const card = "rounded-2xl border border-border bg-surface p-4 shadow-card";

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
        {title}
      </h2>
      <div className={card}>{children}</div>
    </section>
  );
}

export default function EditProfilePage() {
  const { userId } = useAppState();
  const [basics, setBasics] = useState<ProfileBasics | null>(null);
  const [saveState, setSaveState] = useState<ProfileSaveState>("idle");
  // What's being typed; null = not touched, so the saved name shows.
  const [name, setName] = useState<string | null>(null);
  const [bio, setBio] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetchProfileBasics(userId).then((b) => {
      if (active) setBasics(b);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  const save = async (patch: Partial<ProfileBasics>) => {
    setBasics((b) => (b ? { ...b, ...patch } : b));
    setSaveState("saving");
    const { error } = await patchProfileBasics(userId, patch);
    setSaveState(error ? "error" : "saved");
  };

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      // The same size the athlete setup and onboarding store.
      await save({ photo: await fileToDataUrl(file, 640, 0.8) });
    } catch {
      // An image the browser can't decode leaves the photo as it was.
    }
  };

  const nameShown = name ?? basics?.name ?? "";

  return (
    <>
      <SettingsHeader title="Edit profile" saveState={saveState} />
      <SettingsBody>
        {!basics ? (
          <SkeletonLines count={5} />
        ) : (
          <>
            <div className="flex flex-col items-center gap-2 pt-2">
              <input
                ref={photoInput}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  pickPhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => photoInput.current?.click()}
                aria-label={basics.photo ? "Change photo" : "Add a photo"}
                className="h-24 w-24 overflow-hidden rounded-full"
              >
                {basics.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a user upload, sized here
                  <img src={basics.photo} alt="" className="h-full w-full object-cover" />
                ) : (
                  <InitialsAvatar name={nameShown} size={96} />
                )}
              </button>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => photoInput.current?.click()}
                  className="text-[14px] font-semibold text-primary"
                >
                  {basics.photo ? "Change photo" : "Add a photo"}
                </button>
                {basics.photo && (
                  <button
                    type="button"
                    onClick={() => save({ photo: null })}
                    className="text-[14px] font-medium text-text"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <Group title="Name">
              <TextField
                value={nameShown}
                onChange={setName}
                onBlur={() => {
                  if (name === null) return;
                  const typed = name.trim();
                  // An empty name would leave the team with "Unnamed"; keep the old one.
                  if (typed && typed !== basics.name) save({ name: typed });
                  setName(null);
                }}
                ariaLabel="Your name"
              />
            </Group>

            <Group title="Bio">
              <textarea
                value={bio ?? basics.bio}
                maxLength={BIO_MAX}
                rows={3}
                onChange={(e) => setBio(e.target.value)}
                onBlur={() => {
                  if (bio === null) return;
                  const typed = bio.trim();
                  if (typed !== basics.bio.trim()) save({ bio: typed });
                  setBio(null);
                }}
                aria-label="Bio"
                className="w-full resize-none rounded-[10px] border border-border bg-surface px-3.5 py-3 text-base text-text focus:border-primary focus:outline-none"
              />
            </Group>

            <Group title="Class year">
              <div className="flex flex-wrap gap-1.5">
                {classYears.map((y) => (
                  <Pill
                    key={y}
                    label={y}
                    selected={basics.classYear === y}
                    onClick={() => save({ classYear: y })}
                  />
                ))}
              </div>
            </Group>

            <Group title="Sex">
              <div className="flex flex-wrap gap-1.5">
                {sexOptions.map((s) => (
                  <Pill key={s} label={s} selected={basics.sex === s} onClick={() => save({ sex: s })} />
                ))}
              </div>
            </Group>
          </>
        )}
      </SettingsBody>
    </>
  );
}
