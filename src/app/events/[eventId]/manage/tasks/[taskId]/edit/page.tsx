import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireOrganizerAccess } from "@/lib/current-user";
import TaskForm from "@/components/TaskForm";
import { updateTask } from "@/app/events/actions";
import DeleteTaskButton from "@/components/DeleteTaskButton";

export default async function EditTaskPage({
  params,
}: {
  params: Promise<{ eventId: string; taskId: string }>;
}) {
  const { eventId, taskId } = await params;
  await requireOrganizerAccess(eventId);
  const supabase = await createClient();

  const [{ data: task }, { data: memberships }, { data: categories }] = await Promise.all([
    supabase.from("tasks").select("*").eq("id", taskId).eq("event_id", eventId).single(),
    supabase
      .from("event_memberships")
      .select("profiles(id, full_name, email)")
      .eq("event_id", eventId),
    supabase.from("task_categories").select("*").eq("event_id", eventId).order("name"),
  ]);

  if (!task) notFound();

  const members = (memberships ?? [])
    .map((m) => m.profiles as unknown as { id: string; full_name: string; email: string } | null)
    .filter((p): p is { id: string; full_name: string; email: string } => p !== null)
    .map((p) => ({ id: p.id, name: p.full_name || p.email }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Edit task</h2>
        <DeleteTaskButton eventId={eventId} taskId={taskId} />
      </div>
      <TaskForm
        action={updateTask.bind(null, taskId, eventId)}
        members={members}
        categories={categories ?? []}
        task={task}
        submitLabel="Save changes"
      />
    </main>
  );
}
