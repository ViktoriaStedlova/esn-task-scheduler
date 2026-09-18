"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateAccessCode } from "@/lib/access-code";
import { requireProfile } from "@/lib/current-user";

async function requireOrganizer(eventId: string) {
  const supabase = await createClient();
  const profile = await requireProfile();
  const { data: isOrganizer } = await supabase.rpc("is_event_organizer", {
    p_event_id: eventId,
  });
  if (!isOrganizer) throw new Error("Forbidden: organizer role required");
  return { supabase, profile };
}

export async function createEvent(formData: FormData) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  const start_date = String(formData.get("start_date") ?? "");
  const end_date = String(formData.get("end_date") ?? "");
  const location = String(formData.get("location") ?? "").trim() || null;

  if (!name || !start_date || !end_date) {
    throw new Error("Name, start date, and end date are required");
  }

  let access_code = generateAccessCode();
  let event: { id: string } | null = null;

  // Extremely unlikely collision on the unique access_code; retry a few times.
  for (let attempt = 0; attempt < 5 && !event; attempt++) {
    const { data, error } = await supabase
      .from("events")
      .insert({ name, start_date, end_date, location, access_code, created_by: profile.id })
      .select("id")
      .single();

    if (!error) {
      event = data;
    } else if (error.code === "23505") {
      access_code = generateAccessCode();
    } else {
      throw new Error(error.message);
    }
  }

  if (!event) throw new Error("Could not create event, please try again");

  const { error: membershipError } = await supabase
    .from("event_memberships")
    .insert({ event_id: event.id, profile_id: profile.id, role: "organizer" });

  if (membershipError) throw new Error(membershipError.message);

  redirect(`/events/${event.id}/calendar`);
}

export async function joinEventByCode(formData: FormData) {
  await requireProfile();
  const supabase = await createClient();
  const accessCode = String(formData.get("access_code") ?? "").trim().toUpperCase();

  if (!accessCode) throw new Error("Access code is required");

  const { data: eventId, error } = await supabase.rpc("join_event_by_access_code", {
    p_access_code: accessCode,
  });

  if (error) throw new Error(error.message);

  redirect(`/events/${eventId}/calendar`);
}

export async function createTask(eventId: string, formData: FormData) {
  const { supabase, profile } = await requireOrganizer(eventId);

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const location = String(formData.get("location") ?? "").trim() || null;
  const start_time = String(formData.get("start_time") ?? "");
  const end_time = String(formData.get("end_time") ?? "");
  const assignedToRaw = String(formData.get("assigned_to") ?? "");
  const assigned_to = assignedToRaw || null;

  if (!title || !start_time || !end_time) {
    throw new Error("Title, start time, and end time are required");
  }

  const { error } = await supabase.from("tasks").insert({
    event_id: eventId,
    title,
    description,
    location,
    start_time: new Date(start_time).toISOString(),
    end_time: new Date(end_time).toISOString(),
    assigned_to,
    created_by: profile.id,
  });

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/calendar`);
  revalidatePath(`/events/${eventId}/manage`);
  redirect(`/events/${eventId}/manage`);
}

export async function updateTask(taskId: string, eventId: string, formData: FormData) {
  const { supabase } = await requireOrganizer(eventId);

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const location = String(formData.get("location") ?? "").trim() || null;
  const start_time = String(formData.get("start_time") ?? "");
  const end_time = String(formData.get("end_time") ?? "");
  const assignedToRaw = String(formData.get("assigned_to") ?? "");
  const assigned_to = assignedToRaw || null;

  if (!title || !start_time || !end_time) {
    throw new Error("Title, start time, and end time are required");
  }

  const { error } = await supabase
    .from("tasks")
    .update({
      title,
      description,
      location,
      start_time: new Date(start_time).toISOString(),
      end_time: new Date(end_time).toISOString(),
      assigned_to,
    })
    .eq("id", taskId)
    .eq("event_id", eventId);

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/calendar`);
  revalidatePath(`/events/${eventId}/manage`);
  redirect(`/events/${eventId}/manage`);
}

export async function softDeleteTask(taskId: string, eventId: string) {
  const { supabase } = await requireOrganizer(eventId);

  const { error } = await supabase
    .from("tasks")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", taskId)
    .eq("event_id", eventId);

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/calendar`);
  revalidatePath(`/events/${eventId}/manage`);
}

export async function restoreTask(taskId: string, eventId: string) {
  const { supabase } = await requireOrganizer(eventId);

  const { error } = await supabase
    .from("tasks")
    .update({ deleted_at: null })
    .eq("id", taskId)
    .eq("event_id", eventId);

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/calendar`);
  revalidatePath(`/events/${eventId}/manage`);
}

export async function addMemberByEmail(eventId: string, formData: FormData) {
  const { supabase } = await requireOrganizer(eventId);

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "volunteer") === "organizer"
    ? "organizer"
    : "volunteer";

  if (!email) throw new Error("Email is required");

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  let profileId = existingProfile?.id;

  if (!profileId) {
    const admin = createAdminClient();
    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
      email
    );
    if (inviteError) throw new Error(inviteError.message);
    profileId = invited.user.id;
  }

  const { error: membershipError } = await supabase
    .from("event_memberships")
    .upsert(
      { event_id: eventId, profile_id: profileId, role },
      { onConflict: "event_id,profile_id" }
    );

  if (membershipError) throw new Error(membershipError.message);

  revalidatePath(`/events/${eventId}/manage/members`);
}

export async function updateMemberRole(
  eventId: string,
  membershipId: string,
  role: "organizer" | "volunteer"
) {
  const { supabase } = await requireOrganizer(eventId);

  const { error } = await supabase
    .from("event_memberships")
    .update({ role })
    .eq("id", membershipId)
    .eq("event_id", eventId);

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/manage/members`);
}

export async function removeMember(eventId: string, membershipId: string) {
  const { supabase } = await requireOrganizer(eventId);

  const { error } = await supabase
    .from("event_memberships")
    .delete()
    .eq("id", membershipId)
    .eq("event_id", eventId);

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/manage/members`);
}
