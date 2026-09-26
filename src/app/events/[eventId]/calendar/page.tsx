import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/current-user";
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
        .select("role, profiles(id, full_name, email, is_placeholder)")
        .eq("event_id", eventId),
      supabase
        .from("tasks")
        .select("*")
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
      return [
        {
          id: p.id,
          name: p.full_name || p.email || "Unnamed",
          role: m.role,
          isPlaceholder: p.is_placeholder,
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  if (!event) return null;

  return (
    <Timeline
      eventId={eventId}
      eventStartDate={event.start_date}
      eventEndDate={event.end_date}
      members={members}
      initialTasks={tasks ?? []}
      categories={categories ?? []}
      isOrganizer={isOrganizer}
    />
  );
}
