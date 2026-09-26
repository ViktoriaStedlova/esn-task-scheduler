import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/current-user";
import { displayName } from "@/lib/profile";
import Timeline from "@/components/timeline/Timeline";

export default async function CalendarPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const profile = await requireProfile();
  const supabase = await createClient();

  const [{ data: event }, { data: memberships }, { data: tasks }, { data: categories }] =
    await Promise.all([
      supabase.from("events").select("*").eq("id", eventId).single(),
      supabase
        .from("event_memberships")
        .select("role, profiles(id, full_name, nickname, email)")
        .eq("event_id", eventId),
      supabase
        .from("tasks")
        .select("*, task_assignees(profile_id)")
        .eq("event_id", eventId)
        .is("deleted_at", null)
        .order("start_time", { ascending: true }),
      supabase.from("task_categories").select("*").eq("event_id", eventId).order("name"),
    ]);

  const isOrganizer =
    memberships?.some((m) => m.profiles?.id === profile.id && m.role === "organizer") ?? false;

  const members = (memberships ?? [])
    .flatMap((m) => {
      const p = m.profiles;
      if (!p) return [];
      return [{ id: p.id, name: displayName(p), role: m.role }];
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  if (!event) return null;

  const initialTasks = (tasks ?? []).map((t) => ({
    ...t,
    assigneeIds: t.task_assignees.map((a) => a.profile_id),
  }));

  return (
    <Timeline
      eventId={eventId}
      eventStartDate={event.start_date}
      eventEndDate={event.end_date}
      members={members}
      initialTasks={initialTasks}
      categories={categories ?? []}
      isOrganizer={isOrganizer}
    />
  );
}
