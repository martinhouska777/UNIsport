"use client";

import SettingsHeader from "@/components/varsity/coach/settings/SettingsHeader";
import GroupsSetup from "@/components/varsity/groups/GroupsSetup";
import { useMembership } from "@/components/varsity/useMembership";
import { can } from "@/lib/varsity/membership";

/*
  GROUPS, SET UP: the captain's screen, and the coach's (owner, 2026-12-04).
  Beside Winter points under Settings; varsity_save_groups() refuses anyone who
  is not a coach or a captain.
*/
export default function CoachGroupsPage() {
  const { membership, loading } = useMembership();

  if (loading || !membership || !can.invite(membership.role)) {
    return (
      <>
        <SettingsHeader title="Groups" />
        <p className="px-4 py-16 text-center text-sm text-muted">Loading groups…</p>
      </>
    );
  }
  return <GroupsSetup membership={membership} />;
}
