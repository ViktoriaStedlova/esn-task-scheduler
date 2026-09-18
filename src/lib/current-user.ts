import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/database.types";

export async function requireProfile(): Promise<Profile> {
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
}

export async function requireOrganizerAccess(eventId: string): Promise<Profile> {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data: membership } = await supabase
    .from("event_memberships")
    .select("role")
    .eq("event_id", eventId)
    .eq("profile_id", profile.id)
    .maybeSingle();

  if (!membership || membership.role !== "organizer") {
    redirect(`/events/${eventId}/calendar`);
  }

  return profile;
}
