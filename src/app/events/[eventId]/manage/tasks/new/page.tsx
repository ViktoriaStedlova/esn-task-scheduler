import { createClient } from "@/lib/supabase/server";
import { requireOrganizerAccess } from "@/lib/current-user";
import TaskForm from "@/components/TaskForm";
import { createTask } from "@/app/events/actions";

export default async function NewTaskPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  await requireOrganizerAccess(eventId);
  const supabase = await createClient();

  const { data: memberships } = await supabase
    .from("event_memberships")
    .select("profiles(id, full_name, email)")
    .eq("event_id", eventId);

  const members = (memberships ?? [])
    .map((m) => m.profiles as unknown as { id: string; full_name: string; email: string } | null)
    .filter((p): p is { id: string; full_name: string; email: string } => p !== null)
    .map((p) => ({ id: p.id, name: p.full_name || p.email }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6">
      <h2 className="text-lg font-semibold mb-4">New task</h2>
      <TaskForm action={createTask.bind(null, eventId)} members={members} submitLabel="Create task" />
    </main>
  );
}
