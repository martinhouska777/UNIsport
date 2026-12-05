"use client";

/*
  The landing is the website. Opened from the home screen it steps aside:
  signed in, into the app where you were last; signed out, onto sign-in
  (lib/installedApp.ts). In a browser tab it does nothing.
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
