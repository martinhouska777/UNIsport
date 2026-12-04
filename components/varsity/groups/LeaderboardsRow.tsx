"use client";

/*
  THE PROFILE'S LEADERBOARDS ROW (owner, 2026-12-04), under Winter points and
  the same card as it: a podium and the word.
*/
import Link from "next/link";
import { IconChevronRight, IconPodium } from "@/components/icons";

export default function LeaderboardsRow() {
  return (
    <Link
      href="/varsity/profile/leaderboards"
      className="mx-3.5 mt-2.5 flex w-[calc(100%-1.75rem)] items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-3"
    >
      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] border border-primary-line bg-primary-tint text-primary">
        <IconPodium size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-medium text-text">Leaderboards</div>
      </div>
      <span className="text-muted">
        <IconChevronRight size={17} />
      </span>
    </Link>
  );
}
