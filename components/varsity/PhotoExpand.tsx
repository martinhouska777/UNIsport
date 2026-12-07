"use client";

/*
  A PROFILE PHOTO, TAPPED: the picture full screen, the way Instagram and
  WhatsApp open a profile picture (owner, 2026-12-06: "make the profile picture
  clickable so it expands"). The cross or a tap anywhere closes it, Escape too.
  Drawn on document.body so a sheet's own layer never clips it.
*/
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { IconX } from "@/components/icons";

export default function PhotoExpand({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      role="dialog"
      aria-label={alt}
      onClick={onClose}
      className="fixed inset-0 z-[80] flex flex-col bg-background pt-[env(safe-area-inset-top)] [animation:backdrop-in_0.18s_ease-out]"
    >
      <div className="flex px-3 py-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="tap44 press-icon flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 text-text"
        >
          <IconX size={18} />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {/* eslint-disable-next-line @next/next/no-img-element -- a data URL from the profile */}
        <img src={src} alt={alt} className="max-h-full max-w-full rounded-2xl object-contain" />
      </div>
    </div>,
    document.body,
  );
}
