"use client";

/*
  GROUPS, SET UP: the captain's screen, and the coach's (owner, 2026-12-04:
  "we will make teams so leaderboards for individuals and for groups"). Under
  Settings, next to Winter points, and built the same way: a list of groups,
  each a sheet with its name and its people. A person is in one group, so adding
  someone takes them out of the group they were in. Every save goes straight to
  the team; there is nothing to publish.
*/
import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import Sheet from "@/components/varsity/Sheet";
import { Group, Row, RowFrame, SettingsBody } from "@/components/settings/SettingsShell";
import SettingsHeader from "@/components/varsity/coach/settings/SettingsHeader";
import type { ProfileSaveState } from "@/components/profile/useProfileData";
import { IconArrowLeft, IconPlus, IconX } from "@/components/icons";
import { Dot } from "@/components/varsity/winter/WinterDayCard";
import type { Membership } from "@/lib/varsity/membership";
import type { WpPerson } from "@/lib/varsity/winterPoints";
import { fetchWinterPeople } from "@/lib/varsity/winterPointsStore";
import { fetchGroups, groupColors, groupOf, saveGroups, type VGroup } from "@/lib/varsity/groupsStore";

function AddRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-stretch text-left active:bg-surface-2">
      <RowFrame icon={<span className="text-primary"><IconPlus size={20} /></span>}>
        <span className="flex-1 text-[15px] font-medium text-primary">{label}</span>
      </RowFrame>
    </button>
  );
}

export default function GroupsSetup({ membership }: { membership: Membership }) {
  const teamId = membership.teamId;
  const [groups, setGroups] = useState<VGroup[] | null>(null);
  const [people, setPeople] = useState<Record<string, WpPerson>>({});
  const [failed, setFailed] = useState(false);
  const [saveState, setSaveState] = useState<ProfileSaveState>("idle");
  const [open, setOpen] = useState<{ id: string | null } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchGroups(teamId), fetchWinterPeople(teamId)]).then(([row, ppl]) => {
      if (!active) return;
      setFailed(row.failed);
      setGroups(row.failed ? null : row.groups);
      setPeople(ppl);
    });
    return () => {
      active = false;
    };
  }, [teamId]);

  if (!groups) {
    return (
      <>
        <SettingsHeader title="Groups" />
        <p className="px-4 py-16 text-center text-sm text-muted">
          {failed ? "Couldn’t load groups." : "Loading groups…"}
        </p>
      </>
    );
  }

  const keep = async (next: VGroup[]) => {
    setGroups(next);
    setOpen(null);
    setSaveState("saving");
    const r = await saveGroups(teamId, next);
    setSaveState(r.error ? "error" : "saved");
  };

  return (
    <div className="w-full">
      <SettingsHeader title="Groups" saveState={saveState} />
      <SettingsBody>
        <Group>
          {groups.map((g) => (
            <Row
              key={g.id}
              icon={<Dot color={g.color} />}
              label={g.name}
              onClick={() => setOpen({ id: g.id })}
            />
          ))}
          <AddRow label="Add a group" onClick={() => setOpen({ id: null })} />
        </Group>
      </SettingsBody>
      {open && (
        <GroupSheet groups={groups} id={open.id} people={people} onClose={() => setOpen(null)} onSave={keep} />
      )}
    </div>
  );
}

function GroupSheet({
  groups,
  id,
  people,
  onClose,
  onSave,
}: {
  groups: VGroup[];
  id: string | null;
  people: Record<string, WpPerson>;
  onClose: () => void;
  onSave: (next: VGroup[]) => void;
}) {
  const existing = id ? groups.find((g) => g.id === id) : undefined;
  const [g, setG] = useState<VGroup>(() =>
    existing
      ? { ...existing, members: [...existing.members] }
      : {
          id: `g${Date.now().toString(36)}`,
          name: "",
          color: groupColors.find((c) => !groups.some((x) => x.color === c)) ?? groupColors[0],
          members: [],
        },
  );
  const [picking, setPicking] = useState(false);
  const [err, setErr] = useState("");
  const nameOf = (pid: string) => people[pid]?.name ?? "Teammate";

  const save = () => {
    const name = g.name.trim();
    if (!name) return setErr("Add a name");
    const group: VGroup = { ...g, name };
    // A person is in one group: whoever was added here leaves the group they were in.
    let next = groups.map((x) =>
      x.id === group.id ? x : { ...x, members: x.members.filter((p) => !group.members.includes(p)) },
    );
    next = existing ? next.map((x) => (x.id === group.id ? group : x)) : [...next, group];
    onSave(next);
  };
  const remove = () => onSave(groups.filter((x) => x.id !== g.id));

  if (picking) {
    const others = Object.values(people)
      .filter((p) => !g.members.includes(p.id))
      .sort((a, b) => a.name.localeCompare(b.name));
    return (
      <Sheet title="Add a person" onClose={onClose}>
        <button
          type="button"
          onClick={() => setPicking(false)}
          className="tap44 mb-3 flex items-center gap-1.5 text-[13px] font-medium text-text"
        >
          <IconArrowLeft size={16} /> Back
        </button>
        <Group>
          {others.length === 0 ? (
            <p className="px-4 py-5 text-center text-[14px] text-text">No one else on the team yet.</p>
          ) : (
            others.map((p) => {
              const on = groupOf(groups, p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setG({ ...g, members: [...g.members, p.id] });
                    setPicking(false);
                  }}
                  className="flex w-full items-stretch text-left active:bg-surface-2"
                >
                  <RowFrame icon={on ? <Dot color={on.color} /> : <span className="w-2.5" />}>
                    <span className="min-w-0 flex-1 truncate text-[15px] text-text">{p.name}</span>
                    {on && <span className="truncate text-[13px] text-muted">{on.name}</span>}
                  </RowFrame>
                </button>
              );
            })
          )}
        </Group>
      </Sheet>
    );
  }

  return (
    <Sheet title={existing ? g.name || "Group" : "New group"} onClose={onClose}>
      <Group>
        <div className="flex w-full items-stretch">
          <RowFrame>
            <span className="min-w-0 flex-1 text-[15px] text-text">Name</span>
            <input
              value={g.name}
              onChange={(e) => setG({ ...g, name: e.target.value })}
              aria-label="Name"
              className="w-44 min-w-0 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-left text-base text-text outline-none focus:border-primary"
            />
          </RowFrame>
        </div>
      </Group>
      <div className="mt-4">
        <Group title="People">
          {g.members.map((p) => (
            <div key={p} className="flex w-full items-stretch">
              <RowFrame>
                <span className="min-w-0 flex-1 truncate text-[15px] text-text">{nameOf(p)}</span>
                <button
                  type="button"
                  aria-label={`Remove ${nameOf(p)}`}
                  onClick={() => setG({ ...g, members: g.members.filter((x) => x !== p) })}
                  className="tap44 press-icon flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-border bg-surface text-text"
                >
                  <IconX size={13} />
                </button>
              </RowFrame>
            </div>
          ))}
          <AddRow label="Add a person" onClick={() => setPicking(true)} />
        </Group>
      </div>
      {err && (
        <p role="alert" className="mt-3 text-[13px] font-semibold text-danger">
          {err}
        </p>
      )}
      <div className="mt-5 flex flex-col gap-2.5">
        <Button size="lg" className="w-full" onClick={save}>
          Save
        </Button>
        {existing && (
          <Button variant="dangerSoft" size="md" className="w-full" onClick={remove}>
            Delete
          </Button>
        )}
      </div>
    </Sheet>
  );
}
