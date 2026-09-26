import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/current-user";
import MyTasksList from "@/components/MyTasksList";

export default async function MyTasksPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const profile = await requireProfile();
  const supabase = await createClient();

  const [{ data: tasks }, { data: categories }] = await Promise.all([
    supabase
      .from("tasks")
      .select("*, task_assignees!inner(profile_id)")
      .eq("event_id", eventId)
      .eq("task_assignees.profile_id", profile.id)
      .is("deleted_at", null)
      .order("start_time", { ascending: true }),
    supabase.from("task_categories").select("*").eq("event_id", eventId),
  ]);

  return (
    <MyTasksList
      eventId={eventId}
      profileId={profile.id}
      initialTasks={tasks ?? []}
      categories={categories ?? []}
    />
  );
}
