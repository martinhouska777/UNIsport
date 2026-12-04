"use client";

/*
  "Student mode" in Varsity Settings (owner, 2026-12-04): the student side opens
  next semester, and one tap puts you on its waitlist (lib/studentWaitlist.ts).
  The button is the state: "Join waitlist", then "✓ On the waitlist".
*/
import { useEffect, useState } from "react";
import { useAppState } from "@/components/AppState";
import { RowFrame } from "@/components/settings/SettingsShell";
import { IconSquad } from "@/components/icons";
import { joinStudentWaitlist, readStudentWaitlist } from "@/lib/studentWaitlist";

type State = "loading" | "out" | "joining" | "in" | "error";

export default function StudentWaitlistRow() {
  const { userId, email } = useAppState();
  const [state, setState] = useState<State>("loading");

  useEffect(() => {
    let active = true;
    readStudentWaitlist(userId).then((on) => {
      if (active) setState(on ? "in" : "out");
    });
    return () => {
      active = false;
    };
  }, [userId]);

  const join = async () => {
    setState("joining");
    setState((await joinStudentWaitlist(userId, email)) ? "in" : "error");
  };

  return (
    <div className="flex w-full items-stretch">
      <RowFrame icon={<IconSquad size={20} />}>
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[15px] text-text">Student mode</span>
          <span className="rounded-md border border-primary px-1.5 py-px text-[11px] font-semibold text-primary">
            Next semester
          </span>
        </span>
        {state === "in" ? (
          <span className="flex-shrink-0 text-[13px] font-semibold text-success">✓ On the waitlist</span>
        ) : (
          <button
            type="button"
            onClick={join}
            disabled={state === "loading" || state === "joining"}
            className="flex-shrink-0 rounded-full bg-primary px-3.5 py-1.5 text-[13px] font-semibold text-primary-contrast transition-opacity active:opacity-80 disabled:opacity-60"
          >
            {state === "joining" ? "Joining…" : state === "error" ? "Try again" : "Join waitlist"}
          </button>
        )}
      </RowFrame>
    </div>
  );
}
