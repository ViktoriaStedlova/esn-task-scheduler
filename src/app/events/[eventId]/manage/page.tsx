import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireOrganizerAccess } from "@/lib/current-user";
import { formatTaskRange } from "@/lib/time";
import { tasksOverlap } from "@/lib/time";
import type { TaskCategory, TaskWithAssignees } from "@/lib/database.types";

type ManageTask = TaskWithAssignees & {
  task_categories: Pick<TaskCategory, "id" | "name" | "color"> | null;
};
import DeleteTaskButton from "@/components/DeleteTaskButton";
import DeleteEventButton from "@/components/DeleteEventButton";
import { CategoryDot } from "@/components/TaskForm";
import { displayName } from "@/lib/profile";

export default async function ManagePage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  await requireOrganizerAccess(eventId);
  const supabase = await createClient();

  const [{ data: event }, { data: rawTasks }, { data: memberships }] = await Promise.all([
    supabase.from("events").select("name").eq("id", eventId).single(),
    supabase
      .from("tasks")
      .select("*, task_categories(id, name, color), task_assignees(profile_id)")
      .eq("event_id", eventId)
      .is("deleted_at", null)
      .order("start_time", { ascending: true }),
    supabase
      .from("event_memberships")
      .select("profile_id, profiles(id, full_name, nickname, email)")
      .eq("event_id", eventId),
  ]);

  const nameById = new Map<string, string>();
  for (const m of memberships ?? []) {
    const p = m.profiles as unknown as
      | { id: string; full_name: string; nickname: string | null; email: string | null }
      | null;
    if (p) nameById.set(p.id, displayName(p));
  }

  const allTasks: ManageTask[] = (rawTasks ?? []).map((t) => ({
    ...t,
    assigneeIds: t.task_assignees.map((a) => a.profile_id),
  }));
  const unassigned = allTasks.filter((t) => t.assigneeIds.length === 0);

  const overlaps: { a: TaskWithAssignees; b: TaskWithAssignees; person: string }[] = [];
  const byPerson = new Map<string, TaskWithAssignees[]>();
  for (const t of allTasks) {
    for (const personId of t.assigneeIds) {
      const list = byPerson.get(personId) ?? [];
      list.push(t);
      byPerson.set(personId, list);
    }
  }
  for (const [personId, personTasks] of byPerson) {
    const sorted = [...personTasks].sort((a, b) => a.start_time.localeCompare(b.start_time));
    for (let i = 0; i < sorted.length - 1; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        if (tasksOverlap(sorted[i].start_time, sorted[i].end_time, sorted[j].start_time, sorted[j].end_time)) {
          overlaps.push({ a: sorted[i], b: sorted[j], person: nameById.get(personId) ?? "Unknown" });
        }
      }
    }
  }

  return (
    <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Manage</h2>
        <div className="flex gap-2 text-sm">
          <Link href={`/events/${eventId}/manage/tasks/new`} className="rounded-md bg-esn-blue text-white px-3 py-1.5 font-medium hover:bg-esn-blue/90">
            New task
          </Link>
          <Link href={`/events/${eventId}/manage/categories`} className="rounded-md border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
            Categories
          </Link>
          <Link href={`/events/${eventId}/manage/templates`} className="rounded-md border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
            Templates
          </Link>
          <Link href={`/events/${eventId}/manage/members`} className="rounded-md border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
            Members
          </Link>
          <Link href={`/events/${eventId}/manage/trash`} className="rounded-md border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
            Trash
          </Link>
        </div>
      </div>

      {(unassigned.length > 0 || overlaps.length > 0) && (
        <div className="space-y-4">
          {unassigned.length > 0 && (
            <div className="rounded-lg border border-esn-orange/40 bg-esn-orange/10 p-4">
              <p className="font-medium text-orange-900 text-sm mb-2">
                {unassigned.length} unassigned task{unassigned.length === 1 ? "" : "s"}
              </p>
              <ul className="space-y-1 text-sm text-orange-900/80">
                {unassigned.map((t) => (
                  <li key={t.id}>
                    <Link href={`/events/${eventId}/manage/tasks/${t.id}/edit`} className="hover:underline">
                      {t.title} — {formatTaskRange(t.start_time, t.end_time)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {overlaps.length > 0 && (
            <div className="rounded-lg border border-red-300 bg-red-50 p-4">
              <p className="font-medium text-red-900 text-sm mb-2">
                {overlaps.length} scheduling conflict{overlaps.length === 1 ? "" : "s"}
              </p>
              <ul className="space-y-1 text-sm text-red-800">
                {overlaps.map(({ a, b, person }) => (
                  <li key={`${a.id}-${b.id}-${person}`}>
                    {person}: &quot;{a.title}&quot; overlaps &quot;{b.title}&quot; (
                    {formatTaskRange(a.start_time, a.end_time)} / {formatTaskRange(b.start_time, b.end_time)})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div>
        <h3 className="font-medium text-sm text-neutral-500 mb-2">All tasks</h3>
        <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
          {allTasks.map((task) => {
            const assigneeNames = task.assigneeIds.map((id) => nameById.get(id) ?? "Unknown");
            return (
              <li key={task.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex items-start gap-2">
                  <span className="mt-1.5 shrink-0">
                    <CategoryDot category={task.task_categories} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium truncate">{task.title}</p>
                    <p className="text-sm text-neutral-600">
                      {formatTaskRange(task.start_time, task.end_time)}
                      {task.location ? ` · ${task.location}` : ""} ·{" "}
                      {assigneeNames.length > 0 ? (
                        assigneeNames.join(", ")
                      ) : (
                        <span className="text-orange-700">Unassigned</span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-sm shrink-0">
                  <Link href={`/events/${eventId}/manage/tasks/${task.id}/edit`} className="text-esn-blue hover:underline">
                    Edit
                  </Link>
                  <DeleteTaskButton eventId={eventId} taskId={task.id} />
                </div>
              </li>
            );
          })}
          {allTasks.length === 0 && (
            <li className="px-4 py-6 text-sm text-neutral-500 text-center">No tasks yet.</li>
          )}
        </ul>
      </div>

      <div className="rounded-lg border border-red-200 p-4">
        <h3 className="font-medium text-sm text-red-900 mb-2">Danger zone</h3>
        <DeleteEventButton eventId={eventId} eventName={event?.name ?? ""} />
      </div>
    </main>
  );
}
