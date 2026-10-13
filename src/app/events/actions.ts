"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateAccessCode } from "@/lib/access-code";
import { requireProfile } from "@/lib/current-user";
import { combineDayAndTime } from "@/lib/time";
import { normalizeCategoryColor } from "@/lib/colors";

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

export async function deleteEvent(eventId: string) {
  const { supabase } = await requireOrganizer(eventId);

  const { error } = await supabase.from("events").delete().eq("id", eventId);

  if (error) throw new Error(error.message);

  revalidatePath("/events");
  redirect("/events");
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
  const startDay = String(formData.get("start_day") ?? "");
  const endDay = String(formData.get("end_day") ?? "");
  const startTimeOfDay = String(formData.get("start_time_of_day") ?? "");
  const endTimeOfDay = String(formData.get("end_time_of_day") ?? "");
  const category_id = String(formData.get("category_id") ?? "") || null;
  const assignees = formData.getAll("assigned_to").map(String).filter(Boolean);
  // The main responsible person must be one of the assignees; otherwise ignore it.
  const requestedMain = String(formData.get("main_responsible") ?? "");
  const main_responsible_id = assignees.includes(requestedMain) ? requestedMain : null;

  if (!title || !startDay || !endDay || !startTimeOfDay || !endTimeOfDay) {
    throw new Error("Title, start day/time, and end day/time are required");
  }

  const startIso = combineDayAndTime(startDay, startTimeOfDay);
  const endIso = combineDayAndTime(endDay, endTimeOfDay);

  if (endIso <= startIso) {
    throw new Error("End must be after start");
  }

  const { data: task, error } = await supabase
    .from("tasks")
    .insert({
      event_id: eventId,
      title,
      description,
      location,
      start_time: startIso,
      end_time: endIso,
      category_id,
      main_responsible_id,
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  if (assignees.length > 0) {
    const { error: assigneesError } = await supabase
      .from("task_assignees")
      .insert(assignees.map((profile_id) => ({ task_id: task.id, profile_id })));
    if (assigneesError) throw new Error(assigneesError.message);
  }

  revalidatePath(`/events/${eventId}/calendar`);
  revalidatePath(`/events/${eventId}/manage`);
  redirect(`/events/${eventId}/manage`);
}

export async function updateTask(taskId: string, eventId: string, formData: FormData) {
  const { supabase } = await requireOrganizer(eventId);

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const location = String(formData.get("location") ?? "").trim() || null;
  const startDay = String(formData.get("start_day") ?? "");
  const endDay = String(formData.get("end_day") ?? "");
  const startTimeOfDay = String(formData.get("start_time_of_day") ?? "");
  const endTimeOfDay = String(formData.get("end_time_of_day") ?? "");
  const category_id = String(formData.get("category_id") ?? "") || null;
  const assignees = formData.getAll("assigned_to").map(String).filter(Boolean);
  // The main responsible person must be one of the assignees; otherwise ignore it.
  const requestedMain = String(formData.get("main_responsible") ?? "");
  const main_responsible_id = assignees.includes(requestedMain) ? requestedMain : null;

  if (!title || !startDay || !endDay || !startTimeOfDay || !endTimeOfDay) {
    throw new Error("Title, start day/time, and end day/time are required");
  }

  const startIso = combineDayAndTime(startDay, startTimeOfDay);
  const endIso = combineDayAndTime(endDay, endTimeOfDay);

  if (endIso <= startIso) {
    throw new Error("End must be after start");
  }

  const [{ error }, { data: current, error: currentError }] = await Promise.all([
    supabase
      .from("tasks")
      .update({
        title,
        description,
        location,
        start_time: startIso,
        end_time: endIso,
        category_id,
        main_responsible_id,
      })
      .eq("id", taskId)
      .eq("event_id", eventId),
    supabase.from("task_assignees").select("profile_id").eq("task_id", taskId),
  ]);

  if (error) throw new Error(error.message);
  if (currentError) throw new Error(currentError.message);

  // Only touch assignees that actually changed: every row written fires a realtime
  // event that makes each open calendar re-render.
  const currentIds = new Set((current ?? []).map((r) => r.profile_id));
  const wantedIds = new Set(assignees);
  const toRemove = [...currentIds].filter((id) => !wantedIds.has(id));
  const toAdd = [...wantedIds].filter((id) => !currentIds.has(id));

  if (toRemove.length > 0) {
    const { error: removeError } = await supabase
      .from("task_assignees")
      .delete()
      .eq("task_id", taskId)
      .in("profile_id", toRemove);
    if (removeError) throw new Error(removeError.message);
  }

  if (toAdd.length > 0) {
    const { error: addError } = await supabase
      .from("task_assignees")
      .insert(toAdd.map((profile_id) => ({ task_id: taskId, profile_id })));
    if (addError) throw new Error(addError.message);
  }

  revalidatePath(`/events/${eventId}/calendar`);
  revalidatePath(`/events/${eventId}/manage`);
  redirect(`/events/${eventId}/manage`);
}

export async function duplicateTask(eventId: string, taskId: string): Promise<string> {
  const { supabase } = await requireOrganizer(eventId);

  const { data: original, error: fetchError } = await supabase
    .from("tasks")
    .select("*, task_assignees(profile_id)")
    .eq("id", taskId)
    .eq("event_id", eventId)
    .single();

  if (fetchError) throw new Error(fetchError.message);

  const { data: copy, error } = await supabase
    .from("tasks")
    .insert({
      event_id: eventId,
      title: original.title,
      description: original.description,
      location: original.location,
      start_time: original.start_time,
      end_time: original.end_time,
      category_id: original.category_id,
      main_responsible_id: original.main_responsible_id,
      created_by: original.created_by,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  if (original.task_assignees.length > 0) {
    const { error: assigneesError } = await supabase.from("task_assignees").insert(
      original.task_assignees.map(({ profile_id }) => ({ task_id: copy.id, profile_id }))
    );
    if (assigneesError) throw new Error(assigneesError.message);
  }

  revalidatePath(`/events/${eventId}/calendar`);
  revalidatePath(`/events/${eventId}/manage`);

  return copy.id;
}

export async function createCategory(eventId: string, formData: FormData) {
  const { supabase } = await requireOrganizer(eventId);

  const name = String(formData.get("name") ?? "").trim();
  const color = normalizeCategoryColor(String(formData.get("color") ?? "blue"));

  if (!name) throw new Error("Category name is required");

  const { error } = await supabase
    .from("task_categories")
    .insert({ event_id: eventId, name, color });

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/manage/categories`);
}

export async function updateCategory(eventId: string, categoryId: string, formData: FormData) {
  const { supabase } = await requireOrganizer(eventId);

  const name = String(formData.get("name") ?? "").trim();
  const color = normalizeCategoryColor(String(formData.get("color") ?? "blue"));

  if (!name) throw new Error("Category name is required");

  const { error } = await supabase
    .from("task_categories")
    .update({ name, color })
    .eq("id", categoryId)
    .eq("event_id", eventId);

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/manage/categories`);
  revalidatePath(`/events/${eventId}/calendar`);
}

export async function deleteCategory(eventId: string, categoryId: string) {
  const { supabase } = await requireOrganizer(eventId);

  const { error } = await supabase
    .from("task_categories")
    .delete()
    .eq("id", categoryId)
    .eq("event_id", eventId);

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/manage/categories`);
  revalidatePath(`/events/${eventId}/calendar`);
}

export async function createTemplate(eventId: string, formData: FormData) {
  const { supabase } = await requireOrganizer(eventId);

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const location = String(formData.get("location") ?? "").trim() || null;
  const category_id = String(formData.get("category_id") ?? "") || null;

  if (!title) throw new Error("Template title is required");

  const { error } = await supabase
    .from("task_templates")
    .insert({ event_id: eventId, title, description, location, category_id });

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/manage/templates`);
}

export async function deleteTemplate(eventId: string, templateId: string) {
  const { supabase } = await requireOrganizer(eventId);

  const { error } = await supabase
    .from("task_templates")
    .delete()
    .eq("id", templateId)
    .eq("event_id", eventId);

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/manage/templates`);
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

export async function updateMemberNickname(eventId: string, profileId: string, formData: FormData) {
  const { supabase } = await requireOrganizer(eventId);

  const nickname = String(formData.get("nickname") ?? "").trim() || null;

  const { error } = await supabase.from("profiles").update({ nickname }).eq("id", profileId);

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/manage/members`);
  revalidatePath(`/events/${eventId}/calendar`);
  revalidatePath(`/events/${eventId}/my-tasks`);
}

export async function addPlaceholderMember(eventId: string, formData: FormData) {
  const { supabase } = await requireOrganizer(eventId);

  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Name is required");

  // Generated client-side so we can insert the membership right after without
  // needing to read the profile back (a fresh placeholder isn't visible under its
  // own SELECT policy until the membership row below exists).
  const placeholderId = crypto.randomUUID();

  const { error: profileError } = await supabase
    .from("profiles")
    .insert({ id: placeholderId, full_name: name, is_placeholder: true, email: null });

  if (profileError) throw new Error(profileError.message);

  const { error: membershipError } = await supabase
    .from("event_memberships")
    .insert({ event_id: eventId, profile_id: placeholderId, role: "volunteer" });

  if (membershipError) throw new Error(membershipError.message);

  revalidatePath(`/events/${eventId}/manage/members`);
}

export async function claimPlaceholder(
  eventId: string,
  placeholderId: string,
  targetProfileId: string
) {
  const { supabase } = await requireOrganizer(eventId);

  const { error } = await supabase.rpc("claim_placeholder_member", {
    p_event_id: eventId,
    p_placeholder_id: placeholderId,
    p_target_profile_id: targetProfileId,
  });

  if (error) throw new Error(error.message);

  revalidatePath(`/events/${eventId}/manage/members`);
  revalidatePath(`/events/${eventId}/calendar`);
  revalidatePath(`/events/${eventId}/my-tasks`);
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
