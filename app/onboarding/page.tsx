"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppState } from "@/components/AppState";
import ThemeProvider from "@/components/ThemeProvider";
import OnboardingFlow from "@/components/onboarding/OnboardingFlow";
import SchoolIntro from "@/components/SchoolIntro";
import { getUniversity, neutralTheme } from "@/lib/themes";
import { signedOutHome } from "@/lib/installedApp";

export default function OnboardingPage() {
  const { ready, loggedIn, universityKey } = useAppState();
  const router = useRouter();

  // Onboarding is post-login (Zone 2). If not logged in, go back to the landing.
  useEffect(() => {
    if (ready && !loggedIn) router.replace(signedOutHome());
  }, [ready, loggedIn, router]);

  if (!ready || !loggedIn) return null;

  const uni = getUniversity(universityKey);
  const theme = uni?.theme ?? neutralTheme;

  return (
    <ThemeProvider tokens={theme} light={uni?.themeLight} paintRoot>
      <OnboardingFlow />
      {/* A brand-new account meets its university here, before the questions. */}
      <SchoolIntro />
    </ThemeProvider>
  );
}
