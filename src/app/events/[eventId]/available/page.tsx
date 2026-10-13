import { createClient } from "@/lib/supabase/server";
import { requireOrganizerAccess } from "@/lib/current-user";
import { displayName } from "@/lib/profile";
import { getEventDays } from "@/lib/time";
import AvailableView from "@/components/AvailableView";

export default async function AvailablePage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  await requireOrganizerAccess(eventId);
  const supabase = await createClient();

  const [{ data: event }, { data: memberships }, { data: tasks }, { data: categories }] =
    await Promise.all([
      supabase.from("events").select("start_date, end_date").eq("id", eventId).single(),
      supabase
        .from("event_memberships")
        .select("profiles(id, full_name, nickname, email)")
        .eq("event_id", eventId),
      supabase
        .from("tasks")
        .select("*, task_assignees(profile_id)")
        .eq("event_id", eventId)
        .is("deleted_at", null)
        .order("start_time", { ascending: true }),
      supabase.from("task_categories").select("*").eq("event_id", eventId).order("name"),
    ]);

  if (!event) return null;

  const memberNames: Record<string, string> = {};
  for (const m of memberships ?? []) {
    const p = m.profiles as unknown as {
      id: string;
      full_name: string;
      nickname: string | null;
      email: string | null;
    } | null;
    if (p) memberNames[p.id] = displayName(p);
  }

  const rows = (tasks ?? []).map((t) => ({
    id: t.id,
    title: t.title,
    start_time: t.start_time,
    end_time: t.end_time,
    category_id: t.category_id,
    location: t.location,
    assigneeIds: t.task_assignees.map((a) => a.profile_id),
  }));

  return (
    <AvailableView
      eventId={eventId}
      days={getEventDays(event.start_date, event.end_date)}
      categories={categories ?? []}
      tasks={rows}
      memberNames={memberNames}
    />
  );
}
