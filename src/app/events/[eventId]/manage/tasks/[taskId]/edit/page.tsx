import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireOrganizerAccess } from "@/lib/current-user";
import TaskForm from "@/components/TaskForm";
import { updateTask } from "@/app/events/actions";
import DeleteTaskButton from "@/components/DeleteTaskButton";
import DuplicateTaskButton from "@/components/DuplicateTaskButton";

export default async function EditTaskPage({
  params,
}: {
  params: Promise<{ eventId: string; taskId: string }>;
}) {
  const { eventId, taskId } = await params;
  await requireOrganizerAccess(eventId);
  const supabase = await createClient();

  const [{ data: event }, { data: task }, { data: memberships }, { data: categories }] =
    await Promise.all([
      supabase.from("events").select("start_date, end_date").eq("id", eventId).single(),
      supabase.from("tasks").select("*").eq("id", taskId).eq("event_id", eventId).single(),
      supabase
        .from("event_memberships")
        .select("profiles(id, full_name, email, is_placeholder)")
        .eq("event_id", eventId),
      supabase.from("task_categories").select("*").eq("event_id", eventId).order("name"),
    ]);

  if (!task) notFound();

  type MemberProfile = { id: string; full_name: string; email: string | null; is_placeholder: boolean };
  const members = (memberships ?? [])
    .map((m) => m.profiles as unknown as MemberProfile | null)
    .filter((p): p is MemberProfile => p !== null)
    .map((p) => ({ id: p.id, name: p.full_name || p.email || "Unnamed", isPlaceholder: p.is_placeholder }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Edit task</h2>
        <div className="flex items-center gap-3 text-sm">
          <DuplicateTaskButton eventId={eventId} taskId={taskId} />
          <DeleteTaskButton eventId={eventId} taskId={taskId} />
        </div>
      </div>
      <TaskForm
        action={updateTask.bind(null, taskId, eventId)}
        members={members}
        categories={categories ?? []}
        eventStartDate={event?.start_date ?? ""}
        eventEndDate={event?.end_date ?? ""}
        task={task}
        submitLabel="Save changes"
      />
    </main>
  );
}
