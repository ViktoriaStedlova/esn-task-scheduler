import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/database.types";

// Wrapped in React's cache() so that within a single request, the layout and the
// page it wraps (each of which needs the current profile) share one auth+DB round
// trip instead of repeating it — this was the single biggest source of the
// per-navigation latency (every nested call was re-verifying the session from
// scratch).
export const requireProfile = cache(async (): Promise<Profile> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/login");

  return profile;
});

export const getEventMembership = cache(async (eventId: string) => {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data: membership } = await supabase
    .from("event_memberships")
    .select("role")
    .eq("event_id", eventId)
    .eq("profile_id", profile.id)
    .maybeSingle();

  return membership;
});

export const requireOrganizerAccess = cache(async (eventId: string): Promise<Profile> => {
  const profile = await requireProfile();
  const membership = await getEventMembership(eventId);

  if (!membership || membership.role !== "organizer") {
    redirect(`/events/${eventId}/calendar`);
  }

  return profile;
});
