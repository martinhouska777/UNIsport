"use client";

/*
  The landing is the website. Opened from the home screen it steps aside
  (lib/installedApp.ts). LAUNCH_SCRIPT normally does this before the page is
  drawn; this is the fallback if the page was reached some other way.
*/
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppState } from "@/components/AppState";
import { isInstalledApp, lastHome } from "@/lib/installedApp";

export default function InstalledAppDoor() {
  const router = useRouter();
  const { ready, loggedIn } = useAppState();
  useEffect(() => {
    if (!ready || !isInstalledApp()) return;
    router.replace(loggedIn ? (lastHome() ?? "/match") : "/login");
  }, [ready, loggedIn, router]);
  return null;
}
