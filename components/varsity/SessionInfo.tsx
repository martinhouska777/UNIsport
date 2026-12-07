"use client";

/*
  THE i ON A SESSION, the same i as Winter points' Rules and prizes. It opens
  the coach's options for that session, one per row, in the coach's own words:
  the threshold menus on the HUBC winter sheet (owner, 2026-12-06: "can you put
  there like an i sign same as in winter points for both trashold and the red
  one and there you will show the workouts that he wrote there").

  `info` is the plan's Session.info, one option per paragraph; a second line in
  a paragraph is the coach's note on that option.
*/
import { useState } from "react";
import Sheet from "@/components/varsity/Sheet";
import { IconInfo } from "@/components/icons";

export default function SessionInfo({
  title,
  info,
  size = 20,
  className = "",
}: {
  title: string;
  info: string;
  size?: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const options = info
    .split(/\n\s*\n/)
    .map((p) => p.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((p) => p.length > 0);
  if (!options.length) return null;
  return (
    <>
      <button
        type="button"
        aria-label={`${title} workouts`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={`tap44 press-icon flex items-center justify-center text-text ${className}`}
      >
        <IconInfo size={size} />
      </button>
      {open && (
        <Sheet title={title} onClose={() => setOpen(false)}>
          <div className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {options.map(([first, ...rest], i) => (
              <div key={i} className="px-4 py-3">
                <div className="text-[15px] leading-snug text-text">{first}</div>
                {rest.map((l, j) => (
                  <div key={j} className="mt-1 text-[13px] leading-snug text-text">
                    {l}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
