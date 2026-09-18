import { createClient } from "@/lib/supabase/server";
import { requireOrganizerAccess } from "@/lib/current-user";
import { formatTaskRange } from "@/lib/time";
import { restoreTask } from "@/app/events/actions";

export default async function TrashPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  await requireOrganizerAccess(eventId);
  const supabase = await createClient();

  const { data: tasks } = await supabase
    .from("tasks")
    .select("*")
    .eq("event_id", eventId)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });

  return (
    <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-6 space-y-4">
      <h2 className="text-lg font-semibold">Trash</h2>
      <p className="text-sm text-neutral-600">Deleted tasks are kept here so you can restore them.</p>
      <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
        {(tasks ?? []).map((task) => (
          <li key={task.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-medium">{task.title}</p>
              <p className="text-sm text-neutral-600">{formatTaskRange(task.start_time, task.end_time)}</p>
            </div>
            <form action={restoreTask.bind(null, task.id, eventId)}>
              <button type="submit" className="text-sm text-blue-600 hover:underline">
                Restore
              </button>
            </form>
          </li>
        ))}
        {(tasks ?? []).length === 0 && (
          <li className="px-4 py-6 text-sm text-neutral-500 text-center">Trash is empty.</li>
        )}
      </ul>
    </main>
  );
}
