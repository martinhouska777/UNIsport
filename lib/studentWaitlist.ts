/*
  THE STUDENT WAITLIST FROM INSIDE VARSITY (owner, 2026-12-04: "make it so they
  can join the student mode coming next semester so that will add them to
  waitlist").

  A rower who came in through a team link has a UNIsport account but only the
  Varsity side. One tap in Varsity Settings writes their address onto the same
  `waitlist` table the public page fills (db/waitlist.sql, source 'varsity'), so
  they get the same email when the student side opens.

  The table can be added to and never read back, so whether you are on it is
  kept on your own profile too: `profiles.data.studentWaitlist`, the day you
  joined. That is what turns the button into "✓ On the waitlist".
*/
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";
import { waitlistSchool } from "@/lib/waitlist";

export async function readStudentWaitlist(userId: string | null): Promise<boolean> {
  if (!userId || !hasSupabaseEnv()) return false;
  const { data: row } = await createClient()
    .from("profiles")
    .select("data")
    .eq("id", userId)
    .maybeSingle();
  const data = (row?.data as Record<string, unknown> | undefined) ?? {};
  return typeof data.studentWaitlist === "string";
}

/* True when the address is on the list and the profile remembers it. */
export async function joinStudentWaitlist(
  userId: string | null,
  email: string | null,
): Promise<boolean> {
  if (!userId || !email || !hasSupabaseEnv()) return false;
  const supabase = createClient();
  const address = email.trim().toLowerCase();

  const { data: row, error: readError } = await supabase
    .from("profiles")
    .select("data")
    .eq("id", userId)
    .maybeSingle();
  // Merging onto a failed read would wipe the rest of the profile.
  if (readError) return false;
  const current = (row?.data as Record<string, unknown> | undefined) ?? {};
  const name = typeof current.name === "string" ? current.name.trim().split(/\s+/)[0] : "";

  const { error } = await supabase.from("waitlist").insert({
    email: address,
    first_name: name ? name.slice(0, 40) : null,
    school: waitlistSchool(address),
    source: "varsity",
  });
  // 23505 = already on the list, which is what we wanted.
  if (error && error.code !== "23505") {
    console.error("student waitlist:", error.message);
    return false;
  }

  const { error: saveError } = await supabase
    .from("profiles")
    .update({
      data: { ...current, studentWaitlist: new Date().toISOString().slice(0, 10) },
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
  return !saveError;
}
