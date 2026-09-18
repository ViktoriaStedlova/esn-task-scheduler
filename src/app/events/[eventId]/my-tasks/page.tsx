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

  const { data: tasks } = await supabase
    .from("tasks")
    .select("*")
    .eq("event_id", eventId)
    .eq("assigned_to", profile.id)
    .is("deleted_at", null)
    .order("start_time", { ascending: true });

  return (
    <MyTasksList eventId={eventId} profileId={profile.id} initialTasks={tasks ?? []} />
  );
}
